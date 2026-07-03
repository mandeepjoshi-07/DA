import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"

const schema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const body = await request.json()
    const { latitude, longitude } = schema.parse(body)

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: worker.companyId!, assignedTo: worker.id },
      include: {
        project: { select: { id: true, name: true, locationRadius: true } },
      },
    })
    if (!record) return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })

    if (record.status === "done") {
      return NextResponse.json({ success: false, error: "Already completed" }, { status: 400 })
    }
    if (record.status !== "completed" && record.status !== "in_progress") {
      return NextResponse.json({ success: false, error: "Please check in first before checking out" }, { status: 400 })
    }

    const checkedOutAt = new Date()

    // Log location
    if (latitude !== undefined && longitude !== undefined) {
      await prisma.locationLog.create({
        data: {
          userId: worker.id,
          companyId: worker.companyId!,
          latitude,
          longitude,
          timestamp: checkedOutAt,
        },
      }).catch(() => {})
    }

    // Path A: mark-complete was done first → finalize to "done" + side effects
    if (record.status === "completed") {
      await prisma.maintenanceRecord.update({
        where: { id },
        data: {
          status: "done",
          checkInTime: null,
        },
      })

      const workerName = `${worker.firstName} ${worker.lastName}`.trim()

      // Notify admins
      const admins = await prisma.user.findMany({
        where: { companyId: worker.companyId!, role: { in: ["admin", "super_admin"] }, isActive: true },
        select: { id: true },
      })
      await Promise.all(admins.map(admin =>
        NotificationService.sendToUser(admin.id, {
          title: "Maintenance Completed",
          body: `${workerName} completed maintenance on ${record.equipmentName}`,
          data: { type: "maintenance", recordId: record.id, actionUrl: "/maintenance" },
        }).catch(() => {})
      ))

      // Inventory deduction for parts used
      const partsUsed = record.partsUsed as any[] | null
      if (partsUsed && partsUsed.length > 0) {
        for (const part of partsUsed) {
          try {
            const invItem = await prisma.inventoryItem.findFirst({
              where: { companyId: worker.companyId!, name: { contains: part.name } },
              select: { id: true },
            })
            if (!invItem) continue
            let remaining = part.qty
            const stocks = await prisma.inventory.findMany({
              where: { companyId: worker.companyId!, inventoryItemId: invItem.id, quantity: { gt: 0 } },
              orderBy: { quantity: "desc" },
              select: { id: true, quantity: true },
            })
            for (const stock of stocks) {
              if (remaining <= 0) break
              const deduct = Math.min(remaining, stock.quantity)
              await prisma.inventory.update({ where: { id: stock.id }, data: { quantity: stock.quantity - deduct } })
              remaining -= deduct
            }
          } catch { /* non-blocking */ }
        }
      }

      // AMC quarter auto-done + auto-invoice
      if (record.amcId && record.amcQuarter) {
        const q = record.amcQuarter as string
        const qUp: Record<string, any> = {}
        qUp[`${q}Status`] = "done"
        qUp[`${q}CompletedAt`] = checkedOutAt
        const amc = await prisma.amc.update({
          where: { id: record.amcId },
          data: qUp,
          include: { client: { select: { name: true, phone: true, email: true } } },
        })
        const billingStr: string | null = (amc as any)[`${q}Billing`] ?? null
        const billingAmount = billingStr ? parseFloat(billingStr) : 0
        if (billingAmount > 0) {
          try {
            const invoiceNumber = `AMC-${Date.now()}-${Math.floor(10 + Math.random() * 90)}`
            const dueDate = new Date(); dueDate.setDate(dueDate.getDate() + 30)
            await prisma.invoice.create({
              data: {
                invoiceNumber,
                invoiceType: "AMC",
                amcId: amc.id,
                companyId: worker.companyId!,
                status: "draft",
                clientName: amc.client?.name ?? amc.contractNo,
                clientPhone: amc.client?.phone ?? null,
                clientEmail: amc.client?.email ?? null,
                subtotal: billingAmount,
                tax: 0,
                total: billingAmount,
                issueDate: checkedOutAt,
                dueDate,
                createdBy: worker.id,
                notes: `Auto-generated: AMC ${q.toUpperCase()} service completed by ${workerName}`,
                items: {
                  create: [{
                    description: `AMC ${q.toUpperCase()} Service — ${amc.contractNo}`,
                    quantity: 1,
                    unitPrice: billingAmount,
                    total: billingAmount,
                  }],
                },
              },
            } as any)
          } catch { /* non-blocking */ }
        }
      }

      // Auto-schedule next maintenance (non-AMC preventive only)
      if (!record.amcId && record.maintenanceTemplateId) {
        try {
          const template = await prisma.maintenanceTemplate.findUnique({
            where: { id: record.maintenanceTemplateId },
            select: { frequency: true, frequencyDays: true },
          })
          if (template) {
            const base = new Date()
            let nextDate: Date | null = null
            switch (template.frequency) {
              case "daily":     nextDate = new Date(base); nextDate.setDate(base.getDate() + 1); break
              case "weekly":    nextDate = new Date(base); nextDate.setDate(base.getDate() + 7); break
              case "monthly":   nextDate = new Date(base); nextDate.setMonth(base.getMonth() + 1); break
              case "quarterly": nextDate = new Date(base); nextDate.setMonth(base.getMonth() + 3); break
              case "yearly":    nextDate = new Date(base); nextDate.setFullYear(base.getFullYear() + 1); break
              case "custom":
                if (template.frequencyDays) { nextDate = new Date(base); nextDate.setDate(base.getDate() + template.frequencyDays) }
                break
            }
            if (nextDate) {
              await prisma.maintenanceRecord.create({
                data: {
                  title: record.title,
                  equipmentName: record.equipmentName ?? "",
                  equipmentLocation: record.equipmentLocation,
                  type: record.type,
                  status: "scheduled",
                  priority: record.priority,
                  scheduledDate: nextDate,
                  estimatedDuration: record.estimatedDuration,
                  companyId: worker.companyId!,
                  assignedTo: worker.id,
                  createdBy: worker.id,
                  maintenanceTemplateId: record.maintenanceTemplateId,
                  ...(record.projectId ? { projectId: record.projectId } : {}),
                  ...(record.inventoryItemId ? { inventoryItemId: record.inventoryItemId } : {}),
                },
              })
            }
          }
        } catch { /* non-blocking */ }
      }

      return NextResponse.json({
        success: true,
        data: { checkedOutAt: checkedOutAt.toISOString(), finalStatus: "done" },
      })
    }

    // Path B: early checkout without mark-complete → checked_out (can re-check-in)
    await prisma.maintenanceRecord.update({
      where: { id },
      data: {
        status: "checked_out",
        checkInTime: null,
      },
    })

    return NextResponse.json({
      success: true,
      data: { checkedOutAt: checkedOutAt.toISOString(), finalStatus: "checked_out" },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Maintenance checkout error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

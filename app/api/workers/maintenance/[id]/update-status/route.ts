import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"

const partSchema = z.object({
  name: z.string(),
  qty: z.number().min(1),
  unitPrice: z.number().min(0),
})

const schema = z.object({
  status: z.enum(["in_progress", "completed", "scheduled", "done", "checked_out"]),
  notes: z.string().optional(),
  actualDuration: z.number().optional(),
  cost: z.number().min(0).optional(),
  completionNotes: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracy: z.number().optional(),
  partsUsed: z.array(partSchema).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { status, notes, actualDuration, cost, completionNotes, latitude, longitude, accuracy, partsUsed } = schema.parse(body)

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: user.companyId!, assignedTo: user.id },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            latitude: true,
            longitude: true,
            locationRadius: true,
            locationAddress: true,
            locationCity: true,
            locationState: true,
            locationZip: true,
          },
        },
      },
    })

    if (!record) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    let locationVerification = null
    let locationMismatch = false
    const hasLocationPayload = latitude !== undefined && longitude !== undefined

    if (hasLocationPayload && !isValidCoordinates(latitude, longitude)) {
      return NextResponse.json({ success: false, error: "Invalid coordinates provided" }, { status: 400 })
    }

    if (hasLocationPayload && record.project?.latitude && record.project?.longitude) {
      const workerLocation: Coordinates = { latitude, longitude }
      const projectLocation: Coordinates = {
        latitude: Number(record.project.latitude),
        longitude: Number(record.project.longitude),
      }
      const radius = record.project.locationRadius || 100
      locationVerification = verifyLocation(workerLocation, projectLocation, radius)
      locationMismatch = !locationVerification.isWithinRadius
    }

    const updated = await prisma.maintenanceRecord.update({
      where: { id },
      data: {
        status,
        ...(notes ? { notes } : {}),
        ...(completionNotes ? { completionNotes } : {}),
        ...(actualDuration ? { actualDuration } : {}),
        ...(cost !== undefined ? { cost } : {}),
        ...(partsUsed !== undefined ? { partsUsed } : {}),
        ...(status === "completed" ? { completedDate: new Date() } : {}),
        ...(status === "in_progress" ? { startDate: record.startDate ?? new Date() } : {}),
      },
    })

    if (record.projectId) {
      await prisma.activityLog.create({
        data: {
          action: `maintenance_${status}`,
          description: `Maintenance service ${status.replace("_", " ")}`,
          metadata: JSON.stringify({
            maintenanceRecordId: record.id,
            equipmentName: record.equipmentName,
            projectId: record.projectId,
            projectName: record.project?.name || null,
            workerId: user.id,
            workerName: `${user.firstName} ${user.lastName}`.trim(),
            status,
            location: hasLocationPayload ? { latitude, longitude, accuracy } : null,
            serviceLocation: record.project ? {
              source: "project",
              latitude: record.project.latitude ? Number(record.project.latitude) : null,
              longitude: record.project.longitude ? Number(record.project.longitude) : null,
              radius: record.project.locationRadius || 100,
              address: [
                record.project.locationAddress,
                record.project.locationCity,
                record.project.locationState,
                record.project.locationZip,
              ].filter(Boolean).join(", "),
            } : null,
            verification: locationVerification ? {
              isWithinRadius: locationVerification.isWithinRadius,
              distance: locationVerification.distance,
              radius: locationVerification.radius,
              message: locationVerification.message,
            } : null,
            locationMismatch,
            notes,
            completionNotes,
            actualDuration,
            cost,
          }),
          projectId: record.projectId,
          userId: user.id,
          companyId: user.companyId!,
        },
      })
    }

    // Notify admin users
    const workerName = `${user.firstName} ${user.lastName}`.trim()
    const notifTitle = status === "completed" ? "Maintenance Completed" : "Maintenance Started"
    const notifBody = status === "completed"
      ? `${workerName} completed maintenance on ${record.equipmentName}`
      : `${workerName} started maintenance on ${record.equipmentName}`
    const admins = await prisma.user.findMany({
      where: { companyId: user.companyId!, role: { in: ["admin", "super_admin"] }, isActive: true },
      select: { id: true },
    })
    await Promise.all(admins.map(admin =>
      NotificationService.sendToUser(admin.id, {
        title: notifTitle,
        body: notifBody,
        data: { type: "maintenance", recordId: record.id, actionUrl: "/maintenance" },
      }).catch(() => {})
    ))

    if (status === "completed") {
      // ── Task 1: Inventory deduction for parts used ─────────────────────────
      if (partsUsed && partsUsed.length > 0) {
        for (const part of partsUsed) {
          try {
            const invItem = await prisma.inventoryItem.findFirst({
              where: { companyId: user.companyId!, name: { contains: part.name } },
              select: { id: true },
            })
            if (!invItem) continue

            let remaining = part.qty
            const stocks = await prisma.inventory.findMany({
              where: { companyId: user.companyId!, inventoryItemId: invItem.id, quantity: { gt: 0 } },
              orderBy: { quantity: "desc" },
              select: { id: true, quantity: true },
            })
            for (const stock of stocks) {
              if (remaining <= 0) break
              const deduct = Math.min(remaining, stock.quantity)
              await prisma.inventory.update({ where: { id: stock.id }, data: { quantity: stock.quantity - deduct } })
              remaining -= deduct
            }
          } catch {
            // Non-blocking — continue if inventory match fails
          }
        }
      }

      // ── Task 3: AMC quarter auto-done + auto-invoice ───────────────────────
      if (record.amcId && record.amcQuarter) {
        const q = record.amcQuarter as string
        const qUp: Record<string, any> = {}
        qUp[`${q}Status`] = "done"
        qUp[`${q}CompletedAt`] = new Date()
        const amc = await prisma.amc.update({
          where: { id: record.amcId },
          data: qUp,
          include: { client: { select: { name: true, phone: true, email: true } } },
        })

        // Auto-create draft invoice if billing amount is configured for this quarter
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
                companyId: user.companyId!,
                status: "draft",
                clientName: amc.client?.name ?? amc.contractNo,
                clientPhone: amc.client?.phone ?? null,
                clientEmail: amc.client?.email ?? null,
                subtotal: billingAmount,
                tax: 0,
                total: billingAmount,
                issueDate: new Date(),
                dueDate,
                createdBy: user.id,
                notes: `Auto-generated: AMC ${q.toUpperCase()} service completed by ${`${user.firstName} ${user.lastName}`.trim()}`,
                items: {
                  create: [{
                    description: `AMC ${q.toUpperCase()} Service — ${amc.contractNo}`,
                    quantity: 1,
                    unitPrice: billingAmount,
                    total: billingAmount,
                  }],
                },
              },
            })
          } catch {
            // Non-blocking — invoice creation is best-effort
          }
        }
      }

      // ── Task 6: Auto-schedule next maintenance ────────────────────────────
      // Only for non-AMC preventive records that have a template with a frequency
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
                  companyId: user.companyId!,
                  assignedTo: user.id,
                  createdBy: user.id,
                  maintenanceTemplateId: record.maintenanceTemplateId,
                  ...(record.projectId ? { projectId: record.projectId } : {}),
                  ...(record.inventoryItemId ? { inventoryItemId: record.inventoryItemId } : {}),
                },
              })
            }
          }
        } catch {
          // Non-blocking — scheduling failure should not block completion
        }
      }
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("Worker maintenance update error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

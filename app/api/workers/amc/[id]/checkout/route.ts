import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const schema = z.object({
  quarter: z.enum(["q1", "q2", "q3", "q4"]),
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
    const { quarter, latitude, longitude } = schema.parse(body)

    const amc = await prisma.amc.findFirst({
      where: { id, companyId: worker.companyId! },
      include: { project: { select: { id: true } } },
    })
    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const assignedField = `${quarter}AssignedTo`
    const assignedTo: string = (amc as any)[assignedField] ?? ""
    const assignedIds = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
    if (!assignedIds.includes(worker.id)) {
      return NextResponse.json({ success: false, error: "You are not assigned to this quarter" }, { status: 403 })
    }

    const qStatus = (amc as any)[`${quarter}Status`]
    if (qStatus === "done") {
      return NextResponse.json({ success: false, error: "This quarter is already completed" }, { status: 400 })
    }
    if (qStatus === "pending" || qStatus === "checked_out") {
      return NextResponse.json({ success: false, error: "Please check in first before checking out" }, { status: 400 })
    }

    const checkedOutAt = new Date()

    // Log checkout location
    if (latitude !== undefined && longitude !== undefined) {
      await prisma.locationLog.create({
        data: {
          userId: worker.id,
          companyId: worker.companyId!,
          latitude,
          longitude,
          timestamp: checkedOutAt,
        },
      })
    }

    // Path A: mark-complete was done first → finalize to "done", create invoice
    if (qStatus === "completed") {
      await prisma.amc.update({
        where: { id },
        data: {
          [`${quarter}Status`]:      "done",
          [`${quarter}CheckInTime`]: null,
        } as any,
      })

      let invoiceId: string | null = null
      const billingAmount = (amc as any)[`${quarter}Billing`]
      if (billingAmount) {
        const invoice = await prisma.invoice.create({
          data: {
            companyId: worker.companyId!,
            amcId: id,
            invoiceNumber: `AMC-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            invoiceType: "AMC",
            status: "draft",
            total: Number(billingAmount),
            subtotal: Number(billingAmount),
            clientId: amc.clientId ?? undefined,
            createdBy: worker.id,
            issueDate: checkedOutAt,
          } as any,
        })
        invoiceId = invoice.id
      }

      // Activity log Path A (non-blocking)
      const contractNoA: string = (amc as any).contractNo ?? ""
      prisma.activityLog.create({
        data: {
          action: "worker_check_out",
          description: `AMC checkout: ${contractNoA} — ${quarter.toUpperCase()} — Completed`,
          metadata: JSON.stringify({
            amcId: id,
            type: "amc",
            contractNo: contractNoA,
            quarter,
            finalStatus: "done",
            checkedOutAt: checkedOutAt.toISOString(),
            invoiceId,
            projectId: (amc as any).project?.id ?? null,
          }),
          projectId: (amc as any).project?.id ?? null,
          userId: worker.id,
          companyId: worker.companyId!,
        },
      } as any).catch(() => {})

      return NextResponse.json({
        success: true,
        data: {
          checkedOutAt: checkedOutAt.toISOString(),
          quarter,
          finalStatus: "done",
          invoiceId,
        },
      })
    }

    // Path B: checkout without mark-complete → set to "checked_out", can re-check-in later
    await prisma.amc.update({
      where: { id },
      data: {
        [`${quarter}Status`]:      "checked_out",
        [`${quarter}CheckInTime`]: null,
      } as any,
    })

    // Activity log Path B (non-blocking)
    const contractNoB: string = (amc as any).contractNo ?? ""
    prisma.activityLog.create({
      data: {
        action: "worker_check_out",
        description: `AMC checkout: ${contractNoB} — ${quarter.toUpperCase()} — Checked Out`,
        metadata: JSON.stringify({
          amcId: id,
          type: "amc",
          contractNo: contractNoB,
          quarter,
          finalStatus: "checked_out",
          checkedOutAt: checkedOutAt.toISOString(),
          projectId: (amc as any).project?.id ?? null,
        }),
        projectId: (amc as any).project?.id ?? null,
        userId: worker.id,
        companyId: worker.companyId!,
      },
    } as any).catch(() => {})

    return NextResponse.json({
      success: true,
      data: {
        checkedOutAt: checkedOutAt.toISOString(),
        quarter,
        finalStatus: "checked_out",
        invoiceId: null,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }
    console.error("AMC checkout error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

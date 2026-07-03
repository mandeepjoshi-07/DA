import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

const VALID_QUARTERS = ["q1", "q2", "q3", "q4"] as const

export async function GET(request: NextRequest) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const amcId = searchParams.get("amcId")
    const quarter = searchParams.get("quarter")

    if (!amcId || !quarter) {
      return NextResponse.json({ success: false, error: "amcId and quarter are required" }, { status: 400 })
    }
    if (!VALID_QUARTERS.includes(quarter as any)) {
      return NextResponse.json({ success: false, error: "quarter must be q1|q2|q3|q4" }, { status: 400 })
    }

    // Verify AMC is assigned to this worker
    const amc = await prisma.amc.findFirst({
      where: { id: amcId, companyId: worker.companyId! },
      include: {
        client: { select: { name: true } },
        project: { select: { id: true, name: true } },
      },
    })
    if (!amc) return NextResponse.json({ success: false, error: "AMC not found" }, { status: 404 })

    const assignedTo: string = (amc as any)[`${quarter}AssignedTo`] ?? ""
    const assignedIds = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
    if (!assignedIds.includes(worker.id)) {
      return NextResponse.json({ success: false, error: "You are not assigned to this quarter" }, { status: 403 })
    }

    const contractNo: string = (amc as any).contractNo ?? ""

    // Fetch activity logs where metadata contains amcId + quarter
    const logs = await prisma.activityLog.findMany({
      where: {
        companyId: worker.companyId!,
        userId: worker.id,
        action: { in: ["worker_check_in", "worker_check_out", "task_status_update"] },
        metadata: { contains: amcId },
      },
      orderBy: { createdAt: "asc" },
    })

    // Parse logs for this amcId+quarter, then pair checkin+checkout into sessions
    const parsed = logs
      .map(log => {
        let meta: any = {}
        try { meta = JSON.parse(log.metadata ?? "{}") } catch { meta = {} }
        if (meta.amcId !== amcId || meta.quarter !== quarter) return null
        return { action: log.action, timestamp: log.createdAt.toISOString(), meta }
      })
      .filter(Boolean) as { action: string; timestamp: string; meta: any }[]

    // Group into sessions: each checkin opens a session, checkout closes it
    const sessions: any[] = []
    let current: any = null

    for (const log of parsed) {
      if (log.action === "worker_check_in") {
        if (current) sessions.push(current)
        current = {
          checkInTime: log.timestamp,
          checkOutTime: null,
          status: "in_progress",
          finalStatus: null,
          timeTaken: null,
          workCompleted: null,
          location: log.meta.location ?? null,
          isWithinRadius: log.meta.isWithinRadius ?? null,
          distance: log.meta.distance ?? null,
          invoiceId: null,
        }
      } else if (log.action === "task_status_update" && current) {
        current.status = log.meta.status ?? "completed"
        current.workCompleted = log.meta.workCompleted ?? null
        current.timeTaken = log.meta.timeTaken ?? null
      } else if (log.action === "worker_check_out" && current) {
        current.checkOutTime = log.timestamp
        current.finalStatus = log.meta.finalStatus ?? null
        current.status = log.meta.finalStatus === "done" ? "done" : "checked_out"
        current.invoiceId = log.meta.invoiceId ?? null
        if (log.meta.timeTaken != null) current.timeTaken = log.meta.timeTaken
        sessions.push(current)
        current = null
      }
    }
    if (current) sessions.push(current)

    const currentStatus: string = (amc as any)[`${quarter}Status`] ?? "pending"

    return NextResponse.json({
      success: true,
      data: {
        amcId,
        quarter,
        type: "amc",
        itemName: `${contractNo} — ${quarter.toUpperCase()}`,
        clientName: amc.client?.name ?? contractNo,
        projectId: amc.project?.id ?? null,
        projectName: amc.project?.name ?? null,
        currentStatus,
        sessions,
      },
    })
  } catch (error) {
    console.error("AMC history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

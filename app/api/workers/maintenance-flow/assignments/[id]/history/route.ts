import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params

    // Verify assignment belongs to this worker
    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
      include: {
        machineContract: {
          select: { machineName: true, machineNo: true, clientName: true, source: true },
        },
      },
    })
    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })

    // Fetch activity logs where metadata contains this assignmentId
    const logs = await prisma.activityLog.findMany({
      where: {
        companyId: worker.companyId!,
        userId: worker.id,
        action: { in: ["worker_check_in", "worker_check_out", "task_status_update"] },
        metadata: { contains: id },
      },
      orderBy: { createdAt: "asc" },
    })

    // Parse logs for this assignmentId, then pair checkin+checkout into sessions
    const parsed = logs
      .map(log => {
        let meta: any = {}
        try { meta = JSON.parse(log.metadata ?? "{}") } catch { meta = {} }
        if (meta.assignmentId !== id) return null
        return { action: log.action, timestamp: log.createdAt.toISOString(), meta }
      })
      .filter(Boolean) as { action: string; timestamp: string; meta: any }[]

    // Group into sessions: each checkin opens a session, checkout/mark-complete closes it
    const sessions: any[] = []
    let current: any = null

    for (const log of parsed) {
      if (log.action === "worker_check_in") {
        // save any unclosed session first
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
        }
      } else if (log.action === "task_status_update" && current) {
        current.status = log.meta.status ?? "completed"
        current.workCompleted = log.meta.workCompleted ?? null
        current.timeTaken = log.meta.timeTaken ?? null
      } else if (log.action === "worker_check_out" && current) {
        current.checkOutTime = log.timestamp
        current.finalStatus = log.meta.finalStatus ?? null
        current.status = log.meta.finalStatus === "done" ? "done" : "checked_out"
        if (log.meta.timeTaken != null) current.timeTaken = log.meta.timeTaken
        sessions.push(current)
        current = null
      }
    }
    // push unclosed session (still active)
    if (current) sessions.push(current)

    const source = assignment.machineContract?.source ?? "Service"

    return NextResponse.json({
      success: true,
      data: {
        assignmentId: id,
        type: source === "Individual" ? "individual" : "service",
        itemName: [assignment.machineContract?.machineName, assignment.machineContract?.machineNo].filter(Boolean).join(" — "),
        clientName: assignment.machineContract?.clientName ?? null,
        currentStatus: assignment.status,
        sessions,
      },
    })
  } catch (error) {
    console.error("Assignment history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

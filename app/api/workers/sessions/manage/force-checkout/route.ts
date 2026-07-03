import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!["admin", "manager"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Manager access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { sessionId, reason } = body

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "Session ID is required" },
        { status: 400 }
      )
    }

    // Get the session
    const workSession = await (prisma as any).workSession.findFirst({
      where: {
        id: sessionId,
        companyId: user.companyId!,
        status: "active"
      },
      include: {
        project: {
          select: {
            id: true,
            name: true
          }
        },
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true
          }
        }
      }
    })

    if (!workSession) {
      return NextResponse.json(
        { success: false, error: "Active work session not found" },
        { status: 404 }
      )
    }

    // Calculate duration
    const checkOutTime = new Date()
    const duration = Math.round((checkOutTime.getTime() - workSession.checkInTime.getTime()) / (1000 * 60))

    // Force check out
    const updatedSession = await (prisma as any).workSession.update({
      where: { id: sessionId },
      data: {
        checkOutTime: checkOutTime,
        duration: duration,
        status: "force_checked_out",
        notes: workSession.notes ? `${workSession.notes}\n\nForce checked out by ${user.firstName} ${user.lastName}. Reason: ${reason || 'No reason provided'}` : `Force checked out by ${user.firstName} ${user.lastName}. Reason: ${reason || 'No reason provided'}`
      }
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        action: "worker_force_check_out",
        description: `Associate was force checked out by manager`,
        metadata: JSON.stringify({
          sessionId: workSession.id,
          projectId: workSession.projectId,
          workerId: workSession.workerId,
          workerName: `${workSession.worker.firstName} ${workSession.worker.lastName}`,
          managerId: user.id,
          managerName: `${user.firstName} ${user.lastName}`,
          reason: reason || 'No reason provided',
          checkInTime: workSession.checkInTime,
          checkOutTime: checkOutTime,
          duration: duration
        }),
        projectId: workSession.projectId,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    // Send notification to worker
    await NotificationService.createNotification({
      companyId: user.companyId!,
      userId: workSession.workerId,
      title: "Force Checked Out",
      message: `You have been force checked out from project "${workSession.project.name}" by ${user.firstName} ${user.lastName}. Reason: ${reason || 'No reason provided'}`,
      type: "warning",
      actionUrl: `/workers/sessions`,
      metadata: JSON.stringify({
        sessionId: workSession.id,
        projectId: workSession.projectId,
        managerId: user.id,
        managerName: `${user.firstName} ${user.lastName}`,
        reason: reason || 'No reason provided'
      })
    })

    return NextResponse.json({
      success: true,
      data: {
        session: {
          id: updatedSession.id,
          projectName: workSession.project.name,
          workerName: `${workSession.worker.firstName} ${workSession.worker.lastName}`,
          checkInTime: updatedSession.checkInTime,
          checkOutTime: updatedSession.checkOutTime,
          duration: updatedSession.duration,
          status: updatedSession.status
        }
      },
      message: `Successfully force checked out worker from project`
    })
  } catch (error) {
    console.error("Force check out error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

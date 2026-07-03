import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { 
      latitude, 
      longitude, 
      accuracy, 
      notes,
      workType = "other"
    } = body

    // Validate location data
    if (!latitude || !longitude) {
      return NextResponse.json(
        { success: false, error: "Location coordinates are required" },
        { status: 400 }
      )
    }

    // Get task details
    const task = await prisma.workflowTask.findFirst({
      where: {
        id: id,
        assigneeId: user.id,
        companyId: user.companyId!
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                projectManagerId: true,
                createdById: true,
                clientName: true,
                clientPhone: true
              }
            }
          }
        }
      }
    })

    if (!task) {
      return NextResponse.json(
        { success: false, error: "Task not found or access denied" },
        { status: 404 }
      )
    }

    // Check if already checked in
    const existingSession = await prisma.workSession.findFirst({
      where: {
        workerId: user.id,
        projectId: task.stage.project.id,
        status: "active"
      }
    })

    if (existingSession) {
      return NextResponse.json(
        { success: false, error: "Already checked in to this project" },
        { status: 400 }
      )
    }

    // Case 2: If worker is checking in to project but not clocked in from header, also clock in from header
    try {
      const activeUserWorkSession = await prisma.userWorkSession.findFirst({
        where: {
          userId: user.id,
          status: "active"
        }
      })

      if (!activeUserWorkSession) {
        // Create header clock-in session if it doesn't exist
        const locationData = JSON.stringify({
          latitude,
          longitude,
          accuracy: accuracy || null
        })

        // Create header clock-in session - explicitly store as UTC
        // Prisma will automatically store DateTime fields as UTC in the database
        await prisma.userWorkSession.create({
          data: {
            userId: user.id,
            companyId: user.companyId!,
            clockInTime: new Date(), // Stored as UTC in database
            status: "active",
            location: locationData,
            notes: notes || null
          }
        })
      }
    } catch (userWorkSessionError) {
      console.error("Error creating/checking UserWorkSession:", userWorkSessionError)
      // Continue with project check-in even if header clock-in fails
    }

    // Create work session - explicitly store check-in time as UTC
    // Prisma will automatically store DateTime fields as UTC in the database
    const workSession = await prisma.workSession.create({
      data: {
        workerId: user.id,
        projectId: task.stage.project.id,
        checkInTime: new Date(), // Stored as UTC in database
        workType: workType,
        status: "active",
        notes: notes,
        checkInLocation: {
          latitude: latitude,
          longitude: longitude,
          accuracy: accuracy || null
        } as any,
        companyId: user.companyId!
      },
      include: {
        project: {
          select: {
            name: true
          }
        }
      }
    })

    // Update task status to in_progress if it's pending
    if (task.status === "pending") {
      await prisma.workflowTask.update({
        where: { id: task.id },
        data: { status: "in_progress" }
      })
    }

    // Send notifications
    const project = task.stage.project
    const notificationTargets = [
      project.projectManagerId,
      project.createdById
    ].filter(Boolean) as string[]

    await Promise.all(
      notificationTargets.map(async (targetUserId) => {
        if (targetUserId !== user.id) {
          try {
            // Database notification
            await NotificationService.createNotification({
              companyId: user.companyId!,
              userId: targetUserId,
              title: "Associate Checked In",
              message: `${user.firstName} ${user.lastName} has checked in to task "${task.title}" in project "${project.name}"`,
              type: "info",
              actionUrl: `/projects/${project.id}`,
              metadata: JSON.stringify({
                taskId: task.id,
                projectId: project.id,
                projectName: project.name,
                taskTitle: task.title,
                workerId: user.id,
                workerName: `${user.firstName} ${user.lastName}`,
                checkInTime: workSession.checkInTime,
                location: {
                  latitude,
                  longitude,
                  accuracy
                }
              })
            })

            // Push notification
            await NotificationService.sendToUser(targetUserId, {
              title: "Associate Checked In",
              body: `${user.firstName} ${user.lastName} has checked in to task "${task.title}"`,
              data: {
                type: 'task_checkin',
                taskId: task.id,
                projectId: project.id,
                projectName: project.name,
                actionUrl: `/projects/${project.id}`
              }
            })
          } catch (error) {
            console.error('Error sending check-in notification:', error)
          }
        }
      })
    )

    // Get the header session data to include in response
    let headerSessionData = null
    try {
      const activeUserWorkSession = await prisma.userWorkSession.findFirst({
        where: {
          userId: user.id,
          status: "active"
        }
      })

      if (activeUserWorkSession) {
        const currentDuration = Math.round(
          (new Date().getTime() - activeUserWorkSession.clockInTime.getTime()) / (1000 * 60)
        )
        let location = null
        if (activeUserWorkSession.location) {
          try {
            location = JSON.parse(activeUserWorkSession.location)
          } catch (e) {
            // Location is not valid JSON, ignore
          }
        }
        headerSessionData = {
          id: activeUserWorkSession.id,
          clockInTime: activeUserWorkSession.clockInTime,
          status: activeUserWorkSession.status,
          currentDuration: currentDuration,
          location: location,
          notes: activeUserWorkSession.notes
        }
      }
    } catch (error) {
      console.error("Error fetching header session for response:", error)
    }

    return NextResponse.json({
      success: true,
      data: {
        sessionId: workSession.id,
        checkInTime: workSession.checkInTime,
        projectName: workSession.project.name,
        headerSession: headerSessionData, // Include header session data
        message: "Successfully checked in to task"
      }
    })
  } catch (error) {
    console.error("Task check-in error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

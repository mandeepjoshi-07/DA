import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"

const checkInSchema = z.object({
  projectId: z.string().min(1, "Project ID is required"),
  latitude: z.number().min(-90).max(90, "Invalid latitude"),
  longitude: z.number().min(-180).max(180, "Invalid longitude"),
  accuracy: z.number().optional(),
  notes: z.string().optional(),
  workType: z.enum(["installation", "maintenance", "repair", "inspection", "other"]).optional()
})

const checkOutSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
  latitude: z.number().min(-90).max(90, "Invalid latitude"),
  longitude: z.number().min(-180).max(180, "Invalid longitude"),
  accuracy: z.number().optional(),
  notes: z.string().optional(),
  workCompleted: z.string().optional()
})

// Helper function to handle check-out logic
async function handleCheckOut(request: NextRequest, user: any, validatedData: any) {
  const { sessionId, latitude, longitude, accuracy, notes, workCompleted } = validatedData

  // Validate coordinates
  if (!isValidCoordinates(latitude, longitude)) {
    return NextResponse.json(
      { success: false, error: "Invalid coordinates provided" },
      { status: 400 }
    )
  }

  // Get active session
  const workSession = await (prisma as any).workSession.findFirst({
    where: {
      id: sessionId,
      workerId: user.id,
      status: "active"
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          latitude: true,
          longitude: true,
          locationRadius: true
        }
      }
    }
  }) as any

  if (!workSession) {
    return NextResponse.json(
      { success: false, error: "Active work session not found" },
      { status: 404 }
    )
  }

  // Verify location if project has coordinates
  let locationVerification = null
  let isLocationMismatch = false
  if (workSession.project.latitude && workSession.project.longitude) {
    const workerLocation: Coordinates = { latitude, longitude }
    const projectLocation: Coordinates = { 
      latitude: Number(workSession.project.latitude), 
      longitude: Number(workSession.project.longitude) 
    }
    const radius = workSession.project.locationRadius || 100

    locationVerification = verifyLocation(workerLocation, projectLocation, radius)

    // Check if location is outside radius but allow check-out anyway
    if (!locationVerification.isWithinRadius) {
      isLocationMismatch = true
      // Continue with check-out instead of returning error
    }
  }

  // Calculate work duration - explicitly store checkout time as UTC
  // new Date() creates a Date object representing current time
  // Prisma will automatically store DateTime fields as UTC in the database
  const checkOutTime = new Date()
  const duration = Math.round((checkOutTime.getTime() - workSession.checkInTime.getTime()) / (1000 * 60)) // minutes

  // Update work session
  const updatedSession = await (prisma as any).workSession.update({
    where: { id: sessionId },
    data: {
      checkOutTime: checkOutTime,
      checkOutLocation: JSON.stringify({
        latitude,
        longitude,
        accuracy
      }),
      duration: duration,
      workCompleted: workCompleted,
      notes: notes,
      status: "completed"
    },
    include: {
      project: {
        select: {
          id: true,
          name: true
        }
      }
    }
  })

  // Create activity log
  await prisma.activityLog.create({
    data: {
      action: "worker_check_out",
      description: `Associate checked out from project${isLocationMismatch ? ' (outside project radius)' : ''}`,
      metadata: JSON.stringify({
        sessionId: workSession.id,
        projectId: workSession.projectId,
        workerId: user.id,
        workerName: `${user.firstName} ${user.lastName}`,
        checkInTime: workSession.checkInTime,
        checkOutTime: checkOutTime,
        duration: duration,
        workCompleted: workCompleted,
        location: { latitude, longitude },
        accuracy,
        notes,
        verification: locationVerification ? {
          isWithinRadius: locationVerification.isWithinRadius,
          distance: locationVerification.distance,
          radius: locationVerification.radius
        } : null,
        locationMismatch: isLocationMismatch
      }),
      projectId: workSession.projectId,
      userId: user.id,
      companyId: user.companyId!
    }
  })

  // Send location mismatch notification to project manager if applicable
  if (isLocationMismatch && workSession.project.projectManagerId) {
    try {
      const radius = workSession.project.locationRadius || 100
      const distance = locationVerification?.distance || 0
      
      // Send push notification to project manager
      await NotificationService.sendToUser(workSession.project.projectManagerId, {
        title: "Associate Check-out Outside Project Location",
        body: `${user.firstName} ${user.lastName} checked out from project "${workSession.project.name}" but is ${distance}m away from the project location (radius: ${radius}m)`,
        data: {
          type: 'location_mismatch_checkout',
          actionUrl: `/projects/${workSession.projectId}`,
          sessionId: workSession.id,
          projectId: workSession.projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          projectName: workSession.project.name,
          checkOutTime: checkOutTime.toISOString(),
          duration: duration.toString(),
          distance: distance.toString(),
          radius: radius.toString(),
          workerLocation: JSON.stringify({ latitude, longitude })
        }
      })

      // Create database notification for project manager
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: workSession.project.projectManagerId,
        title: "Associate Check-out Outside Project Location",
        message: `${user.firstName} ${user.lastName} checked out from project "${workSession.project.name}" but is ${distance}m away from the project location (radius: ${radius}m)`,
        type: "warning",
        actionUrl: `/projects/${workSession.projectId}`,
        metadata: JSON.stringify({
          sessionId: workSession.id,
          projectId: workSession.projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          projectName: workSession.project.name,
          checkOutTime: checkOutTime,
          duration: duration,
          distance: distance,
          radius: radius,
          workerLocation: { latitude, longitude },
          projectLocation: {
            latitude: Number(workSession.project.latitude),
            longitude: Number(workSession.project.longitude)
          }
        })
      })
    } catch (notificationError) {
      console.error("Error sending location mismatch notification:", notificationError)
      // Don't fail the check-out if notification fails
    }
  }

  // Send notifications to project managers and relevant parties
  const projectManagers = await prisma.user.findMany({
    where: {
      companyId: user.companyId!,
      role: { in: ['admin', 'manager'] },
      isActive: true
    },
    select: { id: true, fcmToken: true }
  })

  // Send push notifications to project managers
  const notificationPromises = projectManagers.map(manager => 
    NotificationService.sendToUser(manager.id, {
      title: "Associate Checked Out",
      body: `${user.firstName} ${user.lastName} has checked out from project "${workSession.project.name}" after ${duration} minutes`,
      data: {
        type: 'worker_check_out',
        actionUrl: `/projects/${workSession.projectId}`,
        sessionId: workSession.id,
        projectId: workSession.projectId,
        workerId: user.id,
        workerName: `${user.firstName} ${user.lastName}`,
        checkOutTime: checkOutTime.toISOString(),
        duration: duration.toString()
      }
    })
  )

  // Also create database notification
  await NotificationService.createNotification({
    companyId: user.companyId!,
    userId: workSession.project.creator?.id || workSession.project.projectManager?.id,
    title: "Associate Checked Out",
    message: `${user.firstName} ${user.lastName} has checked out from project "${workSession.project.name}" after ${duration} minutes`,
    type: "info",
    actionUrl: `/projects/${workSession.projectId}`,
    metadata: JSON.stringify({
      sessionId: workSession.id,
      projectId: workSession.projectId,
      workerId: user.id,
      workerName: `${user.firstName} ${user.lastName}`,
      checkOutTime: checkOutTime,
      duration: duration
    })
  })

  // Send confirmation notification to the worker
  const workerNotificationPromise = NotificationService.sendToUser(user.id, {
    title: "Check-out Successfully",
    body: `You have successfully checked out from project "${workSession.project.name}" after ${duration} minutes`,
    data: {
      type: 'worker_check_out_confirmation',
      actionUrl: `/workers/projects/${workSession.projectId}`,
      sessionId: workSession.id,
      projectId: workSession.projectId,
      projectName: workSession.project.name,
      checkOutTime: checkOutTime.toISOString(),
      duration: duration.toString()
    }
  })

  // Send notifications in parallel
  await Promise.allSettled([...notificationPromises, workerNotificationPromise])

  // Note: Project checkout does NOT automatically clock out from header
  // Only header checkout will clock out from project (handled in clock/out route)

  return NextResponse.json({
    success: true,
    data: {
      session: {
        id: updatedSession.id,
        projectId: updatedSession.projectId,
        projectName: updatedSession.project.name,
        checkInTime: updatedSession.checkInTime,
        checkOutTime: updatedSession.checkOutTime,
        duration: updatedSession.duration,
        workType: updatedSession.workType,
        status: updatedSession.status,
        workCompleted: updatedSession.workCompleted
      },
      verification: locationVerification ? {
        isWithinRadius: locationVerification.isWithinRadius,
        distance: locationVerification.distance,
        radius: locationVerification.radius,
        message: locationVerification.message
      } : null,
      locationMismatch: isLocationMismatch
    },
    message: isLocationMismatch 
      ? `Successfully checked out. Work duration: ${duration} minutes (outside project radius - project manager notified)`
      : `Successfully checked out. Work duration: ${duration} minutes`
  })
}

// Check In
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    
    // Determine if this is a check-in or check-out based on the request body
    const isCheckOut = body.sessionId && !body.projectId
    const validatedData = isCheckOut ? checkOutSchema.parse(body) : checkInSchema.parse(body)
    
    if (isCheckOut) {
      // Handle check-out via POST (fallback for frontend compatibility)
      try {
        return await handleCheckOut(request, user, validatedData)
      } catch (error) {
        console.error("Check out error (POST):", error)
        if (error instanceof z.ZodError) {
          return NextResponse.json(
            {
              success: false,
              error: error.errors[0].message,
            },
            { status: 400 },
          )
        }
        return NextResponse.json(
          { success: false, error: "Internal server error" },
          { status: 500 }
        )
      }
    }
    
    // Extract data based on whether it's check-in or check-out
    const { latitude, longitude, accuracy, notes } = validatedData
    const projectId = 'projectId' in validatedData ? validatedData.projectId : undefined
    const workType = 'workType' in validatedData ? validatedData.workType : undefined

    // Validate that we have projectId for check-in
    if (!projectId) {
      return NextResponse.json(
        { success: false, error: "Project ID is required for check-in" },
        { status: 400 }
      )
    }

    // Validate coordinates
    if (!isValidCoordinates(latitude, longitude)) {
      return NextResponse.json(
        { success: false, error: "Invalid coordinates provided" },
        { status: 400 }
      )
    }

    // Check if worker is already checked in to any project
    const activeSession = await (prisma as any).workSession.findFirst({
      where: {
        workerId: user.id,
        status: "active"
      }
    })

    if (activeSession) {
      return NextResponse.json({
        success: false,
        error: "You are already checked in to another project",
        data: {
          activeSession: {
            id: activeSession.id,
            projectId: activeSession.projectId,
            checkInTime: activeSession.checkInTime,
            projectName: activeSession.project?.name
          }
        }
      }, { status: 400 })
    }

    // Get project with location data and project manager
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
        OR: [
          { projectManagerId: user.id },
          { 
            tasks: {
              some: {
                assignedTo: user.id
              }
            }
          },
          {
            workflowStages: {
              some: {
                tasks: {
                  some: {
                    assigneeId: user.id
                  }
                }
              }
            }
          }
        ]
      },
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
        projectManagerId: true,
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      } as any
    }) as any

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Verify location if project has coordinates
    let locationVerification = null
    let isLocationMismatch = false
    if (project.latitude && project.longitude) {
      const workerLocation: Coordinates = { latitude, longitude }
      const projectLocation: Coordinates = { 
        latitude: Number(project.latitude), 
        longitude: Number(project.longitude) 
      }
      const radius = project.locationRadius || 100

      locationVerification = verifyLocation(workerLocation, projectLocation, radius)

      // Check if location is outside radius but allow check-in anyway
      if (!locationVerification.isWithinRadius) {
        isLocationMismatch = true
        // Continue with check-in instead of returning error
      }
    }

    // Case 2: If worker is checking in to project but not clocked in from header, also clock in from header
    let userWorkSession = null
    try {
      const activeUserWorkSession = await (prisma as any).userWorkSession.findFirst({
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
        userWorkSession = await (prisma as any).userWorkSession.create({
          data: {
            userId: user.id,
            companyId: user.companyId!,
            clockInTime: new Date(), // Stored as UTC in database
            status: "active",
            location: locationData,
            notes: notes || null
          }
        })
      } else {
        userWorkSession = activeUserWorkSession
      }
    } catch (userWorkSessionError) {
      console.error("Error creating/checking UserWorkSession:", userWorkSessionError)
      // Continue with project check-in even if header clock-in fails
    }

    // Create work session - explicitly store check-in time as UTC
    // Prisma will automatically store DateTime fields as UTC in the database
    const workSession = await (prisma as any).workSession.create({
      data: {
        worker: {
          connect: { id: user.id }
        },
        project: {
          connect: { id: projectId }
        },
        company: {
          connect: { id: user.companyId! }
        },
        checkInTime: new Date(), // Stored as UTC in database
        checkInLocation: JSON.stringify({
          latitude,
          longitude,
          accuracy
        }),
        workType: workType || "other",
        notes: notes,
        status: "active"
      }
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        action: "worker_check_in",
        description: `Associate checked in to project${isLocationMismatch ? ' (outside project radius)' : ''}`,
        metadata: JSON.stringify({
          sessionId: workSession.id,
          projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          workType: workType || "other",
          location: { latitude, longitude },
          accuracy,
          notes,
          verification: locationVerification ? {
            isWithinRadius: locationVerification.isWithinRadius,
            distance: locationVerification.distance,
            radius: locationVerification.radius
          } : null,
          locationMismatch: isLocationMismatch
        }),
        projectId,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    // Send location mismatch notification to project manager if applicable
    if (isLocationMismatch && project.projectManagerId) {
      try {
        const radius = project.locationRadius || 100
        const distance = locationVerification?.distance || 0
        
        // Send push notification to project manager
        await NotificationService.sendToUser(project.projectManagerId, {
          title: "Associate Check-in Outside Project Location",
          body: `${user.firstName} ${user.lastName} checked in to project "${project.name}" but is ${distance}m away from the project location (radius: ${radius}m)`,
          data: {
            type: 'location_mismatch_checkin',
            actionUrl: `/projects/${projectId}`,
            sessionId: workSession.id,
            projectId,
            workerId: user.id,
            workerName: `${user.firstName} ${user.lastName}`,
            projectName: project.name,
            checkInTime: workSession.checkInTime.toISOString(),
            distance: distance.toString(),
            radius: radius.toString(),
            workerLocation: JSON.stringify({ latitude, longitude })
          }
        })

        // Create database notification for project manager
        await NotificationService.createNotification({
          companyId: user.companyId!,
          userId: project.projectManagerId,
          title: "Associate Check-in Outside Project Location",
          message: `${user.firstName} ${user.lastName} checked in to project "${project.name}" but is ${distance}m away from the project location (radius: ${radius}m)`,
          type: "warning",
          actionUrl: `/projects/${projectId}`,
          metadata: JSON.stringify({
            sessionId: workSession.id,
            projectId,
            workerId: user.id,
            workerName: `${user.firstName} ${user.lastName}`,
            projectName: project.name,
            checkInTime: workSession.checkInTime,
            distance: distance,
            radius: radius,
            workerLocation: { latitude, longitude },
            projectLocation: {
              latitude: Number(project.latitude),
              longitude: Number(project.longitude)
            }
          })
        })
      } catch (notificationError) {
        console.error("Error sending location mismatch notification:", notificationError)
        // Don't fail the check-in if notification fails
      }
    }

    // Send notifications to project managers and relevant parties
    const projectManagers = await prisma.user.findMany({
      where: {
        companyId: user.companyId!,
        role: { in: ['admin', 'manager'] },
        isActive: true
      },
      select: { id: true, fcmToken: true }
    })

    // Send push notifications to project managers
    const notificationPromises = projectManagers.map(manager => 
      NotificationService.sendToUser(manager.id, {
        title: "Associate Checked In",
        body: `${user.firstName} ${user.lastName} has checked in to project "${project.name}"`,
        data: {
          type: 'worker_check_in',
          actionUrl: `/projects/${projectId}`,
          sessionId: workSession.id,
          projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          checkInTime: workSession.checkInTime.toISOString()
        }
      })
    )

    // Also create database notification
    await NotificationService.createNotification({
      companyId: user.companyId!,
      userId: project.creator?.id || project.projectManager?.id,
      title: "Associate Checked In",
      message: `${user.firstName} ${user.lastName} has checked in to project "${project.name}"`,
      type: "info",
      actionUrl: `/projects/${projectId}`,
      metadata: JSON.stringify({
        sessionId: workSession.id,
        projectId,
        workerId: user.id,
        workerName: `${user.firstName} ${user.lastName}`,
        checkInTime: workSession.checkInTime
      })
    })

    // Send confirmation notification to the worker
    const workerNotificationPromise = NotificationService.sendToUser(user.id, {
      title: "Check-in Successfully",
      body: `You have successfully checked in to project "${project.name}"`,
      data: {
        type: 'worker_check_in_confirmation',
        actionUrl: `/workers/projects/${projectId}`,
        sessionId: workSession.id,
        projectId,
        projectName: project.name,
        checkInTime: workSession.checkInTime.toISOString()
      }
    })

    // Send notifications in parallel
    await Promise.allSettled([...notificationPromises, workerNotificationPromise])

    // Get the header session data to include in response
    let headerSessionData = null
    if (userWorkSession) {
      const currentDuration = Math.round(
        (new Date().getTime() - userWorkSession.clockInTime.getTime()) / (1000 * 60)
      )
      let location = null
      if (userWorkSession.location) {
        try {
          location = JSON.parse(userWorkSession.location)
        } catch (e) {
          // Location is not valid JSON, ignore
        }
      }
      headerSessionData = {
        id: userWorkSession.id,
        clockInTime: userWorkSession.clockInTime,
        status: userWorkSession.status,
        currentDuration: currentDuration,
        location: location,
        notes: userWorkSession.notes
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        session: {
          id: workSession.id,
          projectId: workSession.projectId,
          projectName: project.name,
          checkInTime: workSession.checkInTime,
          workType: workSession.workType,
          status: workSession.status,
          location: {
            latitude: workSession.checkInLocation.latitude,
            longitude: workSession.checkInLocation.longitude,
            accuracy: workSession.checkInLocation.accuracy
          }
        },
        headerSession: headerSessionData, // Include header session data
        verification: locationVerification ? {
          isWithinRadius: locationVerification.isWithinRadius,
          distance: locationVerification.distance,
          radius: locationVerification.radius,
          message: locationVerification.message
        } : null,
        locationMismatch: isLocationMismatch
      },
      message: isLocationMismatch 
        ? "Successfully checked in to project (outside project radius - project manager notified)"
        : "Successfully checked in to project"
    })
  } catch (error) {
    console.error("Check in error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Check Out
export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = checkOutSchema.parse(body)
    
    try {
      return await handleCheckOut(request, user, validatedData)
    } catch (error) {
      console.error("Check out error (PATCH):", error)
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          {
            success: false,
            error: error.errors[0].message,
          },
          { status: 400 },
        )
      }
      return NextResponse.json(
        { success: false, error: "Internal server error" },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error("Check out error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Get active session
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    // Get active session
    const activeSession = await (prisma as any).workSession.findFirst({
      where: {
        workerId: user.id,
        status: "active"
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            locationAddress: true,
            locationCity: true,
            locationState: true,
            locationZip: true
          }
        }
      }
    })

    if (!activeSession) {
      return NextResponse.json({
        success: true,
        data: {
          activeSession: null,
          message: "No active work session"
        }
      })
    }

    // Calculate current duration
    const currentTime = new Date()
    const currentDuration = Math.round((currentTime.getTime() - activeSession.checkInTime.getTime()) / (1000 * 60)) // minutes

    return NextResponse.json({
      success: true,
      data: {
        activeSession: {
          id: activeSession.id,
          projectId: activeSession.projectId,
          projectName: activeSession.project.name,
          projectAddress: [
            activeSession.project.locationAddress,
            activeSession.project.locationCity,
            activeSession.project.locationState,
            activeSession.project.locationZip
          ].filter(Boolean).join(", "),
          checkInTime: activeSession.checkInTime,
          workType: activeSession.workType,
          notes: activeSession.notes,
          currentDuration: currentDuration,
          status: activeSession.status
        }
      }
    })
  } catch (error) {
    console.error("Get active session error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

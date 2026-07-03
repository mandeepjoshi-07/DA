import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { NotificationService } from "@/lib/services/notification.service"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { z } from "zod"

const locationTrackingSchema = z.object({
  projectId: z.string().min(1, "Project ID is required"),
  latitude: z.number().min(-90).max(90, "Invalid latitude"),
  longitude: z.number().min(-180).max(180, "Invalid longitude"),
  accuracy: z.number().optional(),
  timestamp: z.string().datetime().optional(),
  action: z.enum(["arrived", "left", "check_in", "check_out"]),
  notes: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Check if user is a worker
    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Associate access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = locationTrackingSchema.parse(body)
    const { projectId, latitude, longitude, accuracy, timestamp, action, notes } = validatedData

    // Validate coordinates
    if (!isValidCoordinates(latitude, longitude)) {
      return NextResponse.json(
        { success: false, error: "Invalid coordinates provided" },
        { status: 400 }
      )
    }

    // Verify worker has access to this project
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
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    }) as any

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Verify location if project has coordinates
    let locationVerification = null
    if (project.latitude && project.longitude) {
      const workerLocation: Coordinates = { latitude, longitude }
      const projectLocation: Coordinates = { 
        latitude: Number(project.latitude), 
        longitude: Number(project.longitude) 
      }
      const radius = project.locationRadius || 100

      locationVerification = verifyLocation(workerLocation, projectLocation, radius)

      // For check-in actions, require location verification
      if ((action === "check_in" || action === "arrived") && !locationVerification.isWithinRadius) {
        return NextResponse.json({
          success: false,
          error: "Location verification failed",
          data: {
            verification: locationVerification,
            message: `You must be within ${radius}m of the project location to check in. You are currently ${locationVerification.distance}m away.`
          }
        }, { status: 400 })
      }
    }

    // Create location tracking record
    const locationRecord = await prisma.activityLog.create({
      data: {
        action: `worker_${action}`,
        description: `Associate ${action} at project location`,
        metadata: JSON.stringify({
          projectId,
          latitude,
          longitude,
          accuracy,
          timestamp: timestamp || new Date().toISOString(),
          notes,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          locationVerification: locationVerification ? {
            isWithinRadius: locationVerification.isWithinRadius,
            distance: locationVerification.distance,
            radius: locationVerification.radius
          } : null
        }) as any,
        projectId,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    // Create notifications for project stakeholders
    const notificationTitle = `Associate ${action === "arrived" ? "Arrived" : action === "left" ? "Left" : action.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())} at Project`
    const notificationMessage = `Associate ${user.firstName} ${user.lastName} has ${action} at project "${project.name}" location.`
    
    // Notify project creator
    if (project.creator && project.creator.id !== user.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: project.creator.id,
        title: notificationTitle,
        message: notificationMessage,
        type: "info",
        actionUrl: `/projects/${projectId}`,
        metadata: JSON.stringify({
          projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          action,
          location: { latitude, longitude },
          timestamp: timestamp || new Date().toISOString()
        })
      })
    }

    // Notify project manager
    if (project.projectManager && project.projectManager.id !== user.id && project.projectManager.id !== project.creator?.id) {
      await NotificationService.createNotification({
        companyId: user.companyId!,
        userId: project.projectManager.id,
        title: notificationTitle,
        message: notificationMessage,
        type: "info",
        actionUrl: `/projects/${projectId}`,
        metadata: JSON.stringify({
          projectId,
          workerId: user.id,
          workerName: `${user.firstName} ${user.lastName}`,
          action,
          location: { latitude, longitude },
          timestamp: timestamp || new Date().toISOString()
        })
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        locationRecord: {
          id: locationRecord.id,
          action: locationRecord.action,
          timestamp: locationRecord.createdAt,
          location: { latitude, longitude },
          accuracy,
          notes
        },
        verification: locationVerification ? {
          isWithinRadius: locationVerification.isWithinRadius,
          distance: locationVerification.distance,
          radius: locationVerification.radius,
          message: locationVerification.message
        } : null
      },
      message: `Location ${action} recorded successfully${locationVerification ? ` - ${locationVerification.message}` : ''}`
    })
  } catch (error) {
    console.error("Location tracking error:", error)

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

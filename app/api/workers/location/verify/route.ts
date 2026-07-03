import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { verifyLocation, isValidCoordinates, type Coordinates } from "@/lib/utils/location-utils"
import { z } from "zod"

const locationVerificationSchema = z.object({
  projectId: z.string().min(1, "Project ID is required"),
  latitude: z.number().min(-90).max(90, "Invalid latitude"),
  longitude: z.number().min(-180).max(180, "Invalid longitude"),
  accuracy: z.number().optional(),
  timestamp: z.string().datetime().optional()
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = locationVerificationSchema.parse(body)
    const { projectId, latitude, longitude, accuracy, timestamp } = validatedData

    // Validate coordinates
    if (!isValidCoordinates(latitude, longitude)) {
      return NextResponse.json(
        { success: false, error: "Invalid coordinates provided" },
        { status: 400 }
      )
    }

    // Try project lookup first (companyId is sufficient access boundary for workers)
    let project: { id: string; name: string; latitude: any; longitude: any; locationRadius: number | null; locationAddress: string | null; locationCity: string | null; locationState: string | null; locationZip: string | null } | null = await prisma.project.findFirst({
      where: { id: projectId, companyId: user.companyId! },
      select: {
        id: true, name: true, latitude: true, longitude: true,
        locationRadius: true, locationAddress: true, locationCity: true,
        locationState: true, locationZip: true
      }
    })

    // Fallback: projectId may be a machine_assignment ID (from mobile app)
    if (!project) {
      const assignment = await prisma.machineAssignment.findFirst({
        where: { id: projectId, companyId: user.companyId!, technicianId: user.id },
        include: { machineContract: { select: { id: true, machineName: true, clientName: true, latitude: true, longitude: true, location: true } } }
      })
      if (assignment?.machineContract?.latitude && assignment?.machineContract?.longitude) {
        const mc = assignment.machineContract
        project = {
          id: mc.id,
          name: mc.machineName ?? mc.clientName ?? "Service Location",
          latitude: mc.latitude,
          longitude: mc.longitude,
          locationRadius: 100,
          locationAddress: mc.location ?? null,
          locationCity: null, locationState: null, locationZip: null,
        }
      }
    }

    if (!project) {
      // No project or assignment found — allow check-in without location restriction
      return NextResponse.json({
        success: true,
        data: {
          verification: {
            isWithinRadius: true,
            distance: null,
            radius: null,
            message: "Location not configured — check-in allowed"
          },
          locationNotSet: true
        }
      })
    }

    // Check if project has coordinates
    if (!project.latitude || !project.longitude) {
      return NextResponse.json({
        success: false,
        error: "Project location coordinates not set. Please contact administrator to set project coordinates.",
        data: {
          projectId: project.id,
          projectName: project.name,
          address: [
            project.locationAddress,
            project.locationCity,
            project.locationState,
            project.locationZip
          ].filter(Boolean).join(", ")
        }
      }, { status: 400 })
    }

    // Verify location
    const workerLocation: Coordinates = { latitude, longitude }
    const projectLocation: Coordinates = { 
      latitude: Number(project.latitude), 
      longitude: Number(project.longitude) 
    }
    const radius = project.locationRadius || 100

    const verification = verifyLocation(workerLocation, projectLocation, radius)

    // Create activity log only when projectId is a real Project record
    const realProject = await prisma.project.findFirst({
      where: { id: projectId, companyId: user.companyId! },
      select: { id: true }
    })
    if (realProject) {
      await prisma.activityLog.create({
        data: {
          action: "worker_location_verification",
          description: `Associate location verification ${verification.isWithinRadius ? 'successful' : 'failed'}`,
          metadata: JSON.stringify({
            projectId,
            workerId: user.id,
            workerName: `${user.firstName} ${user.lastName}`,
            workerLocation: { latitude, longitude },
            projectLocation: {
              latitude: Number(project.latitude),
              longitude: Number(project.longitude)
            },
            distance: verification.distance,
            radius: verification.radius,
            accuracy,
            timestamp: timestamp || new Date().toISOString(),
            verificationResult: verification.isWithinRadius
          }),
          projectId,
          userId: user.id,
          companyId: user.companyId!
        }
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        verification: {
          isWithinRadius: verification.isWithinRadius,
          distance: verification.distance,
          radius: verification.radius,
          message: verification.message
        },
        project: {
          id: project.id,
          name: project.name,
          location: {
            latitude: Number(project.latitude),
            longitude: Number(project.longitude),
            address: [
              project.locationAddress,
              project.locationCity,
              project.locationState,
              project.locationZip
            ].filter(Boolean).join(", ")
          }
        },
        worker: {
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          location: { latitude, longitude }
        },
        accuracy,
        timestamp: timestamp || new Date().toISOString()
      }
    })
  } catch (error) {
    console.error("Location verification error:", error)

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

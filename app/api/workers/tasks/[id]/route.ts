import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { 
  validateLocationQueryParams, 
  getDistanceFromGoogleMaps,
  calculateHaversineDistance,
  type LocationCoordinates 
} from "@/lib/utils/location"

export async function GET(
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

    // Get and validate query parameters for worker's current location
    const { searchParams } = new URL(request.url)
    const locationValidation = validateLocationQueryParams(searchParams)

    if (!locationValidation.isValid) {
      return NextResponse.json(
        { success: false, error: locationValidation.error },
        { status: 400 }
      )
    }

    const { workerLat, workerLng } = locationValidation

    // Get task details with project and location information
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
                description: true,
                status: true,
                priority: true,
                locationAddress: true,
                locationCity: true,
                locationState: true,
                locationZip: true,
                latitude: true,
                longitude: true,
                clientName: true,
                clientEmail: true,
                clientPhone: true,
                startDate: true,
                endDate: true,
                estimatedDuration: true,
                projectManager: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    phone: true
                  }
                },
                creator: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true
                  }
                }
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

    const project = task.stage.project

    // Calculate distance and travel time if project has location
    let distance = null
    let travelTime = null
    let distanceError = null

    if (project.latitude && project.longitude) {
      try {
        const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY
        
        if (!googleMapsApiKey) {
          console.warn("Google Maps API key not configured, using fallback calculation")
          // Use Haversine formula as fallback for straight-line distance
          const haversineResult = calculateHaversineDistance(
            { latitude: workerLat!, longitude: workerLng! },
            { latitude: Number(project.latitude), longitude: Number(project.longitude) }
          )
          distance = {
            text: haversineResult.distanceText,
            value: haversineResult.distance
          }
          distanceError = "Using straight-line distance (Google Maps API not configured)"
        } else {
          // Use Google Maps Distance Matrix API for accurate road distance and travel time
          const result = await getDistanceFromGoogleMaps(
            { latitude: workerLat!, longitude: workerLng! },
            { latitude: Number(project.latitude), longitude: Number(project.longitude) },
            googleMapsApiKey
          )

          if (result.success) {
            distance = result.distance || null
            travelTime = result.travelTime || null
          } else {
            // Fallback to Haversine if Google Maps fails
            const haversineResult = calculateHaversineDistance(
              { latitude: workerLat!, longitude: workerLng! },
              { latitude: Number(project.latitude), longitude: Number(project.longitude) }
            )
            distance = {
              text: haversineResult.distanceText,
              value: haversineResult.distance
            }
            distanceError = `Google Maps failed: ${result.error}. Using straight-line distance.`
          }
        }
      } catch (error) {
        console.error("Distance calculation error:", error)
        // Fallback to Haversine calculation
        try {
          const haversineResult = calculateHaversineDistance(
            { latitude: workerLat!, longitude: workerLng! },
            { latitude: Number(project.latitude), longitude: Number(project.longitude) }
          )
          distance = {
            text: haversineResult.distanceText,
            value: haversineResult.distance
          }
          distanceError = `Calculation error: ${error instanceof Error ? error.message : 'Unknown error'}. Using straight-line distance.`
        } catch (fallbackError) {
          distanceError = `Distance calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        }
      }
    }

    // Format address
    const addressParts = [
      project.locationAddress,
      project.locationCity,
      project.locationState,
      project.locationZip
    ].filter(Boolean)
    
    const fullAddress = addressParts.join(', ')

    return NextResponse.json({
      success: true,
      data: {
        task: {
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate,
          completedDate: task.completedDate,
          createdAt: task.createdAt,
          updatedAt: task.updatedAt
        },
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
          priority: project.priority,
          address: fullAddress,
          latitude: project.latitude,
          longitude: project.longitude,
          clientName: project.clientName,
          clientEmail: project.clientEmail,
          clientPhone: project.clientPhone,
          startDate: project.startDate,
          endDate: project.endDate,
          estimatedDuration: project.estimatedDuration,
          projectManager: project.projectManager,
          creator: project.creator
        },
        stage: {
          id: task.stage.id,
          name: task.stage.name,
          title: task.stage.title,
          description: task.stage.description,
          status: task.stage.status,
          order: task.stage.order
        },
        location: {
          distance,
          travelTime,
          hasLocation: !!(project.latitude && project.longitude),
          distanceError
        }
      }
    })
  } catch (error) {
    console.error("Worker task details error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

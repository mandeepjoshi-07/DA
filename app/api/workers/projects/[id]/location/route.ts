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

    const projectId = id

    // Get project details — companyId is the access boundary for workers
    // (worker may be visiting for maintenance/service, not necessarily assigned to a task)
    let project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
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
        },
        tasks: {
          where: {
            assignedTo: user.id
          },
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            priority: true,
            dueDate: true,
            createdAt: true,
            updatedAt: true
          },
          orderBy: {
            createdAt: "desc"
          }
        },
        workflowStages: {
          where: {
            assignments: {
              some: {
                userId: user.id
              }
            }
          },
          include: {
            tasks: {
              where: {
                assigneeId: user.id
              },
              select: {
                id: true,
                title: true,
                description: true,
                status: true,
                priority: true,
                dueDate: true,
                completedDate: true,
                createdAt: true,
                updatedAt: true
              },
              orderBy: {
                createdAt: "desc"
              }
            },
            assignments: {
              where: {
                userId: user.id
              },
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    role: true
                  }
                }
              }
            }
          },
          orderBy: {
            order: "asc"
          }
        },
        projectFiles: {
          select: {
            id: true,
            fileName: true,
            originalName: true,
            fileType: true,
            fileSize: true,
            createdAt: true,
            uploadedBy: {
              select: {
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: {
            createdAt: "desc"
          }
        },
        _count: {
          select: {
            tasks: {
              where: {
                assignedTo: user.id
              }
            },
            workflowStages: {
              where: {
                tasks: {
                  some: {
                    assigneeId: user.id
                  }
                }
              }
            }
          }
        }
      }
    })

    // If not found as a project ID, check if it's a machine_assignment ID
    // (mobile app may pass assignment ID instead of project ID)
    if (!project) {
      const assignment = await prisma.machineAssignment.findFirst({
        where: { id: projectId, companyId: user.companyId!, technicianId: user.id },
        include: { machineContract: { select: { latitude: true, longitude: true, location: true, machineName: true, clientName: true } } },
      })
      if (assignment?.machineContract?.latitude && assignment?.machineContract?.longitude) {
        const mc = assignment.machineContract
        const lat = Number(mc.latitude)
        const lng = Number(mc.longitude)
        let distance = null, travelTime = null, distanceError = null
        try {
          const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY
          if (googleMapsApiKey) {
            const result = await getDistanceFromGoogleMaps(
              { latitude: workerLat!, longitude: workerLng! },
              { latitude: lat, longitude: lng },
              googleMapsApiKey
            )
            if (result.success) { distance = result.distance || null; travelTime = result.travelTime || null }
            else { const h = calculateHaversineDistance({ latitude: workerLat!, longitude: workerLng! }, { latitude: lat, longitude: lng }); distance = { text: h.distanceText, value: h.distance }; distanceError = `Google Maps failed. Using straight-line distance.` }
          } else {
            const h = calculateHaversineDistance({ latitude: workerLat!, longitude: workerLng! }, { latitude: lat, longitude: lng })
            distance = { text: h.distanceText, value: h.distance }
          }
        } catch { /* ignore */ }
        return NextResponse.json({
          success: true,
          data: {
            project: {
              id: assignment.id, name: mc.machineName ?? mc.clientName ?? "Service Location",
              latitude: lat, longitude: lng, locationAddress: mc.location ?? null,
              hasLocation: true, distance, travelTime, distanceError: distanceError ?? null,
            }
          }
        })
      }
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Check if project has location coordinates
    if (!project.latitude || !project.longitude) {
      return NextResponse.json({
        success: true,
        data: {
          project: {
            id: project.id,
            name: project.name,
            description: project.description,
            status: project.status,
            priority: project.priority,
            budget: project.budget,
            locationAddress: project.locationAddress,
            locationCity: project.locationCity,
            locationState: project.locationState,
            locationZip: project.locationZip,
            startDate: project.startDate,
            endDate: project.endDate,
            estimatedDuration: project.estimatedDuration,
            clientName: project.clientName,
            clientEmail: project.clientEmail,
            clientPhone: project.clientPhone,
            notes: project.notes,
            creator: project.creator,
            projectManager: project.projectManager,
            workflowStages: project.workflowStages,
            projectFiles: project.projectFiles,
            taskCount: project._count.tasks,
            stageCount: project._count.workflowStages,
            latitude: null,
            longitude: null,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
            distance: null,
            travelTime: null,
            hasLocation: false,
            distanceError: "Project location coordinates not set"
          }
        }
      })
    }

    // Calculate distance and travel time
    let distance = null
    let travelTime = null
    let distanceError = null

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

    return NextResponse.json({
      success: true,
      data: {
        project: {
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
          priority: project.priority,
          budget: project.budget,
          locationAddress: project.locationAddress,
          locationCity: project.locationCity,
          locationState: project.locationState,
          locationZip: project.locationZip,
          latitude: project.latitude,
          longitude: project.longitude,
          startDate: project.startDate,
          endDate: project.endDate,
          estimatedDuration: project.estimatedDuration,
          clientName: project.clientName,
          clientEmail: project.clientEmail,
          clientPhone: project.clientPhone,
          notes: project.notes,
          creator: project.creator,
          projectManager: project.projectManager,
          workflowStages: project.workflowStages,
          projectFiles: project.projectFiles,
          taskCount: project._count.tasks,
          stageCount: project._count.workflowStages,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          distance,
          travelTime,
          hasLocation: true,
          distanceError
        }
      }
    })
  } catch (error) {
    console.error("Worker project location details error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

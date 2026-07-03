import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const updateCoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90, "Invalid latitude"),
  longitude: z.number().min(-180).max(180, "Invalid longitude"),
  locationRadius: z.number().min(10).max(1000).optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Check if user has permission to update project coordinates
    if (user.role !== "admin" && user.role !== "manager") {
      return NextResponse.json(
        { success: false, error: "Insufficient permissions to update project coordinates" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = updateCoordinatesSchema.parse(body)
    const { latitude, longitude, locationRadius } = validatedData

    // Check if project exists and user has access
    const project = await prisma.project.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId!,
        OR: [
          { createdById: user.id },
          { projectManagerId: user.id }
        ]
      }
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Update project coordinates
    const updatedProject = await prisma.project.update({
      where: { id: params.id },
      data: {
        latitude,
        longitude,
        locationRadius: locationRadius || 100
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
        locationZip: true
      }
    })

    // Create activity log
    await prisma.activityLog.create({
      data: {
        action: "project_coordinates_updated",
        description: `Project coordinates updated by ${user.firstName} ${user.lastName}`,
        metadata: JSON.stringify({
          projectId: params.id,
          projectName: project.name,
          oldCoordinates: {
            latitude: project.latitude ? Number(project.latitude) : null,
            longitude: project.longitude ? Number(project.longitude) : null
          },
          newCoordinates: { latitude, longitude },
          locationRadius: locationRadius || 100,
          updatedBy: user.id,
          updatedByName: `${user.firstName} ${user.lastName}`
        }),
        projectId: params.id,
        userId: user.id,
        companyId: user.companyId!
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        project: {
          id: updatedProject.id,
          name: updatedProject.name,
          coordinates: {
            latitude: Number(updatedProject.latitude),
            longitude: Number(updatedProject.longitude),
            radius: updatedProject.locationRadius
          },
          address: [
            updatedProject.locationAddress,
            updatedProject.locationCity,
            updatedProject.locationState,
            updatedProject.locationZip
          ].filter(Boolean).join(", ")
        }
      },
      message: "Project coordinates updated successfully"
    })
  } catch (error) {
    console.error("Update project coordinates error:", error)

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

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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
        { success: false, error: "Worker access required" },
        { status: 403 }
      )
    }

    // Get project coordinates
    const project = await prisma.project.findFirst({
      where: {
        id: params.id,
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
        locationZip: true
      }
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        project: {
          id: project.id,
          name: project.name,
          coordinates: project.latitude && project.longitude ? {
            latitude: Number(project.latitude),
            longitude: Number(project.longitude),
            radius: project.locationRadius || 100
          } : null,
          address: [
            project.locationAddress,
            project.locationCity,
            project.locationState,
            project.locationZip
          ].filter(Boolean).join(", "),
          hasCoordinates: !!(project.latitude && project.longitude)
        }
      }
    })
  } catch (error) {
    console.error("Get project coordinates error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

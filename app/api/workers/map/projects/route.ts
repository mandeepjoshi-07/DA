import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status")

    // Build where clause
    const whereClause: any = {
      OR: [
        { assignedTo: user.id },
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
      ],
      companyId: user.companyId,
      locationAddress: {
        not: null
      }
    }

    if (status) {
      whereClause.status = status
    }

    // Get projects with location data
    const projects = await prisma.project.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        status: true,
        priority: true,
        locationAddress: true,
        locationCity: true,
        locationState: true,
        locationZip: true,
        latitude: true,
        longitude: true,
        locationRadius: true,
        startDate: true,
        endDate: true,
        clientName: true,
        clientPhone: true,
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
      },
      orderBy: {
        updatedAt: "desc"
      }
    })

    // Format projects for map display
    const mapProjects = projects.map(project => ({
      id: project.id,
      name: project.name,
      status: project.status,
      priority: project.priority,
      address: project.locationAddress,
      city: project.locationCity,
      state: project.locationState,
      zip: project.locationZip,
      fullAddress: [
        project.locationAddress,
        project.locationCity,
        project.locationState,
        project.locationZip
      ].filter(Boolean).join(", "),
      startDate: project.startDate,
      endDate: project.endDate,
      clientName: project.clientName,
      clientPhone: project.clientPhone,
      taskCount: project._count.tasks,
      stageCount: project._count.workflowStages,
      coordinates: project.latitude && project.longitude ? {
        latitude: Number(project.latitude),
        longitude: Number(project.longitude),
        radius: project.locationRadius || 100
      } : null,
      hasCoordinates: !!(project.latitude && project.longitude)
    }))

    return NextResponse.json({
      success: true,
      data: {
        projects: mapProjects
      }
    })
  } catch (error) {
    console.error("Worker map projects error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

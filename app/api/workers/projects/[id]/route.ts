import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await params;
     const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const projectId = id

    // First check if user has assigned tasks in this project
    const hasAssignedTasks = await prisma.workflowTask.findFirst({
      where: {
        assigneeId: {
          equals: user.id,
          not: null
        },
        companyId: user.companyId!,
        stage: {
          projectId: projectId
        }
      },
      select: {
        id: true
      }
    })

    if (!hasAssignedTasks) {
      return NextResponse.json(
        { success: false, error: "Project not found or no assigned tasks" },
        { status: 404 }
      )
    }

    // Get project details (user has assigned tasks, so access is granted)
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId!,
        // Double-check: ensure project has tasks assigned to this user
        workflowStages: {
          some: {
            tasks: {
              some: {
                assigneeId: user.id
              }
            }
          }
        }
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
        workflowStages: {
          where: {
            tasks: {
              some: {
                assigneeId: user.id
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
                startTime: true,
                endTime: true,
                totalDuration: true,
                notes: true,
                workCompleted: true,
                createdAt: true,
                updatedAt: true
              },
              orderBy: {
                createdAt: "desc"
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

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Project not found or access denied" },
        { status: 404 }
      )
    }

    // Debug: Log the project data to see if time fields are present
    console.log('Project data with tasks:', JSON.stringify(project, null, 2))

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
          creator: (project as any).creator,
          projectManager: (project as any).projectManager,
          workflowStages: (project as any).workflowStages,
          projectFiles: (project as any).projectFiles,
          stageCount: (project as any)._count.workflowStages,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt
        }
      }
    })
  } catch (error) {
    console.error("Worker project details error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

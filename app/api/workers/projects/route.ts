import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

// Status label mapping
const getStatusLabel = (status: string): string => {
  const statusLabelMap: Record<string, string> = {
    pending: "Pending",
    "in-progress": "In Progress",
    "in_progress": "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
    draft: "Draft",
    "on hold": "On Hold",
    "on_hold": "On Hold",
  }
  return statusLabelMap[status?.toLowerCase()] || status || "Unknown"
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Get projects where user is assigned to workflow tasks only
    const taskAssignedProjectIds = await prisma.$queryRaw<{projectId: string}[]>`
      SELECT DISTINCT p.id as projectId
      FROM projects p
      INNER JOIN workflow_stages ws ON p.id = ws.projectId
      INNER JOIN workflow_tasks wt ON ws.id = wt.stageId
      WHERE wt.assigneeId = ${user.id} 
        AND p.companyId = ${user.companyId}
        AND wt.assigneeId IS NOT NULL
    `

    // Use only task assigned project IDs
    const allAssignedProjectIds = taskAssignedProjectIds.map(p => p.projectId)

    // Debug: Check if user has any assigned tasks at all
    const userTasks = await prisma.workflowTask.findMany({
      where: {
        assigneeId: {
          equals: user.id,
          not: null
        },
        companyId: user.companyId!
      },
      select: {
        id: true,
        title: true,
        assigneeId: true,
        stage: {
          select: {
            projectId: true,
            project: {
              select: {
                name: true
              }
            }
          }
        }
      }
    })

 

    // If no projects are assigned (via tasks), return empty array
    if (allAssignedProjectIds.length === 0) {
      
      return NextResponse.json({
        success: true,
        data: {
          projects: []
        }
      })
    }

    // Get projects where worker has assigned tasks
    const projects = await prisma.project.findMany({
      where: {
        id: {
          in: allAssignedProjectIds
        },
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
        tasks: {
          where: {
            assignedTo: user.id
          },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true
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
                status: true,
                priority: true,
                dueDate: true
              }
            }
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
      },
      orderBy: {
        updatedAt: "desc"
      }
    })

    // Get session time data and active session status for each project
    const projectsWithSessionTime = await Promise.all(
      projects.map(async (project) => {
        // Get total session time for this project by this worker
        const sessionStats = await prisma.workSession.aggregate({
          where: {
            projectId: project.id,
            workerId: user.id,
            status: "completed"
          },
          _sum: {
            duration: true
          },
          _count: {
            id: true
          }
        })

        // Check if worker has an active work session for this project
        const activeSession = await (prisma as any).workSession.findFirst({
          where: {
            projectId: project.id,
            workerId: user.id,
            status: "active",
            checkOutTime: null
          }
        })

        const isChecked = !!activeSession

        return {
          ...project,
          sessionTime: {
            totalMinutes: sessionStats._sum.duration || 0,
            totalSessions: sessionStats._count.id || 0,
            averageMinutes: sessionStats._count.id > 0 
              ? Math.round((sessionStats._sum.duration || 0) / sessionStats._count.id) 
              : 0
          },
          isChecked
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: {
        projects: projectsWithSessionTime.map((project: any) => ({
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
          statusLabel: getStatusLabel(project.status),
          priority: project.priority,
          locationAddress: project.locationAddress,
          locationCity: project.locationCity,
          locationState: project.locationState,
          locationZip: project.locationZip,
          startDate: project.startDate,
          endDate: project.endDate,
          clientName: project.clientName,
          clientEmail: project.clientEmail,
          clientPhone: project.clientPhone,
          creator: project.creator,
          projectManager: project.projectManager,
          // tasks: project.tasks,
          workflowStages: project.workflowStages,
          taskCount: project._count?.tasks || 0,
          stageCount: project._count?.workflowStages || 0,
          hasCoordinates: !!(project.latitude && project.longitude),
          coordinates: project.latitude && project.longitude ? {
            latitude: project.latitude,
            longitude: project.longitude,
            radius: project.radius || 100 // Default radius if not set
          } : null,
          sessionTime: project.sessionTime,
          isChecked: project.isChecked,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt
        }))
      }
    })
  } catch (error) {
    console.error("Worker projects error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

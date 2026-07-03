import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Check if user has companyId
    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with a company" },
        { status: 400 }
      )
    }

   
    
    // Get projects where worker has assigned tasks (same logic as /api/workers/projects)
    const taskAssignedProjectIds = await prisma.$queryRaw<{projectId: string}[]>`
      SELECT DISTINCT p.id as projectId
      FROM projects p
      INNER JOIN workflow_stages ws ON p.id = ws.projectId
      INNER JOIN workflow_tasks wt ON ws.id = wt.stageId
      WHERE wt.assigneeId = ${user.id}
        AND p.companyId = ${user.companyId}
        AND wt.assigneeId IS NOT NULL
    `

    const allAssignedProjectIds = taskAssignedProjectIds.map(p => p.projectId)


    const [
      totalProjects,
      activeProjects,
      completedTasks,
      pendingTasks,
      overdueTasks,
      recentActivities,
      upcomingDeadlines,
      upcomingWorkflowDeadlines
    ] = await Promise.all([
      // Total assigned projects - only projects with assigned tasks
      prisma.project.count({
        where: {
          id: {
            in: allAssignedProjectIds
          },
          companyId: user.companyId,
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
      }),

      // Active projects - only projects with assigned tasks
      prisma.project.count({
        where: {
          id: {
            in: allAssignedProjectIds
          },
          companyId: user.companyId,
          status: {
            in: ["Pending", "In Progress", 'in_progress']
          },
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
      }),

      // Completed tasks
      prisma.task.count({
        where: {
          assignedTo: user.id,
          status: "Completed",
          project: {
            companyId: user.companyId
          }
        }
      }),

      // Pending tasks
      prisma.task.count({
        where: {
          assignedTo: user.id,
          status: {
            in: ["Todo", "In Progress"]
          },
          project: {
            companyId: user.companyId
          }
        }
      }),

      // Overdue tasks
      prisma.task.count({
        where: {
          assignedTo: user.id,
          status: {
            in: ["Todo", "In Progress"]
          },
          dueDate: {
            lt: new Date()
          },
          project: {
            companyId: user.companyId
          }
        }
      }),

      // Recent activities
      prisma.activityLog.findMany({
        where: {
          userId: user.id,
          companyId: user.companyId,
          action: {
            in: ["worker_arrived", "worker_left", "worker_check_in", "worker_check_out", "task_status_update", "workflow_task_status_update"]
          }
        },
        include: {
          project: {
            select: {
              id: true,
              name: true
            }
          }
        },
        orderBy: {
          createdAt: "desc"
        },
        take: 10
      }),

      // Upcoming deadlines (regular tasks)
      prisma.task.findMany({
        where: {
          assignedTo: user.id,
          status: {
            in: ["Todo", "In Progress"]
          },
          dueDate: {
            gte: new Date(),
            lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Next 7 days
          },
          project: {
            companyId: user.companyId
          }
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              locationAddress: true
            }
          }
        },
        orderBy: {
          dueDate: "asc"
        },
        take: 5
      }),

      // Upcoming workflow task deadlines
      prisma.workflowTask.findMany({
        where: {
          assigneeId: user.id,
          status: {
            in: ["pending", "in_progress"]
          },
          dueDate: {
            gte: new Date(),
            lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Next 7 days
          },
          stage: {
            project: {
              companyId: user.companyId
            }
          }
        },
        include: {
          stage: {
            select: {
              project: {
                select: {
                  id: true,
                  name: true,
                  locationAddress: true
                }
              }
            }
          }
        },
        orderBy: {
          dueDate: "asc"
        },
        take: 5
      })
    ])

    console.log(`📋 Regular task counts:`, {
      completedTasks,
      pendingTasks,
      overdueTasks
    })

    console.log(`📊 Project counts:`, {
      totalProjects,
      activeProjects
    })

    // Get session statistics
    const [totalSessions, sessionStats] = await Promise.all([
      // Total work sessions
      prisma.workSession.count({
        where: {
          workerId: user.id,
          companyId: user.companyId
        }
      }),

      // Session duration statistics
      prisma.workSession.aggregate({
        where: {
          workerId: user.id,
          companyId: user.companyId,
          checkOutTime: {
            not: null
          }
        },
        _sum: {
          duration: true
        },
        _avg: {
          duration: true
        },
        _count: {
          id: true
        }
      })
    ])

    // Calculate work days (unique days with sessions)
    const workDays = await prisma.workSession.groupBy({
      by: ['checkInTime'],
      where: {
        workerId: user.id,
        companyId: user.companyId
      },
      _count: {
        id: true
      }
    }).then(groups => {
      // Count unique days
      const uniqueDays = new Set()
      groups.forEach(group => {
        const day = new Date(group.checkInTime).toDateString()
        uniqueDays.add(day)
      })
      return uniqueDays.size
    })

    // Get workflow task counts
    console.log(`🔍 Fetching workflow task counts for worker: ${user.id}`)
    
    const [completedWorkflowTasks, pendingWorkflowTasks, overdueWorkflowTasks] = await Promise.all([
      prisma.workflowTask.count({
        where: {
          assigneeId: user.id,
          status: "completed",
          stage: {
            project: {
              companyId: user.companyId
            }
          }
        }
      }),

      prisma.workflowTask.count({
        where: {
          assigneeId: user.id,
          status: {
            in: ["pending", "in_progress"]
          },
          stage: {
            project: {
              companyId: user.companyId
            }
          }
        }
      }),

      prisma.workflowTask.count({
        where: {
          assigneeId: user.id,
          status: {
            in: ["pending", "in_progress"]
          },
          dueDate: {
            lt: new Date()
          },
          stage: {
            project: {
              companyId: user.companyId
            }
          }
        }
      })
    ])

    console.log(`📋 Workflow task counts:`, {
      completedWorkflowTasks,
      pendingWorkflowTasks,
      overdueWorkflowTasks
    })

    // Format recent activities
    const formattedActivities = recentActivities.map(activity => {
      const metadata = activity.metadata as any
      return {
        id: activity.id,
        action: activity.action,
        description: activity.description,
        project: activity.project ? {
          id: activity.project.id,
          name: activity.project.name
        } : null,
        location: metadata?.latitude && metadata?.longitude ? {
          latitude: metadata.latitude,
          longitude: metadata.longitude
        } : null,
        timestamp: metadata?.timestamp || activity.createdAt,
        createdAt: activity.createdAt
      }
    })

    // Format upcoming deadlines
    const formattedDeadlines = [
      ...upcomingDeadlines.map(task => ({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        type: 'regular',
        project: task.project ? {
          id: task.project.id,
          name: task.project.name,
          locationAddress: task.project.locationAddress
        } : null
      })),
      ...upcomingWorkflowDeadlines.map(task => ({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        type: 'workflow',
        project: task.stage?.project ? {
          id: task.stage.project.id,
          name: task.stage.project.name,
          locationAddress: task.stage.project.locationAddress
        } : null
      }))
    ].sort((a, b) => {
      const dateA = a.dueDate ? new Date(a.dueDate).getTime() : 0
      const dateB = b.dueDate ? new Date(b.dueDate).getTime() : 0
      return dateA - dateB
    }).slice(0, 5)

    // Debug logging
    console.log(`📊 Dashboard stats calculated:`, {
      totalProjects,
      activeProjects,
      completedTasks: completedTasks + completedWorkflowTasks,
      pendingTasks: pendingTasks + pendingWorkflowTasks,
      overdueTasks: overdueTasks + overdueWorkflowTasks,
      totalSessions,
      totalDuration: sessionStats._sum.duration || 0,
      averageDuration: sessionStats._avg.duration || 0,
      workDays
    })

    return NextResponse.json({
      success: true,
      data: {
        stats: {
          totalProjects,
          activeProjects,
          completedTasks: completedTasks + completedWorkflowTasks,
          pendingTasks: pendingTasks + pendingWorkflowTasks,
          overdueTasks: overdueTasks + overdueWorkflowTasks,
          totalSessions,
          totalDuration: sessionStats._sum.duration || 0,
          averageDuration: sessionStats._avg.duration || 0,
          workDays
        },
        recentActivities: formattedActivities,
        upcomingDeadlines: formattedDeadlines
      }
    })
  } catch (error) {
    console.error("Associate dashboard error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: 'User not associated with a company' },
        { status: 400 }
      )
    }

    // Get projects with active work sessions
    const projects = await prisma.project.findMany({
      where: {
        companyId: user.companyId,
      },
      select: {
        id: true,
        name: true,
        locationAddress: true,
        locationCity: true,
        locationState: true,
        locationZip: true,
        latitude: true,
        longitude: true,
        locationRadius: true,
        status: true,
        workSessions: {
          // where: {
          //   status: 'active',
          //   checkOutTime: null
          // },
          include: {
            worker: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true
              }
            },
            locationLogs: {
              orderBy: {
                timestamp: 'desc'
              },
              take: 1,
              select: {
                latitude: true,
                longitude: true,
                timestamp: true
              }
            }
          }
        }
      }
    })

    // Format the response - get workers assigned to each project
    const formattedProjects = await Promise.all(projects.map(async (project) => {
      const fullAddress = [
        project.locationAddress,
        project.locationCity,
        project.locationState,
        project.locationZip
      ].filter(Boolean).join(', ') || 'Location not specified'

      // Get workers assigned to this project through different sources
      const workerIdsSet = new Set<string>()
      const allWorkersMap = new Map<string, {
        id: string
        firstName: string
        lastName: string
        email: string
        role: string
      }>()

      // 1. Get workers from Task assignments (only workers)
      const taskWorkers = await prisma.task.findMany({
        where: {
          projectId: project.id,
          assignedTo: { not: null },
          assignedUser: {
            role: 'worker'
          }
        },
        select: {
          assignedTo: true,
          assignedUser: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          }
        }
      })

      // 2. Get workers from WorkflowTask assignments (only workers)
      const workflowTaskWorkers = await prisma.workflowTask.findMany({
        where: {
          assigneeId: { not: null },
          stage: {
            projectId: project.id
          },
          assignedUser: {
            role: 'worker'
          }
        },
        select: {
          assigneeId: true,
          assignedUser: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          }
        }
      })

      // 3. Get workers from WorkflowStageAssignment (only workers)
      const stageAssignmentWorkers = await prisma.workflowStageAssignment.findMany({
        where: {
          stage: {
            projectId: project.id
          },
          user: {
            role: 'worker'
          }
        },
        select: {
          userId: true,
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
      })

      // Collect all worker IDs
      taskWorkers.forEach(task => {
        if (task.assignedTo && task.assignedUser) {
          workerIdsSet.add(task.assignedTo)
          allWorkersMap.set(task.assignedTo, task.assignedUser)
        }
      })

      workflowTaskWorkers.forEach(wt => {
        if (wt.assigneeId && wt.assignedUser) {
          workerIdsSet.add(wt.assigneeId)
          if (!allWorkersMap.has(wt.assigneeId)) {
            allWorkersMap.set(wt.assigneeId, wt.assignedUser)
          }
        }
      })

      stageAssignmentWorkers.forEach(sa => {
        if (sa.user) {
          workerIdsSet.add(sa.userId)
          if (!allWorkersMap.has(sa.userId)) {
            allWorkersMap.set(sa.userId, sa.user)
          }
        }
      })

      // Get work sessions for workers in this project (both active and completed)
      const workerIds = Array.from(workerIdsSet)
      
      // Get all work sessions (active and completed) for workers in this project
      const allWorkSessions = project.workSessions
        .filter(session => 
          workerIds.includes(session.workerId) &&
          session.worker.role === 'worker'
        )
        .map(session => ({
          workerId: session.workerId,
          workerName: `${session.worker.firstName} ${session.worker.lastName}`,
          workerEmail: session.worker.email,
          status: session.status,
          checkInTime: session.checkInTime instanceof Date ? session.checkInTime.toISOString() : session.checkInTime,
          checkOutTime: session.checkOutTime instanceof Date ? session.checkOutTime.toISOString() : (session.checkOutTime || null),
          workType: session.workType,
          lastLocation: session.locationLogs[0] ? {
            latitude: Number(session.locationLogs[0].latitude),
            longitude: Number(session.locationLogs[0].longitude),
            timestamp: session.locationLogs[0].timestamp instanceof Date ? session.locationLogs[0].timestamp.toISOString() : session.locationLogs[0].timestamp
          } : null
        }))
        .sort((a, b) => {
          // Sort by checkInTime descending to get most recent first
          const timeA = new Date(a.checkInTime).getTime()
          const timeB = new Date(b.checkInTime).getTime()
          return timeB - timeA
        })

      // Create worker list with all assigned workers
      // For each worker, get their most recent session (active or completed)
      const allWorkers = Array.from(allWorkersMap.values()).map(worker => {
        // Find the most recent session for this worker (active first, then most recent completed)
        const activeSession = allWorkSessions.find(s => s.workerId === worker.id && !s.checkOutTime)
        const mostRecentSession = activeSession || allWorkSessions.find(s => s.workerId === worker.id)
        
        // Format dates properly
        const formatDate = (date: any): string | null => {
          if (!date) return null
          if (date instanceof Date) return date.toISOString()
          if (typeof date === 'string') return date
          return null
        }
        
        return {
          workerId: worker.id,
          workerName: `${worker.firstName} ${worker.lastName}`,
          workerEmail: worker.email,
          status: mostRecentSession && !mostRecentSession.checkOutTime ? mostRecentSession.status : 'offline',
          checkInTime: mostRecentSession ? formatDate(mostRecentSession.checkInTime) : null,
          checkOutTime: mostRecentSession ? formatDate(mostRecentSession.checkOutTime) : null,
          workType: mostRecentSession ? mostRecentSession.workType : null,
          lastLocation: mostRecentSession ? mostRecentSession.lastLocation : null
        }
      })

      // Count distinct workers
      const distinctWorkerCount = workerIdsSet.size

      return {
        id: project.id,
        name: project.name,
        address: fullAddress,
        coordinates: project.latitude && project.longitude ? {
          lat: Number(project.latitude),
          lng: Number(project.longitude)
        } : null,
        activeWorkerCount: distinctWorkerCount,
        activeWorkSessions: allWorkers,
        geofence: {
          radius: project.locationRadius || 100
        },
        status: project.status
      }
    }))

    return NextResponse.json({
      success: true,
      data: formattedProjects
    })
  } catch (error) {
    console.error('Error fetching projects with workers:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch projects with workers' },
      { status: 500 }
    )
  }
}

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
    
    // Get all workers in the same company
    const workers = await prisma.user.findMany({
      where: {
        companyId: user.companyId,
        role: 'worker',
        isActive: true
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        lastLogin: true,
        createdAt: true
      }
    })

    // Get worker assignments with project details from both Task and WorkflowTask
    const workerIds = workers.map(w => w.id)
    
    // Get tasks from Task model (direct project relation)
    const taskAssignments = await prisma.task.findMany({
      where: {
        assignedTo: { in: workerIds }
      },
      select: {
        assignedTo: true,
        project: {
          select: {
            id: true,
            name: true,
            locationAddress: true,
            locationCity: true,
            locationState: true,
            locationZip: true
          }
        }
      }
    })

    // Get tasks from WorkflowTask model (through stage)
    const workflowTaskAssignments = await prisma.workflowTask.findMany({
      where: {
        assigneeId: { in: workerIds }
      },
      select: {
        assigneeId: true,
        stage: {
          select: {
            project: {
              select: {
                id: true,
                name: true,
                locationAddress: true,
                locationCity: true,
                locationState: true,
                locationZip: true
              }
            }
          }
        }
      }
    })

    // Combine all assignments and create a map of worker to projects
    const workerProjectMap = new Map<string, {
      id: string
      name: string
      locationAddress: string | null
      locationCity: string | null
      locationState: string | null
      locationZip: string | null
    }>()

    // Add Task assignments
    taskAssignments.forEach(task => {
      if (task.assignedTo && task.project) {
        workerProjectMap.set(task.assignedTo, task.project)
      }
    })

    // Add WorkflowTask assignments
    workflowTaskAssignments.forEach(workflowTask => {
      if (workflowTask.assigneeId && workflowTask.stage?.project) {
        // Only set if not already set (Task assignments take priority)
        if (!workerProjectMap.has(workflowTask.assigneeId)) {
          workerProjectMap.set(workflowTask.assigneeId, workflowTask.stage.project)
        }
      }
    })

    // Get active user work sessions to determine online/offline status
    const activeWorkSessions = await (prisma as any).userWorkSession.findMany({
      where: {
        companyId: user.companyId,
        status: 'active',
        userId: { in: workerIds }
      },
      select: {
        userId: true,
        clockInTime: true,
        location: true
      }
    })

    // Create a map of active sessions by userId
    interface ActiveSession {
      userId: string
      clockInTime: Date
      location: string | null
    }
    
    const activeSessionsMap = new Map<string, ActiveSession>(
      activeWorkSessions.map((session: any) => [session.userId, session as ActiveSession])
    )

    // Combine data
    const workersWithData = workers.map(worker => {
      const assignedProject = workerProjectMap.get(worker.id)
      const activeSession = activeSessionsMap.get(worker.id)
      
      // Determine status based on active userWorkSession
      // If worker has an active session, they are online, otherwise offline
      let status: 'on_site' | 'en_route' | 'offline' | 'on_break' = 'offline'
      if (activeSession) {
        // Worker is online (clocked in)
        status = assignedProject ? 'on_site' : 'en_route'
      }

      const fullName = `${worker.firstName} ${worker.lastName}`
      const projectLocation = assignedProject ? 
        `${assignedProject.locationAddress || ''} ${assignedProject.locationCity || ''} ${assignedProject.locationState || ''} ${assignedProject.locationZip || ''}`.trim() || 'Project Site' :
        'No active project'

      // Parse location from active session if available
      let coordinates: { lat: number; lng: number } | null = null
      if (activeSession?.location) {
        try {
          const locationData = JSON.parse(activeSession.location)
          if (locationData.latitude && locationData.longitude) {
            coordinates = {
              lat: locationData.latitude,
              lng: locationData.longitude
            }
          }
        } catch (e) {
          // Invalid JSON, ignore
        }
      }

      return {
        id: worker.id,
        name: fullName,
        email: worker.email,
        phone: worker.phone,
        avatar: null, // No avatar field in current schema
        status: status,
        currentProject: assignedProject?.name || null,
        location: projectLocation,
        lastUpdate: activeSession?.clockInTime ? new Date(activeSession.clockInTime).toISOString() : null,
        coordinates: coordinates,
        checkInTime: activeSession?.clockInTime ? new Date(activeSession.clockInTime).toISOString() : null,
        lastLoginAt: worker.lastLogin
      }
    })

    return NextResponse.json({
      success: true,
      data: workersWithData
    })
  } catch (error) {
    console.error('Error fetching worker tracking data:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch worker tracking data' },
      { status: 500 }
    )
  }
}

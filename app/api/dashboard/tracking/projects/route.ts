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
    
    // Get projects with active workers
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
        status: true,
        tasks: {
          where: {
            assignedTo: { not: null }
          },
          select: {
            assignedTo: true,
            status: true
          }
        }
      }
    })

    // Get worker activity for each project
    const projectData = await Promise.all(projects.map(async (project) => {
      const assignedWorkerIds = project.tasks.map(task => task.assignedTo).filter((id): id is string => id !== null)
      
      // Get recent worker activities
      const workerActivities = await prisma.activityLog.findMany({
        where: {
          userId: { in: assignedWorkerIds },
          action: { in: ['worker_checkin', 'worker_checkout', 'location_update'] }
        },
        orderBy: {
          createdAt: 'desc'
        },
        distinct: ['userId']
      })

      const activeWorkers = workerActivities.filter(activity => 
        activity.action === 'worker_checkin' || activity.action === 'location_update'
      )

      const fullAddress = [
        project.locationAddress,
        project.locationCity,
        project.locationState,
        project.locationZip
      ].filter(Boolean).join(', ') || 'Location not specified'

      return {
        id: project.id,
        name: project.name,
        address: fullAddress,
        coordinates: {
          lat: Number(project.latitude),
          lng: Number(project.longitude)
        },
        activeWorkers: activeWorkers.length,
        workers: activeWorkers.map(w => ({
          workerId: w.userId,
          status: w.action === 'worker_checkin' ? 'on_site' : 'en_route',
          coordinates: null, // No coordinates in current schema
          lastUpdate: w.createdAt.toISOString()
        })),
        geofence: {
          radius: 100 // Default 100m radius
        }
      }
    }))

    return NextResponse.json({
      success: true,
      data: projectData
    })
  } catch (error) {
    console.error('Error fetching project tracking data:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch project tracking data' },
      { status: 500 }
    )
  }
}

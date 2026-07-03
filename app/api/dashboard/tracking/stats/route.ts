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
    
    // Get worker counts
    const totalWorkers = await prisma.user.count({
      where: {
        companyId: user.companyId,
        role: 'worker',
        isActive: true
      }
    })

    // Get worker activity counts based on recent activity logs
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const workerActivities = await prisma.activityLog.findMany({
      where: {
        userId: {
          in: await prisma.user.findMany({
            where: {
              companyId: user.companyId,
              role: 'worker',
              isActive: true
            },
            select: { id: true }
          }).then(users => users.map(u => u.id))
        },
        action: { in: ['worker_checkin', 'worker_checkout', 'location_update'] },
        createdAt: { gte: today }
      },
      orderBy: {
        createdAt: 'desc'
      },
      distinct: ['userId']
    })

    const onSiteWorkers = workerActivities.filter(activity => 
      activity.action === 'worker_checkin'
    ).length

    const enRouteWorkers = workerActivities.filter(activity => 
      activity.action === 'location_update'
    ).length

    // Get active projects with workers
    const activeProjects = await prisma.project.count({
      where: {
        companyId: user.companyId,
        status: { in: ['active', 'in_progress', 'Pending'] },
        tasks: {
          some: {
            assignedTo: { not: null }
          }
        }
      }
    })

    // Get violations (workers who checked out but should be on site)
    const violations = await prisma.activityLog.count({
      where: {
        userId: {
          in: await prisma.user.findMany({
            where: {
              companyId: user.companyId,
              role: 'worker',
              isActive: true
            },
            select: { id: true }
          }).then(users => users.map(u => u.id))
        },
        action: 'worker_checkout',
        createdAt: { gte: today }
      }
    })

    // Calculate average response time (mock data for now)
    const avgResponseTime = 12 // minutes

    return NextResponse.json({
      success: true,
      data: {
        totalWorkers,
        onSiteWorkers,
        enRouteWorkers,
        activeProjects,
        violations,
        avgResponseTime
      }
    })
  } catch (error) {
    console.error('Error fetching tracking stats:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch tracking stats' },
      { status: 500 }
    )
  }
}

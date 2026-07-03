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

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')
    const workerId = searchParams.get('workerId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')

    // Build where clause for activity logs
    const whereClause: any = {
      companyId: user.companyId,
      action: {
        in: ['worker_arrived', 'worker_left', 'worker_check_in', 'worker_check_out', 
             'task_status_update', 'workflow_task_status_update', 'task_updated']
      }
    }

    // Add project filter
    if (projectId) {
      whereClause.projectId = projectId
    }

    // Add worker filter
    if (workerId) {
      whereClause.userId = workerId
    }

    // Add date range filter
    if (from || to) {
      whereClause.createdAt = {}
      if (from) {
        whereClause.createdAt.gte = new Date(from)
      }
      if (to) {
        whereClause.createdAt.lte = new Date(to)
      }
    }

    // Get activity logs — do NOT include project relation directly because orphaned
    // projectIds (deleted projects) cause Prisma to throw "Field project is required
    // to return data, got null instead". Resolve project names via a separate query.
    const activityLogs = await prisma.activityLog.findMany({
      where: whereClause,
      select: {
        id: true,
        action: true,
        description: true,
        metadata: true,
        createdAt: true,
        projectId: true,
        userId: true,
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })

    // Bulk-fetch project names for all referenced projectIds
    const projectIds = [...new Set(activityLogs.map(l => l.projectId).filter(Boolean))]
    const projects = projectIds.length
      ? await prisma.project.findMany({
          where: { id: { in: projectIds } },
          select: { id: true, name: true },
        })
      : []
    const projectNameById = new Map(projects.map(p => [p.id, p.name]))

    // Format the response
    const formattedLogs = activityLogs.map(log => {
      let metadata = {}
      try {
        metadata = typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata
      } catch (e) {
        metadata = {}
      }

      return {
        id: log.id,
        action: log.action,
        description: log.description,
        timestamp: log.createdAt,
        userId: log.userId,
        userName: log.user ? `${log.user.firstName} ${log.user.lastName}` : 'Unknown User',
        userEmail: log.user?.email || '',
        projectId: log.projectId,
        projectName: projectNameById.get(log.projectId) ?? 'Unknown Project',
        metadata: metadata,
      }
    })

    return NextResponse.json({
      success: true,
      data: formattedLogs
    })
  } catch (error) {
    console.error('Error fetching activity logs:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch activity logs' },
      { status: 500 }
    )
  }
}


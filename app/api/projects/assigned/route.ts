import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/auth'

// GET /api/projects/assigned - Get projects assigned to the current user
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''
    const priority = searchParams.get('priority') || ''

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId
    }

    // If user is admin, show all projects
    // If user is not admin, show only assigned projects
    if (user.role !== 'admin') {
      // First, let's get all project IDs where the user is assigned via workflow_stage_assignments
      const assignedProjectIds = await prisma.$queryRaw<{ projectId: string }[]>`
        SELECT DISTINCT p.id as projectId
        FROM projects p
        INNER JOIN workflow_stages ws ON p.id = ws.projectId
        INNER JOIN workflow_stage_assignments wsa ON ws.id = wsa.stageId
        WHERE wsa.userId = ${user.id} AND p.companyId = ${user.companyId}
      `

      // Also get projects where user is assigned to tasks
      const taskAssignedProjectIds = await prisma.$queryRaw<{ projectId: string }[]>`
        SELECT DISTINCT p.id as projectId
        FROM projects p
        INNER JOIN workflow_stages ws ON p.id = ws.projectId
        INNER JOIN tasks t ON ws.id = t.projectId
        WHERE t.assignedTo = ${user.id} AND p.companyId = ${user.companyId}
      `

      // Get projects where user is creator or project manager
      const creatorProjectIds = await prisma.project.findMany({
        where: {
          companyId: user.companyId,
          OR: [
            { createdById: user.id },
            { projectManagerId: user.id }
          ]
        } as any,
        select: { id: true }
      })

      // Combine all project IDs
      const allAssignedProjectIds = [
        ...assignedProjectIds.map(p => p.projectId),
        ...taskAssignedProjectIds.map(p => p.projectId),
        ...creatorProjectIds.map(p => p.id)
      ].filter((id, index, arr) => arr.indexOf(id) === index) // Remove duplicates

      console.log('Debug - User ID:', user.id)
      console.log('Debug - Assigned project IDs from stages:', assignedProjectIds.map(p => p.projectId))
      console.log('Debug - Assigned project IDs from tasks:', taskAssignedProjectIds.map(p => p.projectId))
      console.log('Debug - Creator/Manager project IDs:', creatorProjectIds.map(p => p.id))
      console.log('Debug - All assigned project IDs:', allAssignedProjectIds)

      where.id = {
        in: allAssignedProjectIds
      }
    }

    // Add search filters
    if (search) {
      where.AND = [
        {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { clientName: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } }
          ]
        }
      ]
    }

    if (status) {
      where.status = status
    }

    if (priority) {
      where.priority = priority
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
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
              email: true,
              role: true
            }
          },
          workflowStages: {
            include: {
              assignments: {
                include: {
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
              },
              tasks: {
                include: {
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
              }
            },
            orderBy: { order: 'asc' }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.project.count({ where })
    ])

    return NextResponse.json({
      success: true,
      data: {
        projects,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    })
  } catch (error: any) {
    console.error('Error fetching assigned projects:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch projects' },
      { status: 500 }
    )
  }
}

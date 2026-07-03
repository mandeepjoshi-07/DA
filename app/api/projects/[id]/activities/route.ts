import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedWorker } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId } = await params

    // Check if user has access to this project
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId as any
      },
      include: {
        workflowStages: {
          include: {
            assignments: {
              where: {
                userId: user.id
              }
            }
          }
        }
      }
    })

    if (!project) {
      return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 })
    }


    // Get project activities
    const activities = await prisma.activityLog.findMany({
      where: {
        projectId: projectId,
        companyId: user.companyId as any
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 50
    })

    return NextResponse.json({
      success: true,
      data: activities
    })
  } catch (error) {
    console.error('Error fetching project activities:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch activities' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getAuthenticatedUser } from '@/lib/auth'
import { NotificationService } from '@/lib/services/notification.service'

// GET /api/projects/stages/[stageId]/assignments - Get stage assignments
export async function GET(
  request: NextRequest,
  { params }: { params: { stageId: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { stageId } = await params

    const assignments = await prisma.workflowStageAssignment.findMany({
      where: { stageId },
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
    })

    return NextResponse.json({
      success: true,
      data: assignments
    })
  } catch (error: any) {
    console.error('Error fetching stage assignments:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch assignments' },
      { status: 500 }
    )
  }
}

// POST /api/projects/stages/[stageId]/assignments - Create stage assignment
export async function POST(
  request: NextRequest,
  { params }: { params: { stageId: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { stageId } = await params
    const body = await request.json()
    const { userId, role = 'member', notes } = body

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'User ID is required' },
        { status: 400 }
      )
    }

    // Check if stage exists and user has access
    const stage = await prisma.workflowStage.findFirst({
      where: { 
        id: stageId,
        companyId: user.companyId as any
      }
    })

    if (!stage) {
      return NextResponse.json(
        { success: false, error: 'Stage not found' },
        { status: 404 }
      )
    }

    // Check if user exists and is in the same company
    const targetUser = await prisma.user.findFirst({
      where: { 
        id: userId,
        companyId: user.companyId
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        fcmToken: true
      }
    })

    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      )
    }

    // Check if there's already an assignment for this stage
    const existingAssignment = await prisma.workflowStageAssignment.findFirst({
      where: {
        stageId,
        companyId: user.companyId as any
      },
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
    })

    let assignment
    let isNewAssignment = false
    let previousAssignee = null

    if (existingAssignment) {
      // Update existing assignment with new user
      previousAssignee = existingAssignment.user
      
      assignment = await prisma.workflowStageAssignment.update({
        where: { id: existingAssignment.id },
        data: {
          userId,
          role,
          notes,
          updatedAt: new Date()
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          },
          stage: {
            select: {
              id: true,
              name: true,
              project: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      })
    } else {
      // Create new assignment
      isNewAssignment = true
      
      assignment = await prisma.workflowStageAssignment.create({
        data: {
          stageId,
          userId,
          role,
          notes,
          companyId: user.companyId as any
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          },
          stage: {
            select: {
              id: true,
              name: true,
              project: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      })
    }

    // Send notification to the assigned worker
    if (targetUser.role === 'worker' || targetUser.role === 'technician') {
      try {
        const notificationTitle = isNewAssignment ? "New Stage Assignment" : "Stage Assignment Updated"
        const notificationMessage = isNewAssignment 
          ? `You have been assigned to stage "${assignment.stage.name}" in project "${assignment.stage.project.name}"`
          : `Your assignment to stage "${assignment.stage.name}" in project "${assignment.stage.project.name}" has been updated`

        // Create detailed notification in database
        await NotificationService.createNotification({
          companyId: user.companyId!,
          userId: targetUser.id,
          title: notificationTitle,
          message: notificationMessage,
          type: "info",
          actionUrl: `/projects/${assignment.stage.project.id}`,
          metadata: JSON.stringify({
            assignmentId: assignment.id,
            stageId: assignment.stage.id,
            stageName: assignment.stage.name,
            projectId: assignment.stage.project.id,
            projectName: assignment.stage.project.name,
            role: role,
            notes: notes,
            assignedBy: {
              id: user.id,
              name: `${user.firstName} ${user.lastName}`,
              email: user.email
            },
            assignedAt: new Date().toISOString(),
            action: isNewAssignment ? "stage_assigned" : "stage_assignment_updated",
            isNewAssignment: isNewAssignment,
            previousAssignee: previousAssignee ? {
              id: previousAssignee.id,
              name: `${previousAssignee.firstName} ${previousAssignee.lastName}`,
              email: previousAssignee.email
            } : null
          })
        })

        // Send push notification if FCM token is available
        if (targetUser.fcmToken) {
          await NotificationService.sendToUser(targetUser.id, {
            title: notificationTitle,
            body: notificationMessage,
            data: {
              type: isNewAssignment ? "stage_assigned" : "stage_assignment_updated",
              stageId: assignment.stage.id,
              projectId: assignment.stage.project.id,
              assignmentId: assignment.id,
              actionUrl: `/projects/${assignment.stage.project.id}`
            }
          })
        }

        console.log(`📱 Push notification sent to worker ${targetUser.email} for stage assignment ${assignment.id} (${isNewAssignment ? 'new' : 'updated'})`)
      } catch (error) {
        console.error('Failed to send notification:', error)
        // Don't fail the assignment if notification fails
      }
    }

    // Send notification to previous assignee if assignment was updated
    if (!isNewAssignment && previousAssignee && previousAssignee.id !== targetUser.id) {
      try {
        // Get previous assignee's FCM token
        const previousUser = await prisma.user.findUnique({
          where: { id: previousAssignee.id },
          select: { fcmToken: true, email: true }
        })

        if (previousUser) {
          // Create notification for previous assignee
          await NotificationService.createNotification({
            companyId: user.companyId!,
            userId: previousAssignee.id,
            title: "Stage Assignment Removed",
            message: `You have been removed from stage "${assignment.stage.name}" in project "${assignment.stage.project.name}"`,
            type: "warning",
            actionUrl: `/projects/${assignment.stage.project.id}`,
            metadata: JSON.stringify({
              assignmentId: assignment.id,
              stageId: assignment.stage.id,
              stageName: assignment.stage.name,
              projectId: assignment.stage.project.id,
              projectName: assignment.stage.project.name,
              removedBy: {
                id: user.id,
                name: `${user.firstName} ${user.lastName}`,
                email: user.email
              },
              removedAt: new Date().toISOString(),
              action: "stage_assignment_removed",
              newAssignee: {
                id: targetUser.id,
                name: `${targetUser.firstName} ${targetUser.lastName}`,
                email: targetUser.email
              }
            })
          })

          // Send push notification to previous assignee
          if (previousUser.fcmToken) {
            await NotificationService.sendToUser(previousAssignee.id, {
              title: "Stage Assignment Removed",
              body: `You have been removed from stage "${assignment.stage.name}" in project "${assignment.stage.project.name}"`,
              data: {
                type: "stage_assignment_removed",
                stageId: assignment.stage.id,
                projectId: assignment.stage.project.id,
                assignmentId: assignment.id,
                actionUrl: `/projects/${assignment.stage.project.id}`
              }
            })
          }

          console.log(`📱 Notification sent to previous assignee ${previousUser.email} about stage assignment removal`)
        }
      } catch (error) {
        console.error('Failed to send notification to previous assignee:', error)
        // Don't fail the main operation if this notification fails
      }
    }

    return NextResponse.json({
      success: true,
      data: assignment,
      message: isNewAssignment 
        ? 'Stage assignment created successfully' 
        : 'Stage assignment updated successfully'
    })
  } catch (error: any) {
    console.error('Error creating stage assignment:', error)
    
    if (error.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'User is already assigned to this stage' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create assignment' },
      { status: 500 }
    )
  }
}

// DELETE /api/projects/stages/[stageId]/assignments - Remove stage assignment
export async function DELETE(
  request: NextRequest,
  { params }: { params: { stageId: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { stageId } = await params
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'User ID is required' },
        { status: 400 }
      )
    }

    // Check if assignment exists and user has access
    const assignment = await prisma.workflowStageAssignment.findFirst({
      where: { 
        stageId,
        userId,
        companyId: user.companyId as any
      }
    })

    if (!assignment) {
      return NextResponse.json(
        { success: false, error: 'Assignment not found' },
        { status: 404 }
      )
    }

    await prisma.workflowStageAssignment.delete({
      where: { id: assignment.id }
    })

    return NextResponse.json({
      success: true,
      message: 'Assignment removed successfully'
    })
  } catch (error: any) {
    console.error('Error removing stage assignment:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to remove assignment' },
      { status: 500 }
    )
  }
}

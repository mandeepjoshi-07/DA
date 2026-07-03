import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id: projectId } = await params

    // Check if project exists and belongs to company
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        companyId: user.companyId,
      },
      select: {
        id: true,
        projectManagerId: true,
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            phone: true,
            isActive: true,
          },
        },
      },
    })

    if (!project) {
      return NextResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      )
    }

    // Get all team members assigned to this project through different sources
    const teamMemberIdsSet = new Set<string>()
    const allTeamMembersMap = new Map<
      string,
      {
        id: string
        firstName: string
        lastName: string
        email: string
        role: string
        phone: string | null
        isActive: boolean
        assignmentType: 'task' | 'workflowTask' | 'stageAssignment' | 'projectManager'
      }
    >()

    // 1. Add project manager if exists
    if (project.projectManager && project.projectManager.isActive) {
      teamMemberIdsSet.add(project.projectManager.id)
      allTeamMembersMap.set(project.projectManager.id, {
        id: project.projectManager.id,
        firstName: project.projectManager.firstName,
        lastName: project.projectManager.lastName,
        email: project.projectManager.email,
        role: project.projectManager.role,
        phone: project.projectManager.phone,
        isActive: project.projectManager.isActive,
        assignmentType: 'projectManager',
      })
    }

    // 2. Get users from Task assignments (all roles, not just workers)
    const taskAssignments = await prisma.task.findMany({
      where: {
        projectId: projectId,
        assignedTo: { not: null },
        assignedUser: {
          isActive: true,
        },
      },
      select: {
        assignedTo: true,
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            phone: true,
            isActive: true,
          },
        },
      },
    })

    // 3. Get users from WorkflowTask assignments (all roles, not just workers)
    const workflowTaskAssignments = await prisma.workflowTask.findMany({
      where: {
        assigneeId: { not: null },
        stage: {
          projectId: projectId,
        },
        assignedUser: {
          isActive: true,
        },
      },
      select: {
        assigneeId: true,
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            phone: true,
            isActive: true,
          },
        },
      },
    })

    // 4. Get users from WorkflowStageAssignment (all roles, not just workers)
    const stageAssignments = await prisma.workflowStageAssignment.findMany({
      where: {
        stage: {
          projectId: projectId,
        },
        user: {
          isActive: true,
        },
      },
      select: {
        userId: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            phone: true,
            isActive: true,
          },
        },
      },
    })

    // Collect all team member IDs and data
    taskAssignments.forEach((task) => {
      if (task.assignedTo && task.assignedUser) {
        teamMemberIdsSet.add(task.assignedTo)
        if (!allTeamMembersMap.has(task.assignedTo)) {
          allTeamMembersMap.set(task.assignedTo, {
            ...task.assignedUser,
            assignmentType: 'task',
          })
        }
      }
    })

    workflowTaskAssignments.forEach((wt) => {
      if (wt.assigneeId && wt.assignedUser) {
        teamMemberIdsSet.add(wt.assigneeId)
        if (!allTeamMembersMap.has(wt.assigneeId)) {
          allTeamMembersMap.set(wt.assigneeId, {
            ...wt.assignedUser,
            assignmentType: 'workflowTask',
          })
        }
      }
    })

    stageAssignments.forEach((sa) => {
      if (sa.user) {
        teamMemberIdsSet.add(sa.userId)
        if (!allTeamMembersMap.has(sa.userId)) {
          allTeamMembersMap.set(sa.userId, {
            ...sa.user,
            assignmentType: 'stageAssignment',
          })
        }
      }
    })

    // Convert map to array and format response
    const teamMembers = Array.from(allTeamMembersMap.values()).map((member) => ({
      id: member.id,
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      role: member.role,
      phone: member.phone,
      isActive: member.isActive,
      assignmentType: member.assignmentType,
    }))

    // Sort by role priority, then by name
    const rolePriority: { [key: string]: number } = {
      admin: 1,
      manager: 2,
      technician: 3,
      user: 4,
      worker: 5,
    }

    teamMembers.sort((a, b) => {
      const priorityA = rolePriority[a.role] || 99
      const priorityB = rolePriority[b.role] || 99
      if (priorityA !== priorityB) {
        return priorityA - priorityB
      }
      const nameA = `${a.firstName} ${a.lastName}`.toLowerCase()
      const nameB = `${b.firstName} ${b.lastName}`.toLowerCase()
      return nameA.localeCompare(nameB)
    })

    return NextResponse.json({
      success: true,
      data: teamMembers,
    })
  } catch (error) {
    console.error('Error fetching project team members:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch project team members' },
      { status: 500 }
    )
  }
}


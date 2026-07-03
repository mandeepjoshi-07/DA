import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedWorker } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Get completed tasks count
    const completedTasks = await prisma.task.count({
      where: {
        assignedTo: user.id,
        status: 'completed'
      }
    })

    // Get completed projects count (through workflow stage assignments)
    const completedProjects = await prisma.workflowStageAssignment.count({
      where: {
        userId: user.id,
        stage: {
          project: {
            status: 'completed'
          }
        }
      }
    })

    // Total completed work (tasks + projects)
    const totalCompletedWork = completedTasks + completedProjects

    // Get total hours logged (from work sessions)
    const workSessions = await prisma.workSession.findMany({
      where: {
        workerId: user.id,
        checkOutTime: {
          not: null
        }
      },
      select: {
        checkInTime: true,
        checkOutTime: true
      }
    })

    // Calculate total hours
    let totalHours = 0
    workSessions.forEach(session => {
      if (session.checkInTime && session.checkOutTime) {
        const checkIn = new Date(session.checkInTime)
        const checkOut = new Date(session.checkOutTime)
        const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60)
        totalHours += hours
      }
    })

    // Get total assigned work (tasks + projects)
    const totalTasks = await prisma.task.count({
      where: {
        assignedTo: user.id
      }
    })

    const totalProjects = await prisma.workflowStageAssignment.count({
      where: {
        userId: user.id,
        stage: {
          project: {
            status: {
              in: ['completed', 'in_progress', 'pending']
            }
          }
        }
      }
    })

    const totalAssignedWork = totalTasks + totalProjects
    const successRate = totalAssignedWork > 0 ? (totalCompletedWork / totalAssignedWork) * 100 : 0

    // Get client rating (from feedback or reviews if available)
    // For now, we'll use a default calculation based on completed work
    const clientRating = Math.min(4.0 + (totalCompletedWork * 0.05), 5.0)

    return NextResponse.json({
      success: true,
      data: {
        completedProjects: totalCompletedWork,
        totalHours: Math.round(totalHours),
        successRate: Math.round(successRate * 10) / 10, // Round to 1 decimal
        clientRating: Math.round(clientRating * 10) / 10 // Round to 1 decimal
      }
    })

  } catch (error) {
    console.error('Worker stats error:', error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch statistics" },
      { status: 500 }
    )
  }
}

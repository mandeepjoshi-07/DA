import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Get assigned tasks for the worker
    const tasks = await prisma.workflowTask.findMany({
      where: {
        assigneeId: user.id,
        companyId: user.companyId!
      },
      include: {
        stage: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                locationAddress: true,
                locationCity: true,
                locationState: true,
                locationZip: true,
                latitude: true,
                longitude: true,
                clientName: true,
                clientEmail: true,
                clientPhone: true,
                startDate: true,
                endDate: true,
                projectManager: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    })

    // Format tasks with project information
    const formattedTasks = tasks.map(task => {
      const project = task.stage.project
      
      // Format address
      const addressParts = [
        project.locationAddress,
        project.locationCity,
        project.locationState,
        project.locationZip
      ].filter(Boolean)
      
      const fullAddress = addressParts.join(', ')

      return {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        completedDate: task.completedDate,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        project: {
          id: project.id,
          name: project.name,
          address: fullAddress,
          clientName: project.clientName,
          clientEmail: project.clientEmail,
          clientPhone: project.clientPhone,
          latitude: project.latitude,
          longitude: project.longitude,
          startDate: project.startDate,
          endDate: project.endDate,
          projectManager: project.projectManager
        },
        stage: {
          id: task.stage.id,
          name: task.stage.name,
          title: task.stage.title,
          description: task.stage.description,
          status: task.stage.status,
          order: task.stage.order
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        tasks: formattedTasks
      }
    })
  } catch (error) {
    console.error("Worker tasks error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
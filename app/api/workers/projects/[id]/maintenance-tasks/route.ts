import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: "User not associated with a company" },
        { status: 400 }
      )
    }

    const { id: projectId } = await params

    // Fetch all MaintenanceRecords for this project
    const maintenanceRecords = await prisma.maintenanceRecord.findMany({
      where: {
        projectId,
        companyId: user.companyId,
      },
      include: {
        itemMaintenances: true,
      },
    })

    const tasks: any[] = []

    // Process each maintenance record
    for (const maintenance of maintenanceRecords) {
      // Process tasks from MaintenanceRecord.tasks (legacy tasks)
      if (maintenance.tasks) {
        let recordTasks: any[] = []
        try {
          recordTasks = Array.isArray(maintenance.tasks)
            ? maintenance.tasks
            : JSON.parse(maintenance.tasks as string)
        } catch (e) {
          console.error("Error parsing maintenance tasks:", e)
          continue
        }

        recordTasks.forEach((task: any, taskIndex: number) => {
          if (task.assignedTo === user.id) {
            tasks.push({
              id: `${maintenance.id}-task-${taskIndex}`,
              name: task.name || "Unnamed Task",
              category: task.category || "General",
              assignedTo: task.assignedTo,
              startDate: task.startDate || null,
              endDate: task.endDate || null,
              maintenanceRecord: {
                id: maintenance.id,
                title: maintenance.title,
                equipmentName: maintenance.equipmentName,
                status: maintenance.status,
                priority: maintenance.priority,
                scheduledDate: maintenance.scheduledDate?.toISOString() || null,
              },
              itemMaintenance: null,
              taskIndex,
              itemMaintenanceId: null,
            })
          }
        })
      }

      // Process tasks from ItemMaintenances
      for (const itemMaintenance of maintenance.itemMaintenances) {
        if (itemMaintenance.tasks) {
          let itemTasks: any[] = []
          try {
            itemTasks = Array.isArray(itemMaintenance.tasks)
              ? itemMaintenance.tasks
              : JSON.parse(itemMaintenance.tasks as string)
          } catch (e) {
            console.error("Error parsing item maintenance tasks:", e)
            continue
          }

          itemTasks.forEach((task: any, taskIndex: number) => {
            if (task.assignedTo === user.id) {
              tasks.push({
                id: `${maintenance.id}-${itemMaintenance.id}-task-${taskIndex}`,
                name: task.name || "Unnamed Task",
                category: task.category || "General",
                assignedTo: task.assignedTo,
                startDate: task.startDate || itemMaintenance.startDate?.toISOString() || null,
                endDate: task.endDate || itemMaintenance.endDate?.toISOString() || null,
                maintenanceRecord: {
                  id: maintenance.id,
                  title: maintenance.title,
                  equipmentName: maintenance.equipmentName,
                  status: maintenance.status,
                  priority: maintenance.priority,
                  scheduledDate: maintenance.scheduledDate?.toISOString() || null,
                },
                itemMaintenance: {
                  id: itemMaintenance.id,
                  name: itemMaintenance.name,
                  startDate: itemMaintenance.startDate?.toISOString() || null,
                  endDate: itemMaintenance.endDate?.toISOString() || null,
                },
                taskIndex,
                itemMaintenanceId: itemMaintenance.id,
              })
            }
          })
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: tasks,
    })
  } catch (error) {
    console.error("Error fetching worker maintenance tasks:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch maintenance tasks" },
      { status: 500 }
    )
  }
}


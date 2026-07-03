import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getMaintenanceDerivedStatus } from "@/lib/utils/maintenance-status"
import { z } from "zod"

const maintenanceTaskSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  assignedTo: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  noEndDate: z.boolean().optional().default(false),
})

const updateMaintenanceSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().optional(),
  equipmentName: z.string().min(1, "Equipment name is required").optional(),
  equipmentLocation: z.string().optional(),
  scheduledDate: z.string().optional(),
  startDate: z.string().optional(),
  completedDate: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  type: z.enum(["preventive", "corrective", "emergency", "inspection"]).optional(),
  status: z.enum(["pending", "scheduled", "in_progress", "completed", "cancelled", "overdue"]).optional(),
  projectId: z.string().optional(),
  assignedTo: z.string().optional(),
  estimatedDuration: z.number().positive().optional(),
  actualDuration: z.number().positive().optional(),
  notes: z.string().optional(),
  completionNotes: z.string().optional(),
  cost: z.number().positive().optional(),
  tasks: z.array(maintenanceTaskSchema).optional(),
  maintenanceTemplateId: z.string().optional(),
})

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request);
    const { id } = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: id as any,
        companyId: user.companyId!,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
            locationAddress: true,
            locationCity: true,
            locationState: true,
            locationZip: true,
            latitude: true,
            longitude: true,
            locationRadius: true,
          },
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        inventoryItem: {
          select: {
            id: true,
            name: true,
            category: true,
          },
        },
        maintenanceTemplate: {
          select: {
            id: true,
            name: true,
            category: true,
          },
        },
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Parse tasks from JSON if exists
    let parsedTasks: any[] = []
    if (maintenance.tasks) {
      try {
        parsedTasks = Array.isArray(maintenance.tasks) ? maintenance.tasks : JSON.parse(maintenance.tasks as string)
      } catch (e) {
        parsedTasks = []
      }
    }

    const derived = getMaintenanceDerivedStatus(maintenance)
    const serviceLocation = maintenance.project ? {
      source: "project",
      address: [
        maintenance.project.locationAddress,
        maintenance.project.locationCity,
        maintenance.project.locationState,
        maintenance.project.locationZip,
      ].filter(Boolean).join(", "),
      latitude: maintenance.project.latitude ? Number(maintenance.project.latitude) : null,
      longitude: maintenance.project.longitude ? Number(maintenance.project.longitude) : null,
      radius: maintenance.project.locationRadius || 100,
    } : null
    const serviceLogs = maintenance.projectId ? await prisma.activityLog.findMany({
      where: {
        projectId: maintenance.projectId,
        companyId: user.companyId!,
        action: { startsWith: "maintenance_" },
      },
      select: {
        id: true,
        action: true,
        description: true,
        metadata: true,
        createdAt: true,
        user: { select: { firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }).then(logs => logs
      .map(log => {
        let metadata: any = null
        try {
          metadata = log.metadata ? JSON.parse(log.metadata) : null
        } catch {
          metadata = null
        }
        return {
          ...log,
          metadata,
          workerName: [log.user?.firstName, log.user?.lastName].filter(Boolean).join(" ") || log.user?.email || "Worker",
        }
      })
      .filter(log => log.metadata?.maintenanceRecordId === maintenance.id)
    ) : []

    return NextResponse.json({
      success: true,
      data: {
        ...maintenance,
        ...derived,
        serviceLocation,
        serviceLogs,
        tasks: parsedTasks,
        parsedTasks,
        category: maintenance.maintenanceTemplate?.category || maintenance.inventoryItem?.category || "General",
      },
    })
  } catch (error) {
    console.error("Get maintenance record error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateMaintenanceSchema.parse(body)

    // Check if maintenance record exists and belongs to user's company
    const existingMaintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: id as any,
        companyId: user.companyId!,
      },
    })

    if (!existingMaintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Check if project exists and belongs to user's company (if provided)
    if (validatedData.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: validatedData.projectId as any,
          companyId: user.companyId!,
        },
      })

      if (!project) {
        return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
      }
    }

    // Process tasks: if noEndDate is true, set endDate to 5 years from startDate
    let processedTasks: any = null
    if (validatedData.tasks && Array.isArray(validatedData.tasks) && validatedData.tasks.length > 0) {
      processedTasks = validatedData.tasks.map((task: any) => {
        const taskData: any = { ...task }
        if (task.noEndDate && task.startDate) {
          const startDate = new Date(task.startDate)
          const endDate = new Date(startDate)
          endDate.setFullYear(endDate.getFullYear() + 5)
          taskData.endDate = endDate.toISOString()
        }
        return taskData
      })
    }

    // Prepare update data
    const updateData: any = {
      ...validatedData,
      updatedAt: new Date(),
    }
    
    // Handle tasks field - store as JSON
    if (processedTasks !== null) {
      updateData.tasks = processedTasks
    } else if (validatedData.tasks === undefined) {
      // Don't update tasks if not provided
      delete updateData.tasks
    }

    // Convert date strings to Date objects
    // If scheduledDate is provided and status is pending, automatically change to scheduled
    if (validatedData.scheduledDate) {
      updateData.scheduledDate = new Date(validatedData.scheduledDate)
      // If status is pending and scheduledDate is set, automatically change to scheduled
      if (existingMaintenance.status === "pending" && (!validatedData.status || validatedData.status === "pending")) {
        updateData.status = "scheduled"
      }
    }
    if (validatedData.startDate) {
      updateData.startDate = new Date(validatedData.startDate)
    }
    if (validatedData.completedDate) {
      updateData.completedDate = new Date(validatedData.completedDate)
    }

    // Handle tasks field
    if (validatedData.tasks !== undefined) {
      updateData.tasks = validatedData.tasks ? JSON.parse(JSON.stringify(validatedData.tasks)) : null
    }

    // Track status changes for notifications
    const statusChanged = validatedData.status && validatedData.status !== existingMaintenance.status
    const isStarting = statusChanged && validatedData.status === "in_progress" && existingMaintenance.status === "scheduled"
    const isCompleting = statusChanged && validatedData.status === "completed"

    // Track assignment change
    const newAssignedTo = validatedData.assignedTo !== undefined ? validatedData.assignedTo : existingMaintenance.assignedTo
    const assignmentChanged = validatedData.assignedTo !== undefined && validatedData.assignedTo !== existingMaintenance.assignedTo

    // Auto-set start date if status changes to in_progress
    if (validatedData.status === "in_progress" && !existingMaintenance.startDate) {
      updateData.startDate = new Date()
    }

    // Auto-set completed date if status changes to completed
    if (validatedData.status === "completed" && !existingMaintenance.completedDate) {
      updateData.completedDate = new Date()
    }

    // Update maintenance record
    const maintenance = await prisma.maintenanceRecord.update({
      where: { id: params.id },
      data: updateData,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          },
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Send notifications for status changes
    try {
      if (isStarting) {
        // Notify when maintenance is started
        await NotificationHelper.notifyMaintenanceAction(
          {
            companyId: user.companyId!,
            userId: user.id,
            userRole: user.role,
          },
          maintenance.id,
          maintenance.equipmentName,
          "started",
          maintenance.startDate ?? maintenance.scheduledDate ?? undefined,
          maintenance.assignedTo || undefined
        )
      }

      if (isCompleting) {
        // Notify when maintenance is completed
        await NotificationHelper.notifyMaintenanceAction(
          {
            companyId: user.companyId!,
            userId: user.id,
            userRole: user.role,
          },
          maintenance.id,
          maintenance.equipmentName,
          "completed",
          maintenance.completedDate || new Date(),
          maintenance.assignedTo || undefined
        )
      }
    } catch (notificationError) {
      console.error("Error sending maintenance status change notifications:", notificationError)
    }

    // Notify newly assigned worker on assignment change
    if (assignmentChanged && newAssignedTo) {
      try {
        const newWorkerIds = newAssignedTo.split(",").map((id: string) => id.trim()).filter(Boolean)
        const oldWorkerIds = new Set((existingMaintenance.assignedTo || "").split(",").map((id: string) => id.trim()).filter(Boolean))
        const brandNewWorkers = newWorkerIds.filter((id: string) => !oldWorkerIds.has(id))
        await Promise.all(
          brandNewWorkers.map((workerId: string) =>
            NotificationHelper.notifyMaintenanceAction(
              { companyId: user.companyId!, userId: user.id, userRole: user.role },
              maintenance.id,
              maintenance.equipmentName,
              "scheduled",
              maintenance.scheduledDate as any,
              workerId
            )
          )
        )
      } catch (err) {
        console.error("Error sending maintenance assignment notifications:", err)
      }
    }

    return NextResponse.json({
      success: true,
      data: maintenance,
      message: "Maintenance record updated successfully",
    })
  } catch (error) {
    console.error("Update maintenance error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if maintenance record exists and belongs to user's company
    const maintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: id as any,
        companyId: user.companyId!,
      },
    })

    if (!maintenance) {
      return NextResponse.json({ success: false, error: "Maintenance record not found" }, { status: 404 })
    }

    // Delete maintenance record
    await prisma.maintenanceRecord.delete({
      where: { id: id as any },
    })

    return NextResponse.json({
      success: true,
      message: "Maintenance record deleted successfully",
    })
  } catch (error) {
    console.error("Delete maintenance error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }

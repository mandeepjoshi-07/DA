import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { requireActivePlan } from "@/lib/middleware/plan-check"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { getMaintenanceDerivedStatus, startOfLocalDay, sortMaintenanceByUrgency } from "@/lib/utils/maintenance-status"
import { z } from "zod"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"

const maintenanceTaskSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  assignedTo: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  noEndDate: z.boolean().optional().default(false),
})

const createMaintenanceSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  equipmentName: z.string().min(1, "Equipment name is required"),
  equipmentLocation: z.string().optional(),
  scheduledDate: z.string().min(1, "Scheduled date is required"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  type: z.enum(["preventive", "corrective", "emergency", "inspection"]).default("preventive"),
  projectId: z.string().optional(),
  assignedTo: z.string().optional(), // comma-separated IDs for multiple
  userIds: z.array(z.string().min(1)).optional(), // alternative multiple assign
  estimatedDuration: z.number().positive().optional(),
  notes: z.string().optional(),
  cost: z.number().positive().optional(),
  tasks: z.array(maintenanceTaskSchema).optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Math.min(Number.parseInt(searchParams.get("limit") || "50"), 100) // Allow up to 100 records per page, default 50
    const status = searchParams.get("status")
    const priority = searchParams.get("priority")
    const type = searchParams.get("type")
    const search = searchParams.get("search")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const groupBy = searchParams.get("groupBy") // "project" to group by project

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (status === "overdue") {
      where.status = { notIn: ["completed", "cancelled"] }
      where.scheduledDate = { lt: startOfLocalDay() }
    } else if (status && status !== "all") {
      where.status = status
    }

    if (priority && priority !== "all") {
      where.priority = priority
    }

    if (type && type !== "all") {
      where.type = type
    }

    if (search) {
      where.OR = [
        { title: { contains: search,  } },
        { description: { contains: search,  } },
        { equipmentName: { contains: search,  } },
        { project: { name: { contains: search,  } } },
      ]
    }

    // Date range filters
    if (startDate || endDate) {
      where.scheduledDate = where.scheduledDate || {}
      if (startDate) {
        where.scheduledDate.gte = new Date(startDate)
      }
      if (endDate) {
        where.scheduledDate.lte = new Date(endDate)
      }
    }

    // If groupBy is "project", return grouped data
    if (groupBy === "project") {
      // Get all maintenance records (no pagination for grouping)
      const allRecords = await prisma.maintenanceRecord.findMany({
        where,
        include: {
          project: {
            select: {
              id: true,
              name: true,
              clientName: true,
              status: true,
            },
          },
          assignedUser: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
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
        orderBy: { scheduledDate: "asc" },
      })
      
      // Parse tasks from JSON for each record
      const recordsWithParsedTasks = sortMaintenanceByUrgency(allRecords).map(record => ({
        ...record,
        ...getMaintenanceDerivedStatus(record),
        tasks: record.tasks ? (Array.isArray(record.tasks) ? record.tasks : JSON.parse(record.tasks as string)) as any : [] as any,
      }))

      // Group by project
      const groupedByProject = new Map<string, {
        project: {
          id: string
          name: string
          clientName: string | null
          status: string
        } | null
        maintenanceRecords: typeof recordsWithParsedTasks
      }>()

      // Separate individual (non-project) maintenance
      const individualRecords: typeof recordsWithParsedTasks = []

      for (const record of recordsWithParsedTasks) {
        if (record.projectId && record.project) {
          const projectId = record.projectId
          if (!groupedByProject.has(projectId)) {
            groupedByProject.set(projectId, {
              project: record.project,
              maintenanceRecords: [],
            })
          }
          groupedByProject.get(projectId)!.maintenanceRecords.push(record)
        } else {
          individualRecords.push(record)
        }
      }

      // Convert map to array
      const projectGroups = Array.from(groupedByProject.values())

      return NextResponse.json({
        success: true,
        data: {
          projectGroups,
          individualRecords,
          totalCount: recordsWithParsedTasks.length,
        },
      })
    }

    // Get maintenance records with pagination (default behavior)
    const [maintenanceRecords, totalCount] = await Promise.all([
      prisma.maintenanceRecord.findMany({
        where,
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
            },
          },
        },
        orderBy: { scheduledDate: "asc" },
        skip,
        take: limit,
      }),
      prisma.maintenanceRecord.count({ where }),
    ])

    const maintenanceRecordsWithDerivedStatus = sortMaintenanceByUrgency(maintenanceRecords).map(record => ({
      ...record,
      ...getMaintenanceDerivedStatus(record),
    }))
    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        maintenanceRecords: maintenanceRecordsWithDerivedStatus,
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get maintenance records error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const planCheck = await requireActivePlan(request)
    if (planCheck) return planCheck

    const body = await request.json()
    const validatedData = createMaintenanceSchema.parse(body)

    // Check if project exists and belongs to user's company (if provided)
    if (validatedData.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: validatedData.projectId,
          companyId: user.companyId as any,
        },
      })

      if (!project) {
        return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
      }
    }

    // Process tasks: if noEndDate is true, set endDate to 5 years from startDate
    let processedTasks = validatedData.tasks
    if (processedTasks && processedTasks.length > 0) {
      processedTasks = processedTasks.map((task) => {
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

    // Resolve assignedTo — support single string, comma-separated, or userIds array
    const rawAssignIds: string[] = validatedData.userIds?.length
      ? validatedData.userIds
      : validatedData.assignedTo
        ? validatedData.assignedTo.split(",").map(s => s.trim()).filter(Boolean)
        : []

    let assignedToValue: string | undefined = undefined
    let assignedWorkers: { id: string; firstName: string; lastName: string; email: string }[] = []

    if (rawAssignIds.length > 0) {
      assignedWorkers = await prisma.user.findMany({
        where: { id: { in: rawAssignIds }, companyId: user.companyId! },
        select: { id: true, firstName: true, lastName: true, email: true },
      })
      if (assignedWorkers.length > 0) {
        assignedToValue = assignedWorkers.map(w => w.id).join(",")
      }
    }

    // Create maintenance record
    const maintenance = await prisma.maintenanceRecord.create({
      data: {
        companyId: user.companyId!,
        projectId: validatedData.projectId,
        title: validatedData.title,
        description: validatedData.description,
        equipmentName: validatedData.equipmentName,
        equipmentLocation: validatedData.equipmentLocation,
        scheduledDate: new Date(validatedData.scheduledDate),
        priority: validatedData.priority,
        type: validatedData.type,
        assignedTo: assignedToValue,
        estimatedDuration: validatedData.estimatedDuration,
        notes: validatedData.notes,
        cost: validatedData.cost,
        tasks: processedTasks ? JSON.parse(JSON.stringify(processedTasks)) : null,
        status: "scheduled",
        createdBy: user.id,
      },
      include: {
        project: { select: { name: true, clientName: true } },
        assignedUser: { select: { firstName: true, lastName: true } },
      },
    })

    // Log history: created
    await logMaintenanceHistory({
      maintenanceRecordId: maintenance.id,
      companyId: user.companyId!,
      event: "created",
      toStatus: "scheduled",
      performedById: user.id,
      performedByName: `${user.firstName} ${user.lastName}`.trim(),
      metadata: {
        scheduledDate: maintenance.scheduledDate,
        assignedTo: maintenance.assignedTo,
        templateId: maintenance.maintenanceTemplateId,
      },
    })

    // Send notification to each assigned worker on create
    try {
      await Promise.all(
        assignedWorkers.map(w =>
          NotificationHelper.notifyMaintenanceAction(
            { companyId: user.companyId!, userId: user.id, userRole: user.role },
            maintenance.id,
            maintenance.equipmentName,
            "scheduled",
            maintenance.scheduledDate as any,
            w.id
          )
        )
      )
      // If no workers assigned, still notify creator/managers
      if (assignedWorkers.length === 0) {
        await NotificationHelper.notifyMaintenanceAction(
          { companyId: user.companyId!, userId: user.id, userRole: user.role },
          maintenance.id,
          maintenance.equipmentName,
          "scheduled",
          maintenance.scheduledDate as any,
          undefined
        )
      }
    } catch (notificationError) {
      console.error("Error sending maintenance creation notifications:", notificationError)
    }

    return NextResponse.json({
      success: true,
      data: maintenance,
      message: "Maintenance record created successfully",
    })
  } catch (error) {
    console.error("Create maintenance error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

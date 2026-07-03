import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createProjectSchema } from "@/lib/validations/project.validation"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { getFilteredStages } from "@/lib/constants/work-stages"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status")
    const search = searchParams.get("search")
    const priority = searchParams.get("priority")
    const projectType = searchParams.get("projectType")
    const projectManagerId = searchParams.get("projectManagerId")
    const clientId = searchParams.get("clientId")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (status) {
      where.status = status
    }

    if (priority) {
      where.priority = priority
    }

    if (projectType) {
      where.projectType = projectType
    }

    if (projectManagerId) {
      where.projectManagerId = projectManagerId
    }

    if (clientId) {
      where.clientId = clientId
    }

    if (search) {
      // MySQL's utf8mb4_unicode_ci collation is case-insensitive by default
      // So contains will work case-insensitively without mode: "insensitive"
      const tokens = search.split(/\s+/).map(t => t.trim()).filter(Boolean)
      const orClauses: any[] = [
        { name: { contains: search } },
        { clientName: { contains: search } },
        { description: { contains: search } },
      ]
      if (tokens.length > 0) {
        // Manager name search: every token must match firstName OR lastName.
        // "John Smith" → projects where manager has BOTH "John" and "Smith"
        // somewhere in firstName/lastName. "John" alone → any manager named John.
        orClauses.push({
          projectManager: {
            AND: tokens.map(t => ({
              OR: [
                { firstName: { contains: t } },
                { lastName: { contains: t } },
              ],
            })),
          },
        })
      }
      where.OR = orClauses
    }

    if (dateFrom || dateTo) {
      where.createdAt = {
        ...(dateFrom && { gte: new Date(dateFrom) }),
        ...(dateTo && { lte: new Date(`${dateTo}T23:59:59.999Z`) }),
      }
    }

    // Get company unit system from settings
    const company = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: { unitSystem: true }
    })
    const unitSystem = company?.unitSystem || 'Imperial'
    // Get projects with pagination and aggregate stats.
    // The "currency" column may be missing on older databases, so we run that
    // groupBy in its own try/catch instead of blocking the whole list on it.
    const [projects, totalCount, aggregateResult, statusCountsResult] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          creator: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          projectManager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
      prisma.project.aggregate({
        where,
        _sum: {
          budget: true,
        },
      }),
      prisma.project.groupBy({
        by: ["status"],
        where,
        _count: true,
      }),
    ])

    let budgetByCurrencyResult: any[] = []
    try {
      budgetByCurrencyResult = await prisma.project.groupBy({
        by: ["currency"],
        where: { ...where, budget: { gt: 0 } },
        _sum: { budget: true },
      })
    } catch (e) {
      console.error("budget-by-currency groupBy failed; returning empty:", e)
    }

    const totalPages = Math.ceil(totalCount / limit)

    // Format status counts for easier consumption
    const statusCounts = statusCountsResult.reduce((acc: any, curr: any) => {
      acc[curr.status.toLowerCase()] = curr._count
      return acc
    }, {})

    const budgetByCurrency = budgetByCurrencyResult
      .filter((r: any) => r._sum.budget)
      .map((r: any) => ({
        currency: r.currency || 'USD',
        amount: Number(r._sum.budget),
      }))
      .reduce((acc: Array<{ currency: string; amount: number }>, curr: { currency: string; amount: number }) => {
        const existing = acc.find(e => e.currency === curr.currency)
        if (existing) existing.amount += curr.amount
        else acc.push({ ...curr })
        return acc
      }, [])

    return NextResponse.json({
      success: true,
      data: {
        projects: projects?.map((project: any) => ({
          ...project,
          unitSystem: project?.unitSystem || unitSystem,
          creatorName: `${project.creator.firstName} ${project.creator.lastName}`,
          managerName: project.projectManager
            ? `${project.projectManager.firstName} ${project.projectManager.lastName}`
            : null,
        })),
        pagination: {
          page,
          limit,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
        stats: {
          totalBudget: aggregateResult._sum.budget ? Number(aggregateResult._sum.budget) : 0,
          budgetByCurrency,
          statusCounts,
        },
      },
    })
  } catch (error: any) {
    console.error("Get projects error:", error)
    const message = error?.message || "Internal server error"
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Internal server error" : message,
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createProjectSchema.parse(body)

    // Fetch company settings (unit system + work-stage permissions)
    const company = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: {
        unitSystem: true,
        currency: true,
        workStagesEnabled: true,
        workStagePermissionEnabled: true,
        allowedWorkStages: true,
      },
    })
    const companyUnitSystem = company?.unitSystem || 'Imperial'
    const companyCurrency = (company as any)?.currency || 'USD'

    // Determine which stages to create for this project
    const stagesToCreate = getFilteredStages(
      company?.workStagesEnabled ?? true,
      company?.workStagePermissionEnabled ?? false,
      Array.isArray(company?.allowedWorkStages) ? (company.allowedWorkStages as string[]) : null,
      (validatedData as any).hvacType || "Duct"
    )
     // Create project with workflow stages in a transaction with increased timeout
    const result: any = await prisma.$transaction(async (tx) => {
      // Validate project manager if provided
      let projectManagerId = null
      if (validatedData.projectManagerId && validatedData.projectManagerId !== "none") {
        const projectManager = await tx.user.findFirst({
          where: {
            id: validatedData.projectManagerId,
            companyId: user.companyId!,
            isActive: true
          }
        })
        if (projectManager) {
          projectManagerId = validatedData.projectManagerId
        }
        // If project manager not found, we'll just set it to null instead of failing
      }

      // Create project
      const project = await tx.project.create({
        data: {
          companyId: user.companyId!,
          name: validatedData.name,
          description: validatedData.description,
          projectType: validatedData.projectType as any,
          priority: validatedData.priority,
          clientName: validatedData.clientName,
          clientId: validatedData.clientId || null,
          clientEmail: validatedData.clientEmail || null,
          clientPhone: validatedData.clientPhone || null,
          locationAddress: validatedData.locationAddress || null,
          locationCity: validatedData.locationCity || null,
          locationState: validatedData.locationState || null,
          locationZip: validatedData.locationZip || null,
          landmark: validatedData.landmark || null,
          budget: validatedData.budget || null,
          startDate: validatedData.startDate ? new Date(validatedData.startDate) : null,
          endDate: validatedData.endDate ? new Date(validatedData.endDate) : null,
          estimatedDuration: validatedData.estimatedDuration || null,
          projectManagerId: projectManagerId,
          requiresPermit: validatedData.requiresPermit,
          hasExistingSystem: validatedData.hasExistingSystem,
          notes: validatedData.notes || null,
          discountType: typeof validatedData.discountType === "number" && validatedData.discountType > 0 ? "percentage" : (typeof validatedData.discountType === "string" ? validatedData.discountType : null), // Convert number to "percentage" string for database, or use string if provided
          discountValue: validatedData.discountValue || null,
          subtotal: validatedData.subtotal || null,
          total: validatedData.total || null,
          createdById: user.id,
          status: "Pending",
          latitude: validatedData.latitude || null,
          longitude: validatedData.longitude || null,
          unitSystem: validatedData.unitSystem || companyUnitSystem,
          currency: validatedData.currency || companyCurrency,
          hvacType: (validatedData as any).hvacType || "Duct",
        } as any,
      })

      // Create workflow stages — filtered by company work-stage permissions
      const workflowStagesData = stagesToCreate.map((stageData) => ({
        projectId: project.id,
        companyId: user.companyId!,
        title: stageData.title,
        name: stageData.name,
        description: stageData.description,
        order: stageData.order,
        status: stageData.status,
        estimatedDuration: stageData.estimatedDuration,
        deliverables: JSON.stringify(stageData.deliverables),
        createdById: user.id,
      }))

      if (workflowStagesData.length > 0) {
        await tx.workflowStage.createMany({ data: workflowStagesData })
      }

      // Get the created stages to create tasks
      const createdStages = await tx.workflowStage.findMany({
        where: { projectId: project.id },
        orderBy: { order: "asc" },
      })

      // Create all tasks in batch for better performance
      const allTasksData = createdStages.flatMap((stage, stageIndex) => {
        const stageData = stagesToCreate[stageIndex]
        return [
          {
            stageId: stage.id,
            companyId: user.companyId!,
            title: `${stageData.name} - Planning`,
            name: `${stageData.name} - Planning`,
            description: `Plan and prepare for ${stageData.name.toLowerCase()}`,
            priority: "medium" as const,
            status: "pending" as const,
            order: 1,
            createdById: user.id,
          },
          {
            stageId: stage.id,
            companyId: user.companyId!,
            title: `${stageData.name} - Execution`,
            name: `${stageData.name} - Execution`,
            description: `Execute ${stageData.name.toLowerCase()} activities`,
            priority: "high" as const,
            status: "pending" as const,
            order: 2,
            createdById: user.id,
          },
          {
            stageId: stage.id,
            companyId: user.companyId!,
            title: `${stageData.name} - Review`,
            name: `${stageData.name} - Review`,
            description: `Review and validate ${stageData.name.toLowerCase()} completion`,
            priority: "medium" as const,
            status: "pending" as const,
            order: 12,
            createdById: user.id,
          },
        ]
      })

      if (allTasksData.length > 0) {
        await tx.workflowTask.createMany({ data: allTasksData })
      }

      // Create activity log for project creation
      await tx.activityLog.create({
        data: {
          projectId: project.id,
          companyId: user.companyId!,
          userId: user.id,
          action: "project_created",
          description: `Project "${project.name}" was created with ${createdStages.length} workflow stages`,
          metadata: JSON.stringify({
            projectName: project.name,
            stagesCreated: createdStages.length,
            clientName: project.clientName,
          }),
        },
      })

      return project
    }, {
      timeout: 30000, // Increase timeout to 30 seconds
    })

    // Fetch the created project with relations
    const projectWithRelations = await prisma.project.findUnique({
      where: { id: result.id },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
        workflowStages: {
          include: {
            tasks: true,
          },
          orderBy: { order: "asc" },
        },
      },
    })

    // Send notifications about the new project
    try {
      // Notify the creator about project creation
      await NotificationHelper.notifyProjectAction(
        {
          companyId: user.companyId!,
          userId: user.id,
          userRole: user.role,
        },
        result.id,
        result.name,
        "created",
        false // Don't notify team members yet since project just created
      )

      // Notify project manager if assigned and different from creator
      // Note: We use notifyUser instead of notifyProjectAction to avoid duplicate notifications
      // since notifyProjectAction would notify context.userId (creator) again
      if (result.projectManagerId && result.projectManagerId !== user.id) {
        await NotificationHelper.notifyUser(
          user.companyId!,
          result.projectManagerId,
          "Project Assignment",
          `You have been assigned as project manager for "${result.name}"`,
          "info",
          `/projects/${result.id}`,
          { projectId: result.id, action: "assigned", projectName: result.name }
        )
      }
    } catch (notificationError) {
      console.error("Error sending project creation notifications:", notificationError)
      // Don't fail the request if notifications fail
    }

    // Log comprehensive activity for project creation
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)

      // Log user activity
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "project_created",
        description: `Created project "${result.name}"`,
        ipAddress,
        userAgent,
        metadata: {
          projectId: result.id,
          projectName: result.name,
          clientName: result.clientName,
          projectType: result.projectType,
          stagesCreated: result.workflowStages?.length || 0,
          assignedManager: result.projectManagerId ? "Yes" : "No",
          budget: result.budget,
          location: result.locationAddress,
        },
      })

      // Log company activity
      await ActivityLogService.logActivity({
        userId: user.id,
        companyId: user.companyId!,
        action: "project_created",
        description: `Project "${result.name}" created by ${user.firstName} ${user.lastName}`,
        entityType: "project",
        entityId: result.id,
        metadata: {
          projectName: result.name,
          projectId: result.id,
          clientName: result.clientName,
          projectType: result.projectType,
          priority: result.priority,
          budget: result.budget,
          projectManagerId: result.projectManagerId,
          stagesCreated: result.workflowStages?.length || 0,
          ipAddress,
          userAgent
        }
      })
    } catch (e) {
      console.error("Failed to log project creation activity:", e)
    }

    return NextResponse.json({
      success: true,
      data: projectWithRelations,
      message: "Project created successfully with workflow stages",
    })
  } catch (error) {
    console.error("Create project error:", error)

    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as any
      return NextResponse.json(
        {
          success: false,
          error: zodError.errors[0]?.message || "Validation error",
          errors: zodError.errors,
        },
        { status: 400 },
      )
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

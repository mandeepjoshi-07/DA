import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createActivityLogSchema } from "@/lib/validations/workflow.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 })
    }

    const skip = (page - 1) * limit

    const [activities, total] = await Promise.all([
      prisma.activityLog.findMany({
        where: {
          projectId: projectId,
          companyId: user.companyId,
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.activityLog.count({
        where: {
          projectId: projectId,
          companyId: user.companyId,
        },
      }),
    ])

    const totalPages = Math.ceil(total / limit)

    return NextResponse.json({
      success: true,
      data: {
        activities,
        total,
        page,
        limit,
        totalPages,
      },
    })
  } catch (error) {
    console.error("Get activities error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)as any
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createActivityLogSchema.parse(body)as any

    // Verify project belongs to user's company
    const project = await prisma.project.findFirst({
      where: {
        id: validatedData.projectId,
        companyId: user.companyId,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    const activity = await prisma.activityLog.create({
      data: {
        projectId: validatedData.projectId,
        companyId: user.companyId!,
        userId: user.id,
        action: validatedData.action,
        description: validatedData.description,
        // Fold optional entity fields into metadata since ActivityLog has no such columns
        metadata: JSON.stringify({
          ...(validatedData.metadata || {}),
          ...(validatedData.entityType ? { entityType: validatedData.entityType } : {}),
          ...(validatedData.entityId ? { entityId: validatedData.entityId } : {}),
        }),
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      data: activity,
      message: "Activity log created successfully",
    })
  } catch (error) {
    console.error("Create activity log error:", error)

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

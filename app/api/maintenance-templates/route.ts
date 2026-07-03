import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { requireActivePlan } from "@/lib/middleware/plan-check"
import { createMaintenanceTemplateSchema } from "@/lib/validations/maintenance-template.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const all = searchParams.get("all") === "true"
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const search = searchParams.get("search") || ""

    // Check if the company has their own seeded copies; fall back to global templates only if not
    const companyTemplateCount = await prisma.maintenanceTemplate.count({
      where: { companyId: user.companyId },
    })

    const where: any = {
      AND: [
        companyTemplateCount > 0
          ? { companyId: user.companyId }
          : {
              OR: [
                { companyId: user.companyId },
                { companyId: null },
              ],
            },
      ],
    }

    if (search) {
      where.AND.push({
        OR: [
          { name: { contains: search } },
          { description: { contains: search } },
        ],
      })
    }

    // If all=true, return all templates without pagination
    if (all) {
      const templates = await prisma.maintenanceTemplate.findMany({
        where,
        orderBy: [
          { companyId: "asc" }, // Master templates (null) first, then company-specific
          { createdAt: "desc" },
        ],
        include: {
          creator: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          _count: {
            select: {
              inventoryItems: true,
            },
          },
        },
      })

      return NextResponse.json({
        success: true,
        data: {
          templates,
        },
      })
    }

    // Paginated response
    const skip = (page - 1) * limit

    const [templates, totalCount] = await Promise.all([
      prisma.maintenanceTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { companyId: "asc" }, // Master templates (null) first, then company-specific
          { createdAt: "desc" },
        ],
        include: {
          creator: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          _count: {
            select: {
              inventoryItems: true,
            },
          },
        },
      }),
      prisma.maintenanceTemplate.count({ where }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: {
        templates,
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
    console.error("Get maintenance templates error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const planCheck = await requireActivePlan(request)
    if (planCheck) return planCheck

    const body = await request.json()
    const validatedData = createMaintenanceTemplateSchema.parse(body)

    // Validate frequencyDays for custom frequency
    if (validatedData.frequency === "custom" && (!validatedData.frequencyDays || validatedData.frequencyDays <= 0)) {
      return NextResponse.json(
        { success: false, error: "Frequency days is required when frequency is 'custom'" },
        { status: 400 }
      )
    }

    // Users can only create company-specific templates, not master templates
    const template = await prisma.maintenanceTemplate.create({
      data: {
        ...validatedData,
        companyId: user.companyId, // Always set companyId for user-created templates
        createdBy: user.id,
      },
      include: {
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

    return NextResponse.json({
      success: true,
      data: template,
      message: "Maintenance template created successfully",
    })
  } catch (error: any) {
    console.error("Create maintenance template error:", error)

    if (error.name === "ZodError") {
      return NextResponse.json({ success: false, error: error.issues[0].message }, { status: 400 })
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


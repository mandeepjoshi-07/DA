import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { createEnquirySchema } from "@/lib/validations/enquiry.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

// Generate unique enquiry number
function generateEnquiryNumber(): string {
  const prefix = "ENQ"
  const timestamp = Date.now().toString().slice(-6)
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
  return `${prefix}${timestamp}${random}`
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status")
    const priority = searchParams.get("priority")
    const search = searchParams.get("search")
    const assignedTo = searchParams.get("assignedTo")
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    if (status && status !== "" && status !== "all") {
      where.status = status
    }

    if (priority && priority !== "" && priority !== "all") {
      where.priority = priority
    }

    if (assignedTo) {
      if (assignedTo === "unassigned") {
        where.assignedToId = null
      } else {
        where.assignedToId = assignedTo
      }
    }

    if (search) {
      where.OR = [
        { clientName: { contains: search } },
        { clientEmail: { contains: search } },
        { clientCompany: { contains: search } },
        { enquiryNumber: { contains: search } },
        { clientPhone: { contains: search } },
      ]
    }

    if (dateFrom || dateTo) {
      where.createdAt = {
        ...(dateFrom && { gte: new Date(dateFrom) }),
        ...(dateTo && { lte: new Date(`${dateTo}T23:59:59.999Z`) }),
      }
    }

    const baseWhere = { companyId: user.companyId }

    const [enquiries, totalCount, statusCounts] = await Promise.all([
      prisma.enquiry.findMany({
        where,
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          assignedTo: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          convertedProject: {
            select: {
              id: true,
              name: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.enquiry.count({ where }),
      prisma.enquiry.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    const summary = {
      total: statusCounts.reduce((sum, s) => sum + s._count._all, 0),
      new: statusCounts.find((s) => s.status === "new")?._count._all ?? 0,
      in_progress: statusCounts.find((s) => s.status === "in_progress")?._count._all ?? 0,
      converted: statusCounts.find((s) => s.status === "converted")?._count._all ?? 0,
    }

    return NextResponse.json({
      success: true,
      data: {
        enquiries,
        summary,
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
    console.error("Get enquiries error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createEnquirySchema.parse(body)

    // Generate unique enquiry number
    const enquiryNumber = generateEnquiryNumber()

    const enquiry = await prisma.enquiry.create({
      data: {
        ...validatedData,
        enquiryNumber,
        companyId: user.companyId!,
        createdById: user.id,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    // Log activity
    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: "enquiry_created",
      entityType: "enquiry",
      entityId: enquiry.id,
      details: {
        enquiryNumber: enquiry.enquiryNumber,
        clientName: enquiry.clientName,
        status: enquiry.status,
      },
    })

    return NextResponse.json({ success: true, data: enquiry }, { status: 201 })
  } catch (error) {
    console.error("Create enquiry error:", error)
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ success: false, error: "Validation error", details: error.message }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

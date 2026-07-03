import { prisma } from "@/lib/db"
import { NextResponse, type NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, unit, status, projectId } = body

    // Validate project if provided
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          companyId: user.companyId as any,
        },
      })

      if (!project) {
        return NextResponse.json({
          success: false,
          error: "Invalid project selected"
        }, { status: 400 })
      }
    }

    const ductProject = await prisma.ductProject.create({
      data: {
        name,
        description,
        unit: unit || "Imperial",
        status: status || "active",
        projectId: projectId || null,
        companyId: user.companyId,
        createdById: user.id,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientName: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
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
        _count: {
          select: {
            ductCalculations: true,
            heatCalculations: true,
          },
        },
      },
    })

    

    return NextResponse.json({
      success: true,
      data: ductProject,
    }, { status: 201 })
  } catch (error) {
    console.error("Error creating duct project:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to create duct project"
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || ""
    const projectId = searchParams.get("projectId") || ""

    const skip = (page - 1) * limit

    const where: any = {
      companyId: user.companyId,
    }

    // Add search filters
    if (search) {
      where.OR = [
        { name: { contains: search, } },
        { description: { contains: search, } },
      ]
    }

    // Add status filter
    if (status && status !== "all") {
      where.status = status
    }

    // Add project filter
    if (projectId && projectId !== "all") {
      where.projectId = projectId
    }

    const [ductProjects, total] = await Promise.all([
      prisma.ductProject.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              clientName: true,
            },
          },
          company: {
            select: {
              id: true,
              name: true,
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
          _count: {
            select: {
              ductCalculations: true,
              heatCalculations: true,
            },
          },
        },
      }),
      prisma.ductProject.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: {
        ductProjects,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error) {
    console.error("Error fetching duct projects:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to fetch duct projects"
    }, { status: 500 })
  }
}

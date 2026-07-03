import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const status = searchParams.get("status")
    const priority = searchParams.get("priority")
    const category = searchParams.get("category")
    const search = searchParams.get("search")
    const assignedTo = searchParams.get("assignedTo")

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}

    if (status && status !== "all") {
      where.status = status
    }

    if (priority && priority !== "all") {
      where.priority = priority
    }

    if (category && category !== "all") {
      where.category = category
    }

    if (assignedTo && assignedTo !== "all") {
      where.assignedTo = assignedTo
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { ticketNumber: { contains: search, mode: "insensitive" } },
        { companyName: { contains: search, mode: "insensitive" } },
        { userName: { contains: search, mode: "insensitive" } },
        { userEmail: { contains: search, mode: "insensitive" } },
      ]
    }

    // Get total count for pagination
    const totalCount = await prisma.supportTicket.count({ where })

    // Get tickets with pagination
    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: [
        { priority: "desc" },
        { createdAt: "desc" }
      ],
      skip,
      take: limit,
      include: {
        company: {
          select: {
            name: true,
            email: true,
          }
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          }
        },
        responses: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            isStaffResponse: true,
          },
          orderBy: {
            createdAt: "desc"
          },
          take: 1
        }
      }
    })

    // Format tickets for response
    const formattedTickets = tickets.map((ticket:any) => ({
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      title: ticket.title,
      description: ticket.description,
      status: ticket.status,
      priority: ticket.priority,
      category: ticket.category,
      companyName: ticket.company?.name || "Unknown Company",
      userName: `${ticket.user?.firstName || ""} ${ticket.user?.lastName || ""}`.trim() || "Unknown User",
      userEmail: ticket.user?.email || "Unknown Email",
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      assignedTo: ticket.assignedTo,
      lastResponse: ticket.responses[0]?.content || null,
      responseCount: ticket.responseCount,
      companyId: ticket.companyId,
      userId: ticket.userId,
    }))

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: formattedTickets,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch (error) {
    console.error("Error fetching support tickets:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const body = await request.json()
    const { title, description, status, priority, category, companyId, userId, assignedTo } = body

    // Validate required fields
    if (!title || !description || !companyId || !userId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Generate ticket number
    const ticketCount = await prisma.supportTicket.count()
    const ticketNumber = `TICK-${String(ticketCount + 1).padStart(3, "0")}`

    // Create ticket
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        title,
        description,
        status: status || "open",
        priority: priority || "medium",
        category: category || "general",
        companyId,
        userId,
        assignedTo,
        responseCount: 0,
      },
      include: {
        company: {
          select: {
            name: true,
            email: true,
          }
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          }
        }
      }
    })

    // Create initial response
    await prisma.supportTicketResponse.create({
      data: {
        ticketId: ticket.id,
        content: description,
        isStaffResponse: false,
        userId,
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        id: ticket.id,
        ticketNumber: ticket.ticketNumber,
        title: ticket.title,
        description: ticket.description,
        status: ticket.status,
        priority: ticket.priority,
        category: ticket.category,
        companyName: ticket.company?.name || "Unknown Company",
        userName: `${ticket.user?.firstName || ""} ${ticket.user?.lastName || ""}`.trim() || "Unknown User",
        userEmail: ticket.user?.email || "Unknown Email",
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
        assignedTo: ticket.assignedTo,
        responseCount: 0,
      },
    })
  } catch (error) {
    console.error("Error creating support ticket:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

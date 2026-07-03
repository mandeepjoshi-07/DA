import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult
    const user = authResult

    const body = await request.json()
    const { content, status, isInternalNote = false } = body

    if (!content) {
      return NextResponse.json({ error: "Response content is required" }, { status: 400 })
    }

    // Get the ticket to check if it exists and get current info
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        ticketNumber: true,
        title: true,
        status: true,
        responseCount: true,
        companyId: true,
        userId: true,
      }
    })

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
    }

    // Create the response
    const response = await prisma.supportTicketResponse.create({
      data: {
        ticketId: params.id,
        content,
        isStaffResponse: true,
        isInternalNote,
        userId: user.id,
      }
    })

    // Update ticket status and response count
    const updateData: any = {
      responseCount: ticket.responseCount + 1,
      updatedAt: new Date(),
    }

    if (status && status !== ticket.status) {
      updateData.status = status
    }

    const updatedTicket = await prisma.supportTicket.update({
      where: { id: params.id },
      data: updateData,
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

   

    return NextResponse.json({
      success: true,
      data: {
        response: {
          id: response.id,
          content: response.content,
          createdAt: response.createdAt.toISOString(),
          isStaffResponse: response.isStaffResponse,
          isInternalNote: response.isInternalNote,
          user: {
            name: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
            role: user.role,
          }
        },
        ticket: {
          id: updatedTicket.id,
          ticketNumber: updatedTicket.ticketNumber,
          title: updatedTicket.title,
          status: updatedTicket.status,
          responseCount: updatedTicket.responseCount,
          updatedAt: updatedTicket.updatedAt.toISOString(),
        }
      },
    })
  } catch (error) {
    console.error("Error adding support ticket response:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "50")
    const includeInternalNotes = searchParams.get("includeInternalNotes") === "true"

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      ticketId: params.id,
    }

    if (!includeInternalNotes) {
      where.isInternalNote = false
    }

    // Get total count for pagination
    const totalCount = await prisma.supportTicketResponse.count({ where })

    // Get responses with pagination
    const responses = await prisma.supportTicketResponse.findMany({
      where,
      orderBy: { createdAt: "asc" },
      skip,
      take: limit,
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            role: true,
          }
        }
      }
    })

    // Format responses for response
    const formattedResponses = responses.map((response:any) => ({
      id: response.id,
      content: response.content,
      createdAt: response.createdAt.toISOString(),
      isStaffResponse: response.isStaffResponse,
      isInternalNote: response.isInternalNote,
      user: response.user ? {
        name: `${response.user.firstName || ""} ${response.user.lastName || ""}`.trim(),
        role: response.user.role,
      } : null,
    }))

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      data: formattedResponses,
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
    console.error("Error fetching support ticket responses:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

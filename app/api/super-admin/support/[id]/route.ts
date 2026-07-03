import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: params.id },
      include: {
        company: {
          select: {
            name: true,
            email: true,
            phone: true,
            address: true,
          }
        },
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
          }
        },
        responses: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            isStaffResponse: true,
            user: {
              select: {
                firstName: true,
                lastName: true,
                role: true,
              }
            }
          },
          orderBy: {
            createdAt: "asc"
          }
        }
      }
    })

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
    }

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
        companyEmail: ticket.company?.email,
        companyPhone: ticket.company?.phone,
        companyAddress: ticket.company?.address,
        userName: `${ticket.user?.firstName || ""} ${ticket.user?.lastName || ""}`.trim() || "Unknown User",
        userEmail: ticket.user?.email || "Unknown Email",
        userPhone: ticket.user?.phone,
        userRole: ticket.user?.role,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
        assignedTo: ticket.assignedTo,
        responseCount: ticket.responseCount,
        companyId: ticket.companyId,
        userId: ticket.userId,
        responses: ticket.responses.map(response => ({
          id: response.id,
          content: response.content,
          createdAt: response.createdAt.toISOString(),
          isStaffResponse: response.isStaffResponse,
          user: response.user ? {
            name: `${response.user.firstName || ""} ${response.user.lastName || ""}`.trim(),
            role: response.user.role,
          } : null,
        })),
      },
    })
  } catch (error) {
    console.error("Error fetching support ticket:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult

    const body = await request.json()
    const { status, priority, category, assignedTo } = body

    // Update ticket
    const updatedTicket = await prisma.supportTicket.update({
      where: { id: params.id },
      data: {
        status,
        priority,
        category,
        assignedTo,
        updatedAt: new Date(),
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

    // Log activity under user activity logs
    await prisma.userActivityLog.create({
      data: {
        userId: (authResult as any).id || undefined,
        action: "support_ticket_updated",
        description: `Support ticket ${updatedTicket.ticketNumber} updated`,
        metadata: JSON.stringify({
          ticketId: updatedTicket.id,
          ticketNumber: updatedTicket.ticketNumber,
          status,
          priority,
          category,
          assignedTo,
        })
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        id: updatedTicket.id,
        ticketNumber: updatedTicket.ticketNumber,
        title: updatedTicket.title,
        description: updatedTicket.description,
        status: updatedTicket.status,
        priority: updatedTicket.priority,
        category: updatedTicket.category,
        companyName: updatedTicket.company?.name || "Unknown Company",
        userName: `${updatedTicket.user?.firstName || ""} ${updatedTicket.user?.lastName || ""}`.trim() || "Unknown User",
        userEmail: updatedTicket.user?.email || "Unknown Email",
        createdAt: updatedTicket.createdAt.toISOString(),
        updatedAt: updatedTicket.updatedAt.toISOString(),
        assignedTo: updatedTicket.assignedTo,
        responseCount: updatedTicket.responseCount,
      },
    })
  } catch (error) {
    console.error("Error updating support ticket:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult
    const user = authResult

    // Get ticket info before deletion for logging
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: params.id },
      select: {
        ticketNumber: true,
        title: true,
      }
    })

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
    }

    // Delete ticket (this will cascade to responses due to foreign key constraints)
    await prisma.supportTicket.delete({
      where: { id: params.id }
    })

    // Log activity under user activity logs
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "support_ticket_deleted",
        description: `Support ticket ${ticket.ticketNumber} deleted`,
        metadata: JSON.stringify({
          ticketNumber: ticket.ticketNumber,
          title: ticket.title,
        })
      }
    })

    return NextResponse.json({
      success: true,
      message: "Support ticket deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting support ticket:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }

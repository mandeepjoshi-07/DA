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
        userId: user.id,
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

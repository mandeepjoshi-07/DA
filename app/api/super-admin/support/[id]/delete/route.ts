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

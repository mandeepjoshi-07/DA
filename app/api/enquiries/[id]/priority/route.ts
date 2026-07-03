import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { enquiryPrioritySchema } from "@/lib/validations/enquiry.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const priorityUpdateSchema = z.object({
  priority: enquiryPrioritySchema,
  note: z.string().max(1000).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { priority, note } = priorityUpdateSchema.parse(body)

    const existingEnquiry = await prisma.enquiry.findFirst({
      where: { id, companyId: user.companyId as any },
    })

    if (!existingEnquiry) {
      return NextResponse.json({ success: false, error: "Enquiry not found" }, { status: 404 })
    }

    if (existingEnquiry.status === "converted") {
      return NextResponse.json(
        { success: false, error: "Cannot change priority of a converted enquiry" },
        { status: 400 }
      )
    }

    if (existingEnquiry.priority === priority) {
      return NextResponse.json(
        { success: false, error: "Enquiry already has this priority" },
        { status: 400 }
      )
    }

    const enquiry = await prisma.enquiry.update({
      where: { id },
      data: { priority },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        convertedProject: { select: { id: true, name: true, status: true } },
      },
    })

    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: "enquiry_priority_changed",
      entityType: "enquiry",
      entityId: enquiry.id,
      metadata: {
        enquiryNumber: enquiry.enquiryNumber,
        clientName: enquiry.clientName,
        previousPriority: existingEnquiry.priority,
        newPriority: priority,
        note: note || null,
      } as any,
    })

    return NextResponse.json({ success: true, data: enquiry })
  } catch (error) {
    console.error("Update enquiry priority error:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.message },
        { status: 400 }
      )
    }
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

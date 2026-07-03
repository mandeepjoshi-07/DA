import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { updateEnquirySchema } from "@/lib/validations/enquiry.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const enquiry = await prisma.enquiry.findFirst({
      where: {
        id,
        companyId: user.companyId as any,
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
        convertedProject: {
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true,
          },
        },
      },
    })

    if (!enquiry) {
      return NextResponse.json({ success: false, error: "Enquiry not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: enquiry })
  } catch (error) {
    console.error("Get enquiry error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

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
    const { action, ...data } = body

    if (action === 'update') {
      return await handleUpdate(request, { id, user, data })
    } else if (action === 'delete') {
      return await handleDelete(request, { id, user })
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid action. Must be 'update' or 'delete'" },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error("Process enquiry error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

async function handleUpdate(
  request: NextRequest,
  { id, user, data }: { id: string; user: any; data: any }
) {
  try {
    // Validate the data using the schema
    const validatedData = updateEnquirySchema.parse({ ...data, id });

    // Check if enquiry exists and user has access
    const existingEnquiry = await prisma.enquiry.findFirst({
      where: {
        id,
        companyId: user.companyId as any,
      },
    })

    if (!existingEnquiry) {
      return NextResponse.json({ success: false, error: "Enquiry not found" }, { status: 404 })
    }

    const { id: validatedId, ...updateData } = validatedData

    const enquiry = await prisma.enquiry.update({
      where: { id },
      data: updateData,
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
    })

    // Log activity
    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: "enquiry_updated",
      entityType: "enquiry",
      entityId: enquiry.id,
      metadata: {
        enquiryNumber: enquiry.enquiryNumber,
        clientName: enquiry.clientName,
        status: enquiry.status,
        changes: Object.keys(updateData),
      } as any,
    })

    return NextResponse.json({ success: true, data: enquiry })
  } catch (error) {
    console.error("Update enquiry error:", error)
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ success: false, error: "Validation error", details: error.message }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

async function handleDelete(
  request: NextRequest,
  { id, user }: { id: string; user: any }
) {
  try {
    // Check if enquiry exists and user has access
    const existingEnquiry = await prisma.enquiry.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
    })

    if (!existingEnquiry) {
      return NextResponse.json({ success: false, error: "Enquiry not found" }, { status: 404 })
    }

    // Check if enquiry is already converted to project
    if (existingEnquiry.convertedToProjectId) {
      return NextResponse.json({ 
        success: false, 
        error: "Cannot delete enquiry that has been converted to project" 
      }, { status: 400 })
    }

    await prisma.enquiry.delete({
      where: { id },
    })

    // Log activity
    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: "enquiry_deleted",
      entityType: "enquiry",
      entityId: id,
      metadata: {
        enquiryNumber: existingEnquiry.enquiryNumber,
        clientName: existingEnquiry.clientName,
      } as any,
    })

    return NextResponse.json({ success: true, message: "Enquiry deleted successfully" })
  } catch (error) {
    console.error("Delete enquiry error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

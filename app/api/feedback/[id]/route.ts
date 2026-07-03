import { NextRequest, NextResponse } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const updateFeedbackSchema = z.object({
  status: z.enum(["open", "in-progress", "resolved", "closed"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  adminNotes: z.string().optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Only super admins can update feedback
    const user = await requireSuperAdmin(request)
    if (user instanceof NextResponse) {
      return user // Return the error response from requireSuperAdmin
    }
    
    const body = await request.json()
    const validatedData = updateFeedbackSchema.parse(body)
    
    // Check if feedback exists
    const existingFeedback = await prisma.feedback.findUnique({
      where: { id: params.id }
    })
    
    if (!existingFeedback) {
      return NextResponse.json(
        { success: false, error: "Feedback not found" },
        { status: 404 }
      )
    }
    
    // Prepare update data
    const updateData: any = {
      ...validatedData,
      updatedAt: new Date(),
    }
    
    // If status is being changed to resolved, set resolvedAt
    if (validatedData.status === "resolved" && existingFeedback.status !== "resolved") {
      updateData.resolvedAt = new Date()
    }
    
    // Update feedback
    const updatedFeedback = await prisma.feedback.update({
      where: { id: params.id },
      data: updateData,
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          }
        },
        company: {
          select: {
            name: true,
          }
        }
      }
    })
    
    return NextResponse.json({
      success: true,
      feedback: updatedFeedback,
    })
    
  } catch (error) {
    console.error("Error updating feedback:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid input data", details: error.errors },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: "Failed to update feedback" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Only super admins can delete feedback
    const user = await requireSuperAdmin(request)
    if (user instanceof NextResponse) {
      return user // Return the error response from requireSuperAdmin
    }
    
    // Check if feedback exists
    const existingFeedback = await prisma.feedback.findUnique({
      where: { id: params.id }
    })
    
    if (!existingFeedback) {
      return NextResponse.json(
        { success: false, error: "Feedback not found" },
        { status: 404 }
      )
    }
    
    // Delete feedback
    await prisma.feedback.delete({
      where: { id: params.id }
    })
    
    return NextResponse.json({
      success: true,
      message: "Feedback deleted successfully",
    })
    
  } catch (error) {
    console.error("Error deleting feedback:", error)
    return NextResponse.json(
      { success: false, error: "Failed to delete feedback" },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Only super admins can view individual feedback
    const user = await requireSuperAdmin(request)
    if (user instanceof NextResponse) {
      return user // Return the error response from requireSuperAdmin
    }
    
    const feedback = await prisma.feedback.findUnique({
      where: { id: params.id },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          }
        },
        company: {
          select: {
            name: true,
          }
        }
      }
    })
    
    if (!feedback) {
      return NextResponse.json(
        { success: false, error: "Feedback not found" },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      feedback,
    })
    
  } catch (error) {
    console.error("Error fetching feedback:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch feedback" },
      { status: 500 }
    )
  }
}

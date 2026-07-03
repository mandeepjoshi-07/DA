import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser, requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { z } from "zod"

const feedbackSchema = z.object({
  category: z.enum(["bug", "feature", "improvement", "ui-ux", "performance", "other"]),
  message: z.string().min(10, "Message must be at least 10 characters"),
  userEmail: z.string().email().optional(),
  userName: z.string().optional(),
  imageUrls: z.array(z.string().min(1)).optional(), // Accept any non-empty string instead of strict URL validation
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    const body = await request.json()
    
    // Validate the request body
    console.log('Request body:', JSON.stringify(body, null, 2))
    
    try {
      var validatedData = feedbackSchema.parse(body)
      console.log('Validation successful:', validatedData)
    } catch (validationError) {
      console.error('Validation failed:', validationError)
      throw validationError
    }
    
    // Create feedback record
    const feedback = await prisma.feedback.create({
      data: {
        category: validatedData.category,
        message: validatedData.message,
        userEmail: validatedData.userEmail || user?.email,
        userName: validatedData.userName || `${user?.firstName} ${user?.lastName}`.trim(),
        userId: user?.id,
        companyId: user?.companyId,
        imageUrls: validatedData.imageUrls || [],
        status: "open",
        priority: "medium",
        emailSent: false,
      },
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
    
    // Send email notification (we'll implement this next)
    try {
      // const emailResponse = await fetch(`${process.env.NEXTAUTH_URL}/api/feedback/send-email`, {
      //   method: "POST",
      //   headers: {
      //     "Content-Type": "application/json",
      //   },
      //   body: JSON.stringify({
      //     feedbackId: feedback.id,
      //     category: feedback.category,
      //     message: feedback.message,
      //     userEmail: feedback.userEmail,
      //     userName: feedback.userName,
      //     companyName: feedback.company?.name,
      //     imageUrls: feedback.imageUrls,
      //   }),
      // })
      
      // if (emailResponse.ok) {
      //   // Update feedback to mark email as sent
      //   await prisma.feedback.update({
      //     where: { id: feedback.id },
      //     data: { emailSent: true }
      //   })
      // }
    } catch (emailError) {
      console.error("Failed to send feedback email:", emailError)
      // Don't fail the request if email fails
    }
    
    return NextResponse.json({
      success: true,
      feedback: {
        id: feedback.id,
        category: feedback.category,
        status: feedback.status,
        createdAt: feedback.createdAt,
      }
    })
    
  } catch (error) {
    console.error("Error creating feedback:", error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid input data", details: error.errors },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: "Failed to create feedback" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    // Only super admins can view all feedback
    const user = await requireSuperAdmin(request)
    if (user instanceof NextResponse) {
      return user // Return the error response from requireSuperAdmin
    }
    
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const status = searchParams.get("status")
    const category = searchParams.get("category")
    const priority = searchParams.get("priority")
    
    const offset = (page - 1) * limit
    
    // Build where clause
    const where: any = {}
    if (status) where.status = status
    if (category) where.category = category
    if (priority) where.priority = priority
    
    // Get total count
    const total = await prisma.feedback.count({ where })
    
    // Get feedback with pagination
    const feedback = await prisma.feedback.findMany({
      where,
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
      },
      orderBy: { createdAt: "desc" },
      skip: offset,
      take: limit,
    })
    
    return NextResponse.json({
      success: true,
      feedback,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    })
    
  } catch (error) {
    console.error("Error fetching feedback:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch feedback" },
      { status: 500 }
    )
  }
}

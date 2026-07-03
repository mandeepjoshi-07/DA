import { type NextRequest, NextResponse } from "next/server"
import { findUserByEmail, updateUserLastLogin } from "@/lib/db"
import { verifyPassword, generateToken, createAuthResponse } from "@/lib/auth"
import { NotificationService } from "@/lib/services/notification.service"
import { z } from "zod"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const workerLoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate input
    const validatedData = workerLoginSchema.parse(body)
    const { email, password } = validatedData

    // Find user by email
    const user = await findUserByEmail(email.toLowerCase())
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email or password",
        },
        { status: 401 },
      )
    }


    // Check if user is a worker
    if (user.role !== "worker") {
      return NextResponse.json(
        {
          success: false,
          error: "Access denied. Associate account required.",
        },
        { status: 403 },
      )
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.password)
    if (!isValidPassword) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email or password",
        },
        { status: 401 },
      )
    }
    // Generate JWT token with companyId
    const token = generateToken(user.id, user.role, user.companyId || undefined)

    // Update last login
    await updateUserLastLogin(user.id)

    // Create login notification
    // try {
    //   await NotificationService.createNotification({
    //     companyId: user.companyId!,
    //     userId: user.id,
    //     title: "Worker Login Successfully",
    //     message: `Worker ${user.firstName} ${user.lastName} has logged in to the worker portal.`,
    //     type: "success",
    //     actionUrl: "/workers/dashboard",
    //     metadata: JSON.stringify({
    //       loginTime: new Date().toISOString(),
    //       userAgent: request.headers.get("user-agent")?.substring(0, 100) || "Unknown",
    //       ipAddress: request.headers.get("x-forwarded-for")?.split(',')[0]?.trim() || 
    //                 request.headers.get("x-real-ip") || "Unknown"
    //     })
    //   })
    // } catch (notificationError) {
    //   console.error("Failed to create worker login notification:", notificationError)
    // }

    // Log user activity: worker login
    try {
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "worker_login",
        description: "Associate logged in to worker portal",
        ipAddress:
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          undefined,
        userAgent: request.headers.get("user-agent")?.substring(0, 255) || undefined,
        metadata: JSON.stringify({
          loginTime: new Date().toISOString(),
          portal: "worker"
        }) as any,
      })
    } catch (e) {
      console.error("Failed to log worker login activity:", e)
    }

    // Return success response with token
    return createAuthResponse(token, user)
  } catch (error) {
    console.error("Associate login error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 },
    )
  }
}

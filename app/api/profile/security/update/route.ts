import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { securitySettingsSchema } from "@/lib/validations/profile.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const validatedData = securitySettingsSchema.parse(body)

    const updatedSettings = await prisma.userSecuritySettings.upsert({
      where: { userId: user.id },
      update: {
        twoFactorEnabled: validatedData.twoFactorEnabled,
        sessionTimeout: Number.parseInt(validatedData.sessionTimeout),
        loginAlerts: validatedData.loginAlerts,
      },
      create: {
        userId: user.id,
        twoFactorEnabled: validatedData.twoFactorEnabled,
        sessionTimeout: Number.parseInt(validatedData.sessionTimeout),
        loginAlerts: validatedData.loginAlerts,
      },
    })

    // Log the activity via centralized service
    try {
      const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
      await ActivityLogService.logUserActivity({
        userId: user.id,
        action: "security_settings_updated",
        description: "User updated their security settings",
        ipAddress,
        userAgent,
        metadata: JSON.stringify({
          twoFactorEnabled: updatedSettings.twoFactorEnabled,
          sessionTimeout: updatedSettings.sessionTimeout,
          loginAlerts: updatedSettings.loginAlerts,
        }),
      })
    } catch (e) {
      console.error("Failed to log security settings update activity:", e)
    }

    return NextResponse.json({
      settings: {
        twoFactorEnabled: updatedSettings.twoFactorEnabled,
        sessionTimeout: updatedSettings.sessionTimeout.toString(),
        loginAlerts: updatedSettings.loginAlerts,
      },
    })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error updating security settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

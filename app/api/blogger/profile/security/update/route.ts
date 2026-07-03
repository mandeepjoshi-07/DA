import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { superAdminSecuritySettingsSchema } from "@/lib/validations/super-admin-profile.validation"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role?.toLowerCase() !== "blogger") return NextResponse.json({ error: "Blogger access required" }, { status: 403 })

    const body = await request.json()
    const validatedData = superAdminSecuritySettingsSchema.parse(body)

    // Update security settings
    const updatedSecuritySettings = await prisma.userSecuritySettings.upsert({
      where: { userId: user.id },
      update: {
        twoFactorEnabled: validatedData.twoFactorEnabled,
        sessionTimeout: validatedData.sessionTimeout,
        loginAlerts: validatedData.loginAlerts,
        allowedIPs: validatedData.allowedIPs || null,
      },
      create: {
        userId: user.id,
        twoFactorEnabled: validatedData.twoFactorEnabled,
        sessionTimeout: validatedData.sessionTimeout,
        loginAlerts: validatedData.loginAlerts,
        allowedIPs: validatedData.allowedIPs || null,
      },
    })

    // Update notification settings
    const updatedNotificationSettings = await prisma.userNotificationSettings.upsert({
      where: { userId: user.id },
      update: {
        emailNotifications: validatedData.emailNotifications,
        smsNotifications: validatedData.smsNotifications,
      },
      create: {
        userId: user.id,
        emailNotifications: validatedData.emailNotifications,
        smsNotifications: validatedData.smsNotifications,
        projectUpdates: false,
        invoiceReminders: false,
        maintenanceAlerts: false,
        systemUpdates: true,
        marketingEmails: false,
      },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "blogger_security_settings_updated",
        description: "Blogger updated their security settings",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        twoFactorEnabled: updatedSecuritySettings.twoFactorEnabled,
        emailNotifications: updatedNotificationSettings.emailNotifications,
        smsNotifications: updatedNotificationSettings.smsNotifications,
        loginAlerts: updatedSecuritySettings.loginAlerts,
        sessionTimeout: updatedSecuritySettings.sessionTimeout,
        allowedIPs: updatedSecuritySettings.allowedIPs || "",
      },
    })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error updating blogger security settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}


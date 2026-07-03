import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"
import { superAdminSecuritySettingsSchema } from "@/lib/validations/super-admin-profile.validation"

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperAdmin(request)
    if (authResult instanceof NextResponse) return authResult
    const user = authResult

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
        maintenanceAlerts: true,
        systemUpdates: true,
        marketingEmails: false,
      },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "super_admin_security_settings_updated",
        description: "Super admin updated their security settings",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

    return NextResponse.json({
      settings: {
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
    console.error("Error updating super admin security settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

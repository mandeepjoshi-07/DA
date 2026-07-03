import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { superAdminSecuritySettingsSchema } from "@/lib/validations/super-admin-profile.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role !== "super_admin") return NextResponse.json({ error: "Super admin access required" }, { status: 403 })

    let securitySettings = await prisma.userSecuritySettings.findUnique({
      where: { userId: user.id },
    })

    // Create default settings if they don't exist (more secure defaults for super admin)
    if (!securitySettings) {
      securitySettings = await prisma.userSecuritySettings.create({
        data: {
          userId: user.id,
          twoFactorEnabled: true, // Default to enabled for super admin
          sessionTimeout: 15, // Shorter timeout for super admin
          loginAlerts: true,
          allowedIPs: null,
        },
      })
    }

    // Get notification settings
    let notificationSettings = await prisma.userNotificationSettings.findUnique({
      where: { userId: user.id },
    })

    if (!notificationSettings) {
      notificationSettings = await prisma.userNotificationSettings.create({
        data: {
          userId: user.id,
          emailNotifications: true,
          smsNotifications: true, // Default to enabled for super admin
          projectUpdates: false,
          invoiceReminders: false,
          maintenanceAlerts: true,
          systemUpdates: true,
          marketingEmails: false,
        },
      })
    }

    return NextResponse.json({
      twoFactorEnabled: securitySettings.twoFactorEnabled,
      emailNotifications: notificationSettings.emailNotifications,
      smsNotifications: notificationSettings.smsNotifications,
      loginAlerts: securitySettings.loginAlerts,
      sessionTimeout: securitySettings.sessionTimeout,
      allowedIPs: securitySettings.allowedIPs || "",
    })
  } catch (error) {
    console.error("Error fetching super admin security settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (user.role !== "super_admin") return NextResponse.json({ error: "Super admin access required" }, { status: 403 })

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

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }

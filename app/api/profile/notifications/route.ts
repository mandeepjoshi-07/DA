import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { notificationPreferencesSchema } from "@/lib/validations/profile.validation"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    let notificationSettings = await prisma.userNotificationSettings.findUnique({
      where: { userId: user.id },
    })

    // Create default settings if they don't exist
    if (!notificationSettings) {
      notificationSettings = await prisma.userNotificationSettings.create({
        data: {
          userId: user.id,
          emailNotifications: true,
          smsNotifications: false,
          projectUpdates: true,
          invoiceReminders: true,
          maintenanceAlerts: true,
          systemUpdates: false,
          marketingEmails: false,
        },
      })
    }

    return NextResponse.json({
      emailNotifications: notificationSettings.emailNotifications,
      smsNotifications: notificationSettings.smsNotifications,
      projectUpdates: notificationSettings.projectUpdates,
      invoiceReminders: notificationSettings.invoiceReminders,
      maintenanceAlerts: notificationSettings.maintenanceAlerts,
      systemUpdates: notificationSettings.systemUpdates,
      marketingEmails: notificationSettings.marketingEmails,
    })
  } catch (error) {
    console.error("Error fetching notification preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const validatedData = notificationPreferencesSchema.parse(body)

    const updatedSettings = await prisma.userNotificationSettings.upsert({
      where: { userId: user.id },
      update: validatedData,
      create: {
        userId: user.id,
        ...validatedData,
      },
    })

    // Log the activity
    await prisma.userActivityLog.create({
      data: {
        userId: user.id,
        action: "notification_preferences_updated",
        description: "User updated their notification preferences",
        ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      },
    })

    return NextResponse.json({
      preferences: {
        emailNotifications: updatedSettings.emailNotifications,
        smsNotifications: updatedSettings.smsNotifications,
        projectUpdates: updatedSettings.projectUpdates,
        invoiceReminders: updatedSettings.invoiceReminders,
        maintenanceAlerts: updatedSettings.maintenanceAlerts,
        systemUpdates: updatedSettings.systemUpdates,
        marketingEmails: updatedSettings.marketingEmails,
      },
    })
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation failed", details: error }, { status: 400 })
    }
    console.error("Error updating notification preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }

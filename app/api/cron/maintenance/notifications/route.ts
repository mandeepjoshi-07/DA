import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { NotificationService } from "@/lib/services/notification.service"

// Helper to verify cron key
function verifyCronKey(request: NextRequest): boolean {
  const cronKey = request.headers.get("x-cron-key")
  const expectedKey = process.env.CRON_SECRET
  
  if (!expectedKey) {
    console.error("[maintenance-cron] CRON_SECRET environment variable is not set!")
    return false
  }
  
  if (!cronKey) {
    console.error("[maintenance-cron] x-cron-key header is missing!")
    return false
  }
  
  return cronKey === expectedKey
}

// Get upcoming days threshold from query param or default to 7
function getUpcomingDays(request: NextRequest): number {
  const { searchParams } = new URL(request.url)
  const days = searchParams.get("days")
  return days ? parseInt(days, 10) : 7
}

// Check if notification already exists for today
async function hasNotificationBeenSentToday(
  companyId: string,
  userId: string,
  itemMaintenanceId: string,
  reminderType: "3_days_before" | "same_day"
): Promise<boolean> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const existingNotification = await prisma.notification.findFirst({
    where: {
      companyId,
      userId,
      createdAt: {
        gte: today,
        lt: tomorrow,
      },
      metadata: {
        contains: itemMaintenanceId,
      },
    },
  })

  if (!existingNotification) {
    return false
  }

  // Parse metadata to check reminder type
  try {
    const metadata = existingNotification.metadata
      ? JSON.parse(existingNotification.metadata)
      : null
    
    if (metadata && metadata.itemMaintenanceId === itemMaintenanceId && metadata.reminderType === reminderType) {
      return true
    }
  } catch (e) {
    // If parsing fails, check if metadata contains the itemMaintenanceId
    if (existingNotification.metadata?.includes(itemMaintenanceId)) {
      return true
    }
  }

  return false
}

  // Process ItemMaintenance reminders
async function processItemMaintenanceReminders() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  // Calculate 3 days from today (start of day)
  const threeDaysFromTodayStart = new Date(today)
  threeDaysFromTodayStart.setDate(threeDaysFromTodayStart.getDate() + 3)
  threeDaysFromTodayStart.setHours(0, 0, 0, 0)
  
  const threeDaysFromTodayEnd = new Date(threeDaysFromTodayStart)
  threeDaysFromTodayEnd.setHours(23, 59, 59, 999)
  
  // Today's end
  const todayEnd = new Date(today)
  todayEnd.setHours(23, 59, 59, 999)

  let reminders3DaysBefore = 0
  let remindersSameDay = 0

  // Find ItemMaintenance records starting in 3 days
  const itemMaintenances3DaysBefore = await prisma.itemMaintenance.findMany({
    where: {
      status: {
        in: ["pending", "scheduled"],
      },
      startDate: {
        gte: threeDaysFromTodayStart,
        lte: threeDaysFromTodayEnd,
      },
    },
    include: {
      maintenanceRecord: {
        include: {
          assignedUser: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
              projectManagerId: true,
            },
          },
          company: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })

  // Find ItemMaintenance records starting today
  const itemMaintenancesSameDay = await prisma.itemMaintenance.findMany({
    where: {
      status: {
        in: ["pending", "scheduled"],
      },
      startDate: {
        gte: today,
        lte: todayEnd,
      },
    },
    include: {
      maintenanceRecord: {
        include: {
          assignedUser: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
              projectManagerId: true,
            },
          },
          company: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  })

  // Process 3 days before reminders
  for (const itemMaintenance of itemMaintenances3DaysBefore) {
    try {
      const maintenanceRecord = itemMaintenance.maintenanceRecord
      const recipients: string[] = []

      // Add assigned user
      if (maintenanceRecord.assignedTo) {
        recipients.push(maintenanceRecord.assignedTo)
      }

      // Add project manager if project-based
      if (maintenanceRecord.projectId && maintenanceRecord.project?.projectManagerId) {
        recipients.push(maintenanceRecord.project.projectManagerId)
      }

      // Add company admins/managers
      const admins = await prisma.user.findMany({
        where: {
          companyId: maintenanceRecord.companyId,
          role: {
            in: ["admin", "manager"],
          },
        },
        select: {
          id: true,
        },
      })

      admins.forEach(admin => {
        if (!recipients.includes(admin.id)) {
          recipients.push(admin.id)
        }
      })

      // Send notifications to all recipients
      for (const userId of recipients) {
        // Check if notification already sent today
        const alreadySent = await hasNotificationBeenSentToday(
          maintenanceRecord.companyId,
          userId,
          itemMaintenance.id,
          "3_days_before"
        )

        if (!alreadySent) {
          const result = await NotificationService.createItemMaintenanceReminderNotification(
            maintenanceRecord.companyId,
            userId,
            itemMaintenance.id,
            maintenanceRecord.id,
            itemMaintenance.name,
            itemMaintenance.startDate,
            "3_days_before"
          )

          if (result.success) {
            reminders3DaysBefore++
          }
        }
      }
    } catch (error) {
      console.error(`[maintenance-cron] Error processing 3-days-before reminder for ${itemMaintenance.id}:`, error)
    }
  }

  // Process same-day reminders
  for (const itemMaintenance of itemMaintenancesSameDay) {
    try {
      const maintenanceRecord = itemMaintenance.maintenanceRecord
      const recipients: string[] = []

      // Add assigned user
      if (maintenanceRecord.assignedTo) {
        recipients.push(maintenanceRecord.assignedTo)
      }

      // Add project manager if project-based
      if (maintenanceRecord.projectId && maintenanceRecord.project?.projectManagerId) {
        recipients.push(maintenanceRecord.project.projectManagerId)
      }

      // Add company admins/managers
      const admins = await prisma.user.findMany({
        where: {
          companyId: maintenanceRecord.companyId,
          role: {
            in: ["admin", "manager"],
          },
        },
        select: {
          id: true,
        },
      })

      admins.forEach(admin => {
        if (!recipients.includes(admin.id)) {
          recipients.push(admin.id)
        }
      })

      // Send notifications to all recipients
      for (const userId of recipients) {
        // Check if notification already sent today
        const alreadySent = await hasNotificationBeenSentToday(
          maintenanceRecord.companyId,
          userId,
          itemMaintenance.id,
          "same_day"
        )

        if (!alreadySent) {
          const result = await NotificationService.createItemMaintenanceReminderNotification(
            maintenanceRecord.companyId,
            userId,
            itemMaintenance.id,
            maintenanceRecord.id,
            itemMaintenance.name,
            itemMaintenance.startDate,
            "same_day"
          )

          if (result.success) {
            remindersSameDay++
          }
        }
      }
    } catch (error) {
      console.error(`[maintenance-cron] Error processing same-day reminder for ${itemMaintenance.id}:`, error)
    }
  }

  return {
    reminders3DaysBefore: {
      count: itemMaintenances3DaysBefore.length,
      notificationsSent: reminders3DaysBefore,
    },
    remindersSameDay: {
      count: itemMaintenancesSameDay.length,
      notificationsSent: remindersSameDay,
    },
  }
}

// GET and POST both supported for flexibility
export async function GET(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  try {
    const upcomingDays = getUpcomingDays(request)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const upcomingDate = new Date(today)
    upcomingDate.setDate(upcomingDate.getDate() + upcomingDays)
    
    const overdueDate = new Date(today)
    overdueDate.setDate(overdueDate.getDate() - 1) // Yesterday and earlier

    // Find upcoming maintenance (scheduled within next X days, status = scheduled)
    const upcomingMaintenance = await prisma.maintenanceRecord.findMany({
      where: {
        status: "scheduled",
        scheduledDate: {
          gte: today,
          lte: upcomingDate,
        },
      },
      include: {
        project: {
          select: {
            name: true,
            projectManagerId: true,
          },
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    // Find overdue maintenance (scheduled date < today, status != completed)
    const overdueMaintenance = await prisma.maintenanceRecord.findMany({
      where: {
        status: {
          not: "completed",
        },
        scheduledDate: {
          lt: today,
        },
      },
      include: {
        project: {
          select: {
            name: true,
            projectManagerId: true,
          },
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    let upcomingNotifications = 0
    let overdueNotifications = 0

    // Process ItemMaintenance reminders (3 days before and same day)
    const itemMaintenanceReminderStats = await processItemMaintenanceReminders()

    // Send notifications for upcoming maintenance
    for (const maintenance of upcomingMaintenance) {
      try {
        // Notify assigned worker
        if (maintenance.assignedTo) {
          await NotificationService.createMaintenanceNotification(
            maintenance.companyId,
            maintenance.assignedTo,
            maintenance.id,
            "due",
            maintenance.equipmentName,
            maintenance.scheduledDate ?? undefined
          )
          upcomingNotifications++
        }

        // Notify project manager if project-based
        if (maintenance.projectId && maintenance.project?.projectManagerId) {
          await NotificationService.createMaintenanceNotification(
            maintenance.companyId,
            maintenance.project.projectManagerId,
            maintenance.id,
            "due",
            maintenance.equipmentName,
            maintenance.scheduledDate ?? undefined
          )
        }
      } catch (error) {
        console.error(`[maintenance-cron] Error sending upcoming notification for ${maintenance.id}:`, error)
      }
    }

    // Send notifications for overdue maintenance
    for (const maintenance of overdueMaintenance) {
      try {
        // Notify assigned worker
        if (maintenance.assignedTo) {
          await NotificationService.createMaintenanceNotification(
            maintenance.companyId,
            maintenance.assignedTo,
            maintenance.id,
            "overdue",
            maintenance.equipmentName,
            maintenance.scheduledDate ?? undefined
          )
          overdueNotifications++
        }

        // Notify project manager if project-based
        if (maintenance.projectId && maintenance.project?.projectManagerId) {
          await NotificationService.createMaintenanceNotification(
            maintenance.companyId,
            maintenance.project.projectManagerId,
            maintenance.id,
            "overdue",
            maintenance.equipmentName,
            maintenance.scheduledDate ?? undefined
          )
        }

        // Notify admins/managers
        const admins = await prisma.user.findMany({
          where: {
            companyId: maintenance.companyId,
            role: {
              in: ["admin", "manager"],
            },
          },
          select: {
            id: true,
          },
        })

        for (const admin of admins) {
          await NotificationService.createMaintenanceNotification(
            maintenance.companyId,
            admin.id,
            maintenance.id,
            "overdue",
            maintenance.equipmentName,
            maintenance.scheduledDate ?? undefined
          )
        }
      } catch (error) {
        console.error(`[maintenance-cron] Error sending overdue notification for ${maintenance.id}:`, error)
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${upcomingMaintenance.length} upcoming and ${overdueMaintenance.length} overdue maintenance records. Processed ${itemMaintenanceReminderStats.reminders3DaysBefore.count} 3-days-before and ${itemMaintenanceReminderStats.remindersSameDay.count} same-day ItemMaintenance reminders.`,
      stats: {
        upcoming: {
          count: upcomingMaintenance.length,
          notificationsSent: upcomingNotifications,
        },
        overdue: {
          count: overdueMaintenance.length,
          notificationsSent: overdueNotifications,
        },
        itemMaintenanceReminders: {
          threeDaysBefore: itemMaintenanceReminderStats.reminders3DaysBefore,
          sameDay: itemMaintenanceReminderStats.remindersSameDay,
        },
      },
    })
  } catch (error: any) {
    console.error("[maintenance-cron] notifications error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to process maintenance notifications" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  if (!verifyCronKey(request)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
  }

  // Same logic as GET
  return GET(request)
}



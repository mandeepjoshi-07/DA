import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const createScheduledReportSchema = z.object({
  reportType: z.string(),
  reportName: z.string().min(1),
  frequency: z.enum(["daily", "weekly", "monthly", "quarterly"]),
  scheduleTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/), // HH:MM format
  recipients: z.array(z.string().email()),
  isActive: z.boolean().optional().default(true),
})

function calculateNextRun(frequency: string, scheduleTime: string): Date {
  const now = new Date()
  const [hours, minutes] = scheduleTime.split(":").map(Number)

  let nextRun = new Date()
  nextRun.setHours(hours, minutes, 0, 0)

  switch (frequency) {
    case "daily":
      if (nextRun <= now) {
        nextRun.setDate(nextRun.getDate() + 1)
      }
      break
    case "weekly":
      // Next Monday
      const daysUntilMonday = (8 - nextRun.getDay()) % 7 || 7
      nextRun.setDate(nextRun.getDate() + daysUntilMonday)
      break
    case "monthly":
      // 1st of next month
      nextRun.setMonth(nextRun.getMonth() + 1, 1)
      break
    case "quarterly":
      // Start of next quarter
      const currentQuarter = Math.floor(nextRun.getMonth() / 3)
      const nextQuarterMonth = (currentQuarter + 1) * 3
      nextRun.setMonth(nextQuarterMonth, 1)
      break
  }

  return nextRun
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const scheduledReports = await prisma.scheduledReport.findMany({
      where: { companyId: user.companyId },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      success: true,
      data: scheduledReports.map((report) => ({
        id: report.id,
        reportType: report.reportType,
        reportName: report.reportName,
        frequency: report.frequency,
        scheduleTime: report.scheduleTime,
        recipients: JSON.parse(report.recipients as string),
        isActive: report.isActive,
        lastRunAt: report.lastRunAt?.toISOString() || null,
        nextRunAt: report.nextRunAt?.toISOString() || null,
        createdAt: report.createdAt.toISOString(),
        updatedAt: report.updatedAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error("Get scheduled reports error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createScheduledReportSchema.parse(body)

    const nextRunAt = calculateNextRun(validatedData.frequency, validatedData.scheduleTime)

    const scheduledReport = await prisma.scheduledReport.create({
      data: {
        companyId: user.companyId,
        reportType: validatedData.reportType,
        reportName: validatedData.reportName,
        frequency: validatedData.frequency,
        scheduleTime: validatedData.scheduleTime,
        recipients: JSON.stringify(validatedData.recipients),
        isActive: validatedData.isActive ?? true,
        nextRunAt,
      },
    })

    return NextResponse.json({
      success: true,
      data: {
        id: scheduledReport.id,
        reportType: scheduledReport.reportType,
        reportName: scheduledReport.reportName,
        frequency: scheduledReport.frequency,
        scheduleTime: scheduledReport.scheduleTime,
        recipients: JSON.parse(scheduledReport.recipients as string),
        isActive: scheduledReport.isActive,
        nextRunAt: scheduledReport.nextRunAt?.toISOString() || null,
        createdAt: scheduledReport.createdAt.toISOString(),
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Validation error", details: error.errors }, { status: 400 })
    }
    console.error("Create scheduled report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


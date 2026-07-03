import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const updateScheduledReportSchema = z.object({
  reportType: z.string().optional(),
  reportName: z.string().min(1).optional(),
  frequency: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
  scheduleTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  recipients: z.array(z.string().email()).optional(),
  isActive: z.boolean().optional(),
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
      const daysUntilMonday = (8 - nextRun.getDay()) % 7 || 7
      nextRun.setDate(nextRun.getDate() + daysUntilMonday)
      break
    case "monthly":
      nextRun.setMonth(nextRun.getMonth() + 1, 1)
      break
    case "quarterly":
      const currentQuarter = Math.floor(nextRun.getMonth() / 3)
      const nextQuarterMonth = (currentQuarter + 1) * 3
      nextRun.setMonth(nextQuarterMonth, 1)
      break
  }

  return nextRun
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateScheduledReportSchema.parse(body)

    // Check if report exists and belongs to user's company
    const existingReport = await prisma.scheduledReport.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId,
      },
    })

    if (!existingReport) {
      return NextResponse.json({ success: false, error: "Scheduled report not found" }, { status: 404 })
    }

    // Calculate next run if frequency or schedule time changed
    let nextRunAt = existingReport.nextRunAt
    if (validatedData.frequency || validatedData.scheduleTime) {
      const frequency = validatedData.frequency || existingReport.frequency
      const scheduleTime = validatedData.scheduleTime || existingReport.scheduleTime
      nextRunAt = calculateNextRun(frequency, scheduleTime)
    }

    const updateData: any = { ...validatedData }
    if (validatedData.recipients) {
      updateData.recipients = JSON.stringify(validatedData.recipients)
    }
    if (nextRunAt) {
      updateData.nextRunAt = nextRunAt
    }

    const updatedReport = await prisma.scheduledReport.update({
      where: { id: params.id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      data: {
        id: updatedReport.id,
        reportType: updatedReport.reportType,
        reportName: updatedReport.reportName,
        frequency: updatedReport.frequency,
        scheduleTime: updatedReport.scheduleTime,
        recipients: JSON.parse(updatedReport.recipients as string),
        isActive: updatedReport.isActive,
        lastRunAt: updatedReport.lastRunAt?.toISOString() || null,
        nextRunAt: updatedReport.nextRunAt?.toISOString() || null,
        updatedAt: updatedReport.updatedAt.toISOString(),
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: "Validation error", details: error.errors }, { status: 400 })
    }
    console.error("Update scheduled report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if report exists and belongs to user's company
    const existingReport = await prisma.scheduledReport.findFirst({
      where: {
        id: params.id,
        companyId: user.companyId,
      },
    })

    if (!existingReport) {
      return NextResponse.json({ success: false, error: "Scheduled report not found" }, { status: 404 })
    }

    await prisma.scheduledReport.delete({
      where: { id: params.id },
    })

    return NextResponse.json({
      success: true,
      message: "Scheduled report deleted successfully",
    })
  } catch (error) {
    console.error("Delete scheduled report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


// Server-compat: alias PUT as POST for proxies that block PUT
export { PUT as POST }

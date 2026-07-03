import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { ActivityLogService } from "@/lib/services/activity-log.service"

const ALLOWED_PRIORITIES = ["low", "medium", "high", "urgent"] as const

const bodySchema = z.object({
  priority: z.enum(ALLOWED_PRIORITIES),
  note: z.string().max(1000).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { priority, note } = bodySchema.parse(body)

    // Scope strictly to this user's company.
    const existing = await prisma.project.findFirst({
      where: { id, companyId: user.companyId },
      select: { id: true, priority: true, name: true, projectManagerId: true, createdById: true },
    })

    if (!existing) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Permission: creator, project manager, or admin can change priority.
    const isCreator = existing.createdById === user.id
    const isManager = existing.projectManagerId === user.id
    const isAdmin = ["admin", "super_admin", "hr_admin"].includes(user.role)
    if (!isCreator && !isManager && !isAdmin) {
      return NextResponse.json(
        { success: false, error: "You do not have permission to change this project's priority" },
        { status: 403 }
      )
    }

    if (existing.priority === priority) {
      return NextResponse.json(
        { success: false, error: "Project already has this priority" },
        { status: 400 }
      )
    }

    const updated = await prisma.project.update({
      where: { id },
      data: { priority },
      select: { id: true, name: true, priority: true, status: true },
    })

    try {
      await ActivityLogService.logActivity({
        userId: user.id,
        companyId: user.companyId,
        action: "project_priority_changed",
        entityType: "project",
        entityId: updated.id,
        metadata: {
          name: updated.name,
          previousPriority: existing.priority,
          newPriority: priority,
          note: note || null,
        } as any,
      })
    } catch (e) {
      // activity log is best-effort
      console.error("project_priority_changed activity log failed:", e)
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("Project priority update error:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.message },
        { status: 400 }
      )
    }
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to update priority"
            : error?.message || "Failed to update priority",
      },
      { status: 500 }
    )
  }
}

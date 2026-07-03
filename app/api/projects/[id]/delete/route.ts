import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { Prisma } from "@prisma/client"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Check if project exists and belongs to user's company
    const existingProject = await prisma.project.findFirst({
      where: {
        id: id,
        companyId: user.companyId as any,
      },
    })

    if (!existingProject) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Disable foreign key checks before deletion
    await prisma.$executeRawUnsafe(`SET FOREIGN_KEY_CHECKS = 0`)

    try {
      // Delete all related records that don't have cascade delete before deleting the project
      // Using Promise.all for parallel deletion for better performance
      await Promise.all([
        // Delete WorkLogs (no cascade)
        prisma.workLog.deleteMany({
          where: { projectId: id },
        }),
        // Delete Invoices (no cascade) - invoices will cascade delete related payments
        prisma.invoice.deleteMany({
          where: { projectId: id },
        }),
        // Delete HvacCalculations (no cascade)
        prisma.hvacCalculation.deleteMany({
          where: { projectId: id },
        }),
        // Delete MaintenanceRecords (no cascade)
        prisma.maintenanceRecord.deleteMany({
          where: { projectId: id },
        }),
        // Update Enquiry to remove project reference (no cascade)
        prisma.enquiry.updateMany({
          where: { convertedToProjectId: id },
          data: { convertedToProjectId: null },
        }),
      ])

      // Delete project (cascade will handle: ActivityLog, Task, WorkflowStage, WorkSession, 
      // DuctProject, ProjectFile, ProjectInventoryItem)
      await prisma.project.delete({
        where: { id: id },
      })
    } finally {
      // Re-enable foreign key checks after deletion
      await prisma.$executeRawUnsafe(`SET FOREIGN_KEY_CHECKS = 1`)
    }

    // Send notifications about the project deletion
    try {
      await NotificationHelper.notifyProjectAction(
        {
          companyId: user.companyId!,
          userId: user.id,
          userRole: user.role,
        },
        existingProject.id,
        existingProject.name,
        "deleted",
        true // Notify team members
      )
    } catch (notificationError) {
      console.error("Error sending project deletion notifications:", notificationError)
      // Don't fail the request if notifications fail
    }

    return NextResponse.json({
      success: true,
      message: "Project deleted successfully",
    })
  } catch (error) {
    console.error("Delete project error:", error)

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Cannot delete project because it has related records (tasks, stages, invoices, etc.). Remove or reassign related items first.",
          },
          { status: 409 },
        )
      }
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

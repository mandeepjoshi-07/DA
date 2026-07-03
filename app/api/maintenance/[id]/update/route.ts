import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { z } from "zod"
import { updateMaintenanceSchema } from "@/lib/validations/maintenance.validation"
import { calculateNextMaintenanceDate } from "@/lib/utils/maintenance-scheduler"
import { logMaintenanceHistory } from "@/lib/services/maintenance-history.service"
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format"

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getAuthenticatedUser(request)
    const { id } = await params;
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Parse JSON body with error handling
    let body: any
    try {
      const text = await request.text()
      if (!text || text.trim() === "") {
        return NextResponse.json(
          { success: false, error: "Request body is empty" },
          { status: 400 }
        )
      }
      body = JSON.parse(text)
    } catch (parseError) {
      console.error("JSON parse error:", parseError)
      return NextResponse.json(
        { success: false, error: "Invalid JSON in request body" },
        { status: 400 }
      )
    }

    const validatedData = updateMaintenanceSchema.parse(body)

    // Check if maintenance record exists and belongs to user's company
    const existingMaintenance = await prisma.maintenanceRecord.findFirst({
      where: {
        id: id as any,
        companyId: user.companyId!,
      },
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          }
        }
      },
    })

    if (!existingMaintenance) {
      return NextResponse.json(
        { success: false, error: "Maintenance record not found" },
        { status: 404 }
      )
    }

    // Prepare update data
    const updateData: any = {}
    
    // Map fields that need transformation
    if (validatedData.title !== undefined) updateData.title = validatedData.title
    if (validatedData.description !== undefined) updateData.description = validatedData.description
    if (validatedData.equipmentName !== undefined) updateData.equipmentName = validatedData.equipmentName
    if (validatedData.equipmentLocation !== undefined) updateData.equipmentLocation = validatedData.equipmentLocation
    if (validatedData.type !== undefined) updateData.type = validatedData.type
    if (validatedData.priority !== undefined) updateData.priority = validatedData.priority
    if (validatedData.projectId !== undefined) updateData.projectId = validatedData.projectId || null
    if (validatedData.assignedTo !== undefined) updateData.assignedTo = validatedData.assignedTo || null
    if (validatedData.estimatedDuration !== undefined) updateData.estimatedDuration = validatedData.estimatedDuration
    if (validatedData.actualDuration !== undefined) updateData.actualDuration = validatedData.actualDuration
    if (validatedData.notes !== undefined) updateData.notes = validatedData.notes
    if (validatedData.completionNotes !== undefined) updateData.completionNotes = validatedData.completionNotes
    if (validatedData.cost !== undefined) updateData.cost = validatedData.cost
    if (validatedData.partsUsed !== undefined) updateData.partsUsed = validatedData.partsUsed as any
    
    // Handle status and scheduledDate
    // If scheduledDate is provided and status is pending, automatically change to scheduled
    if (validatedData.scheduledDate !== undefined) {
      updateData.scheduledDate = validatedData.scheduledDate ? new Date(validatedData.scheduledDate) : null
      // If status is pending and scheduledDate is set, automatically change to scheduled
      if (validatedData.scheduledDate && (existingMaintenance.status as string) === "pending" && (!validatedData.status || (validatedData.status as string) === "pending")) {
        updateData.status = "scheduled"
      }
    }
    
    // Handle status update (if explicitly provided)
    if (validatedData.status !== undefined) {
      updateData.status = validatedData.status
    }
    if (validatedData.startDate !== undefined) {
      updateData.startDate = validatedData.startDate ? new Date(validatedData.startDate) : null
    }
    if (validatedData.completedDate !== undefined) {
      updateData.completedDate = validatedData.completedDate ? new Date(validatedData.completedDate) : null
    }
    
    // Handle maintenanceTemplateId
    if (validatedData.maintenanceTemplateId !== undefined) {
      updateData.maintenanceTemplateId = validatedData.maintenanceTemplateId || null
    }
    
    // Handle tasks - need to use raw SQL for JSON field
    let tasksToUpdate: any = null
    if (validatedData.tasks !== undefined) {
      if (validatedData.tasks && Array.isArray(validatedData.tasks) && validatedData.tasks.length > 0) {
        // Tasks now use dueDate and status instead of startDate/endDate/noEndDate
        tasksToUpdate = validatedData.tasks
      } else {
        tasksToUpdate = null
      }
    }

    // Track status changes for notifications
    const statusChanged = validatedData.status && updateData.status !== existingMaintenance.status
    const isStarting = statusChanged && (updateData.status === "in_progress") && (existingMaintenance.status === "scheduled" || existingMaintenance.status === "pending")
    const isCompleting = statusChanged && updateData.status === "completed"

    // Auto-set start date if status changes to in_progress
    if (updateData.status === "in_progress" && !existingMaintenance.startDate) {
      updateData.startDate = new Date()
    }

    // Auto-set completed date if status changes to completed
    if (updateData.status === "completed" && !existingMaintenance.completedDate) {
      updateData.completedDate = new Date()
    }

    // Update other fields using Prisma first
    const updatedMaintenance = await prisma.maintenanceRecord.update({
      where: { id: id as any },
      data: updateData,
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          }
        }
      },
    })
    
    // If tasks need to be updated, use raw SQL for JSON field (after main update)
    if (tasksToUpdate !== null) {
      const tasksJson = JSON.stringify(tasksToUpdate)
      const escapedJson = tasksJson.replace(/'/g, "''")
      await prisma.$executeRawUnsafe(
        `UPDATE maintenance_records SET tasks = '${escapedJson}' WHERE id = '${id}'`
      )
    }

    // Handle ItemMaintenances CRUD operations
    if (validatedData.itemMaintenances !== undefined) {
      const itemMaintenances = validatedData.itemMaintenances

      // Get existing ItemMaintenances
      const existingItemMaintenances = await prisma.itemMaintenance.findMany({
        where: {
          maintenanceRecordId: id as any,
          companyId: user.companyId!,
        },
      })

      // Create a map of existing IDs
      const existingIds = new Set(existingItemMaintenances.map((im) => im.id))

      // Process each ItemMaintenance in the request
      for (const itemMaintenance of itemMaintenances) {
        if (itemMaintenance.id && existingIds.has(itemMaintenance.id)) {
          // Update existing ItemMaintenance
          const tasksJson = itemMaintenance.tasks
            ? JSON.stringify(itemMaintenance.tasks)
            : null

          await prisma.itemMaintenance.update({
            where: { id: itemMaintenance.id },
            data: {
              name: itemMaintenance.name,
              startDate: new Date(itemMaintenance.startDate),
              endDate: itemMaintenance.endDate ? new Date(itemMaintenance.endDate) : null,
              noEndDate: itemMaintenance.noEndDate,
              tasks: tasksJson ? JSON.parse(tasksJson) : null,
              status: itemMaintenance.status,
              priority: itemMaintenance.priority || null,
              notes: itemMaintenance.notes || null,
            },
          })
          existingIds.delete(itemMaintenance.id)
        } else {
          // Create new ItemMaintenance
          const tasksJson = itemMaintenance.tasks
            ? JSON.stringify(itemMaintenance.tasks)
            : null

          await prisma.itemMaintenance.create({
            data: {
              name: itemMaintenance.name,
              startDate: new Date(itemMaintenance.startDate),
              endDate: itemMaintenance.endDate ? new Date(itemMaintenance.endDate) : null,
              noEndDate: itemMaintenance.noEndDate,
              tasks: tasksJson ? JSON.parse(tasksJson) : null,
              status: itemMaintenance.status,
              priority: itemMaintenance.priority || null,
              notes: itemMaintenance.notes || null,
              maintenanceRecordId: id as any,
              companyId: user.companyId!,
            },
          })
        }
      }

      // Delete ItemMaintenances that are no longer in the request
      // Only delete if there are IDs to delete
      if (existingIds.size > 0) {
        // Use deleteMany with a filter to safely delete only existing records
        await prisma.itemMaintenance.deleteMany({
          where: {
            id: { in: Array.from(existingIds) },
            maintenanceRecordId: id as any,
            companyId: user.companyId!,
          },
        })
      }
    }
    
    // Fetch the complete updated record to ensure tasks and itemMaintenances are included in response
    const finalMaintenance = await prisma.maintenanceRecord.findFirst({
      where: { id: id as any },
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          }
        },
        itemMaintenances: {
          orderBy: {
            startDate: "asc",
          },
        },
      },
    })

    // Log history events
    const performedByName = `${user.firstName} ${user.lastName}`.trim()

    if (statusChanged) {
      await logMaintenanceHistory({
        maintenanceRecordId: id,
        companyId: user.companyId!,
        event: updateData.status === "completed" ? "completed"
             : updateData.status === "cancelled" ? "cancelled"
             : "status_changed",
        fromStatus: existingMaintenance.status,
        toStatus: updateData.status,
        performedById: user.id,
        performedByName,
      })
    }

    // Log re-assignment (assignedTo changed)
    if (
      validatedData.assignedTo !== undefined &&
      validatedData.assignedTo !== existingMaintenance.assignedTo
    ) {
      await logMaintenanceHistory({
        maintenanceRecordId: id,
        companyId: user.companyId!,
        event: "assigned",
        performedById: user.id,
        performedByName,
        metadata: {
          oldAssigneeId: existingMaintenance.assignedTo,
          oldAssigneeName: existingMaintenance.assignedUser
            ? `${existingMaintenance.assignedUser.firstName} ${existingMaintenance.assignedUser.lastName}`.trim()
            : null,
          newAssigneeId: validatedData.assignedTo || null,
        },
      })

      // Send notification to each newly assigned worker (supports comma-separated multiple)
      if (validatedData.assignedTo && validatedData.assignedTo !== existingMaintenance.assignedTo) {
        try {
          const prevIds = existingMaintenance.assignedTo
            ? existingMaintenance.assignedTo.split(",").map((s: string) => s.trim())
            : []
          const newIds = validatedData.assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
          const trulyNewIds = newIds.filter(uid => !prevIds.includes(uid))
          await Promise.all(
            trulyNewIds.map(uid =>
              NotificationHelper.notifyMaintenanceAction(
                { companyId: user.companyId!, userId: user.id, userRole: user.role },
                id,
                finalMaintenance!.equipmentName,
                "scheduled",
                finalMaintenance!.scheduledDate ?? undefined,
                uid
              )
            )
          )
        } catch (err) {
          console.error("Error sending assignment notification:", err)
        }
      }
    }

    // Send notifications for status changes
    try {
      if (isStarting) {
        // Notify when maintenance is started
        await NotificationHelper.notifyMaintenanceAction(
          {
            companyId: user.companyId!,
            userId: user.id,
            userRole: user.role,
          },
          finalMaintenance!.id,
          finalMaintenance!.equipmentName,
          "started",
          finalMaintenance!.startDate ?? finalMaintenance!.scheduledDate ?? undefined,
          finalMaintenance!.assignedTo || undefined
        )
      }

      if (isCompleting) {
        // Notify when maintenance is completed
        await NotificationHelper.notifyMaintenanceAction(
          {
            companyId: user.companyId!,
            userId: user.id,
            userRole: user.role,
          },
          finalMaintenance!.id,
          finalMaintenance!.equipmentName,
          "completed",
          finalMaintenance!.completedDate || new Date(),
          finalMaintenance!.assignedTo || undefined
        )
      }
    } catch (notificationError) {
      console.error("Error sending maintenance status change notifications:", notificationError)
    }

    // Auto-schedule the next maintenance record when this one is completed
    if (isCompleting && finalMaintenance?.maintenanceTemplateId && finalMaintenance?.inventoryItemId) {
      try {
        const template = await prisma.maintenanceTemplate.findUnique({
          where: { id: finalMaintenance.maintenanceTemplateId as string },
        })
        if (template) {
          const baseDate = finalMaintenance.scheduledDate || new Date()
          const nextDate = calculateNextMaintenanceDate(
            template.frequency,
            (template as any).frequencyDays ?? null,
            baseDate
          )

          // Copy tasks from template for the new record
          const nextTasks = (() => {
            if (!(template as any).tasks) return null
            try {
              const raw = JSON.parse((template as any).tasks as string)
              const taskList = Array.isArray(raw) ? raw : [raw]
              if (taskList.length === 0) return null
              const cat = (template as any).category || "General"
              return taskList.map((t: any) => ({
                name: typeof t === "string" ? t : (t.name || String(t)),
                category: cat,
                status: "pending",
                assignedTo: null,
              }))
            } catch {
              return null
            }
          })()

          await prisma.maintenanceRecord.create({
            data: {
              title: finalMaintenance.title,
              description: finalMaintenance.description,
              equipmentName: finalMaintenance.equipmentName,
              equipmentLocation: finalMaintenance.equipmentLocation,
              type: finalMaintenance.type,
              status: "scheduled",
              priority: finalMaintenance.priority,
              scheduledDate: nextDate,
              estimatedDuration: finalMaintenance.estimatedDuration,
              notes: `Auto-scheduled: next service after completion on ${formatDateServer(new Date(), await getCompanyDateFormat(user.companyId!))}.`,
              tasks: nextTasks ? JSON.parse(JSON.stringify(nextTasks)) : null,
              companyId: user.companyId!,
              projectId: finalMaintenance.projectId,
              assignedTo: finalMaintenance.assignedTo,
              createdBy: user.id,
              inventoryItemId: finalMaintenance.inventoryItemId,
              maintenanceTemplateId: finalMaintenance.maintenanceTemplateId,
            } as any,
          })
          console.log(`[Maintenance] Next record auto-created for "${finalMaintenance.equipmentName}", due: ${nextDate.toISOString()}`)
        }
      } catch (scheduleError) {
        console.error("[Maintenance] Failed to auto-create next record:", scheduleError)
        // Don't fail the completion request
      }
    }

    return NextResponse.json({
      success: true,
      data: finalMaintenance,
      message: "Maintenance record updated successfully",
    })
  } catch (error) {
    console.error("Update maintenance error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.issues[0].message },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

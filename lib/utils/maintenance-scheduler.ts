import { prisma } from "@/lib/db"

export interface MaintenanceTemplate {
  id: string
  name: string
  description?: string | null
  frequency: string
  frequencyDays?: number | null
  tasks?: string | null
  estimatedDuration?: number | null
  priority: string
  type: string
  category?: string | null
}

export interface InventoryItem {
  id: string
  name: string
  location?: string | null
  category?: string | null
}

export interface Project {
  id: string
  name: string
  clientName?: string | null
}

/**
 * Calculate the next maintenance date based on frequency
 */
export function calculateNextMaintenanceDate(
  frequency: string,
  frequencyDays?: number | null,
  startDate: Date = new Date()
): Date {
  const nextDate = new Date(startDate)

  switch (frequency) {
    case "daily":
      nextDate.setDate(nextDate.getDate() + 1)
      break
    case "weekly":
      nextDate.setDate(nextDate.getDate() + 7)
      break
    case "monthly":
      nextDate.setMonth(nextDate.getMonth() + 1)
      break
    case "quarterly":
      nextDate.setMonth(nextDate.getMonth() + 3)
      break
    case "yearly":
      nextDate.setFullYear(nextDate.getFullYear() + 1)
      break
    case "custom":
      if (frequencyDays && frequencyDays > 0) {
        nextDate.setDate(nextDate.getDate() + frequencyDays)
      } else {
        // Default to 30 days if custom frequency days not specified
        nextDate.setDate(nextDate.getDate() + 30)
      }
      break
    default:
      // Default to monthly if frequency not recognized
      nextDate.setMonth(nextDate.getMonth() + 1)
  }

  return nextDate
}

/**
 * Generate maintenance records from a template when an inventory item is added to a project
 */
export async function generateMaintenanceRecords(
  template: MaintenanceTemplate,
  inventoryItem: InventoryItem,
  project: Project,
  projectInventoryItemId: string,
  companyId: string,
  createdBy: string
) {
  try {
    // Calculate the initial scheduled date (next maintenance based on template frequency)
    const scheduledDate = calculateNextMaintenanceDate(
      template.frequency,
      template.frequencyDays || null,
      new Date()
    )

    // Create the maintenance record title
    const title = `Maintenance: ${inventoryItem.name} - ${template.name}`

    // Parse tasks from template and convert to maintenance task format
    // Get category from template or inventory item
    const category = template.category || inventoryItem.category || "General"
    
    let tasks = null
    if (template.tasks) {
      try {
        const templateTasks = JSON.parse(template.tasks)
        if (Array.isArray(templateTasks) && templateTasks.length > 0) {
          // Convert string array to maintenance task format with category
          tasks = templateTasks.map((taskName: string) => ({
            name: taskName,
            category: category,
            assignedTo: undefined,
            startDate: undefined,
            endDate: undefined,
            noEndDate: false,
          }))
        } else if (typeof templateTasks === "string") {
          tasks = [{
            name: templateTasks,
            category: category,
            assignedTo: undefined,
            startDate: undefined,
            endDate: undefined,
            noEndDate: false,
          }]
        }
      } catch (e) {
        // If tasks is not valid JSON, treat it as plain text
        tasks = [{
          name: template.tasks,
          category: category,
          assignedTo: undefined,
          startDate: undefined,
          endDate: undefined,
          noEndDate: false,
        }]
      }
    }

    // Create the maintenance record
    const maintenanceRecord = await prisma.maintenanceRecord.create({
      data: {
        title,
        description: template.description || null,
        equipmentName: inventoryItem.name,
        equipmentLocation: inventoryItem.location || project.clientName || null,
        type: template.type,
        status: "scheduled",
        priority: template.priority,
        scheduledDate,
        estimatedDuration: template.estimatedDuration || null,
        notes: `Auto-generated from maintenance template "${template.name}" for inventory item "${inventoryItem.name}" in project "${project.name}"`,
        tasks: tasks ? JSON.parse(JSON.stringify(tasks)) : null,
        companyId,
        projectId: project.id,
        createdBy,
        inventoryItemId: inventoryItem.id,
        maintenanceTemplateId: template.id,
      } as any,
    })

    return maintenanceRecord
  } catch (error) {
    console.error("Error generating maintenance record:", error)
    throw error
  }
}

/**
 * Create maintenance records and workflow tasks for stock out items
 * Creates one maintenance record per item (based on quantity)
 */
export async function createMaintenanceTasksAndRecords(
  stockOutItems: Array<{ inventoryId: string; itemName: string; quantity: number; stockOutItemId?: string }>,
  project: { id: string; name: string; clientName?: string | null } | null,
  maintenanceSchedulingStageId: string | null,
  companyId: string,
  createdBy: string
) {
  const maintenanceRecords: any[] = []
  const workflowTasks: any[] = []
  const warnings: string[] = []
  const errors: string[] = []

  try {
    console.log(`[Maintenance Scheduler] Processing ${stockOutItems.length} items for maintenance creation`)

    // Process each stock out item
    for (const stockOutItem of stockOutItems) {
      if (!stockOutItem.inventoryId) {
        const warning = `Skipping item "${stockOutItem.itemName}": inventoryId is null`
        console.warn(`[Maintenance Scheduler] ${warning}`)
        warnings.push(warning)
        continue
      }

      try {
        // Get the Inventory record
        const inventory = await prisma.inventory.findFirst({
          where: {
            id: stockOutItem.inventoryId,
            companyId,
          },
          include: {
            inventoryItem: {
              include: {
                maintenanceTemplate: true,
              },
            },
          },
        })

        if (!inventory) {
          const warning = `Inventory record not found for ID: ${stockOutItem.inventoryId} (Item: ${stockOutItem.itemName})`
          console.warn(`[Maintenance Scheduler] ${warning}`)
          warnings.push(warning)
          continue
        }

        if (!inventory.inventoryItem) {
          const warning = `Inventory item not found for inventory ID: ${stockOutItem.inventoryId} (Item: ${stockOutItem.itemName})`
          console.warn(`[Maintenance Scheduler] ${warning}`)
          warnings.push(warning)
          continue
        }

        // Returnable items never get maintenance records
        if (inventory.inventoryItem.category === "Returnable") {
          console.log(`[Maintenance Scheduler] Skipping Returnable item: ${inventory.inventoryItem.name}`)
          continue
        }

        if (!inventory.inventoryItem.maintenanceTemplate) {
          const warning = `No maintenance template found for inventory item "${inventory.inventoryItem.name}" (ID: ${inventory.inventoryItem.id}). Skipping maintenance creation.`
          console.log(`[Maintenance Scheduler] ${warning}`)
          warnings.push(warning)
          continue
        }

        const inventoryItem = inventory.inventoryItem
        const template = inventory.inventoryItem.maintenanceTemplate

        console.log(`[Maintenance Scheduler] Creating maintenance for "${inventoryItem.name}" with template "${template.name}"`)

        const title = `Maintenance: ${inventoryItem.name} - ${template.name}`

        const category = template.category || inventoryItem.category || "General"

        // Auto-schedule: calculate next maintenance date from template frequency
        const scheduledDate = calculateNextMaintenanceDate(
          template.frequency,
          template.frequencyDays || null,
          new Date()
        )

        // Parse tasks from template so the record has a checklist ready
        const parsedTasks = (() => {
          if (!template.tasks) return null
          try {
            const raw = JSON.parse(template.tasks as string)
            const taskList = Array.isArray(raw) ? raw : (typeof raw === "string" ? [raw] : [])
            if (taskList.length === 0) return null
            return taskList.map((t: any) => ({
              name: typeof t === "string" ? t : (t.name || String(t)),
              category,
              status: "pending",
              assignedTo: null,
            }))
          } catch {
            return [{ name: String(template.tasks), category, status: "pending", assignedTo: null }]
          }
        })()

        const maintenanceRecord = await prisma.maintenanceRecord.create({
          data: {
            title,
            description: template.description || null,
            equipmentName: inventoryItem.name,
            equipmentLocation: inventoryItem.location || (project?.clientName || null),
            type: template.type,
            status: "scheduled",
            priority: template.priority,
            scheduledDate,
            estimatedDuration: template.estimatedDuration || null,
            notes: project
              ? `Auto-generated from maintenance template "${template.name}" for inventory item "${inventoryItem.name}" in project "${project.name}" after stock out. Category: ${category}.`
              : `Auto-generated from maintenance template "${template.name}" for inventory item "${inventoryItem.name}" after stock out. Category: ${category}.`,
            tasks: parsedTasks ? JSON.parse(JSON.stringify(parsedTasks)) : null,
            companyId,
            projectId: project?.id || null,
            createdBy,
            inventoryItemId: inventoryItem.id || null,
            maintenanceTemplateId: template.id || null,
            stockOutItemId: stockOutItem.stockOutItemId || null,
          } as any,
        })

        maintenanceRecords.push(maintenanceRecord)
        console.log(`[Maintenance Scheduler] Created maintenance record: ${maintenanceRecord.id}`)

        // Create workflow tasks in Maintenance Scheduling stage (only if stage ID is provided)
        const taskList: string[] = []
        if (maintenanceSchedulingStageId && taskList.length > 0) {
          // Create individual tasks for each maintenance task
          for (let i = 0; i < taskList.length; i++) {
            const task = taskList[i]
            const workflowTask = await prisma.workflowTask.create({
              data: {
                stageId: maintenanceSchedulingStageId,
                companyId,
                title: `${inventoryItem.name} - ${template.name}: ${task}`,
                name: `${inventoryItem.name} - ${template.name}: ${task}`,
                description: `Maintenance task for ${inventoryItem.name} based on template "${template.name}".\n\nTask: ${task}\n\nMaintenance Record ID: ${maintenanceRecord.id}`,
                status: "pending",
                priority: template.priority,
                order: i + 1,
                createdById: createdBy,
                dueDate: scheduledDate,
              },
            })
            workflowTasks.push(workflowTask)
          }
          console.log(`[Maintenance Scheduler] Created ${taskList.length} workflow tasks for "${inventoryItem.name}"`)
        } else if (maintenanceSchedulingStageId) {
          // If no specific tasks, create a single workflow task for the maintenance record
          const workflowTask = await prisma.workflowTask.create({
            data: {
              stageId: maintenanceSchedulingStageId,
              companyId,
              title: `Maintenance: ${inventoryItem.name} - ${template.name}`,
              name: `Maintenance: ${inventoryItem.name} - ${template.name}`,
              description: `Schedule and perform maintenance for ${inventoryItem.name} based on template "${template.name}".\n\n${template.description || ""}\n\nMaintenance Record ID: ${maintenanceRecord.id}`,
              status: "pending",
              priority: template.priority,
              order: 1,
              createdById: createdBy,
              dueDate: scheduledDate,
            },
          })
          workflowTasks.push(workflowTask)
          console.log(`[Maintenance Scheduler] Created 1 workflow task for "${inventoryItem.name}"`)
        } else {
          console.log(`[Maintenance Scheduler] Skipping workflow task creation (no stage ID provided)`)
        }
      } catch (itemError: any) {
        const errorMsg = `Error processing item "${stockOutItem.itemName}" (inventoryId: ${stockOutItem.inventoryId}): ${itemError?.message || String(itemError)}`
        console.error(`[Maintenance Scheduler] ${errorMsg}`, itemError)
        errors.push(errorMsg)
        // Continue processing other items even if one fails
      }
    }

    console.log(`[Maintenance Scheduler] Completed: ${maintenanceRecords.length} maintenance records, ${workflowTasks.length} workflow tasks created`)
    if (warnings.length > 0) {
      console.log(`[Maintenance Scheduler] ${warnings.length} warnings occurred`)
    }
    if (errors.length > 0) {
      console.error(`[Maintenance Scheduler] ${errors.length} errors occurred`)
    }

    return {
      maintenanceRecords,
      workflowTasks,
      warnings: warnings.length > 0 ? warnings : undefined,
      errors: errors.length > 0 ? errors : undefined,
    }
  } catch (error: any) {
    const errorMsg = `Fatal error creating maintenance tasks and records: ${error?.message || String(error)}`
    console.error(`[Maintenance Scheduler] ${errorMsg}`, error)
    // Don't throw - allow stock out creation to succeed even if maintenance creation fails
    return {
      maintenanceRecords: [],
      workflowTasks: [],
      warnings,
      errors: [...errors, errorMsg],
    }
  }
}


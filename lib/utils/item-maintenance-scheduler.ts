import { prisma } from "@/lib/db"

export interface ItemMaintenanceSchedule {
  name: string
  startDate: Date
  endDate: Date | null
  noEndDate: boolean
  tasks: any[] | null
  status: string
  priority?: string | null
  notes?: string | null
}

/**
 * Calculate ItemMaintenance schedules based on template frequency and date range
 */
export function calculateItemMaintenanceSchedules(
  templateName: string,
  frequency: string,
  frequencyDays: number | null,
  startDate: Date,
  endDate: Date | null,
  noEndDate: boolean = false,
  templateTasks: any[] | null = null
): ItemMaintenanceSchedule[] {
  const schedules: ItemMaintenanceSchedule[] = []

  // If no end date, use 5 years from start
  let effectiveEnd = endDate ? new Date(endDate) : null
  if (noEndDate || !effectiveEnd) {
    effectiveEnd = new Date(startDate)
    effectiveEnd.setFullYear(effectiveEnd.getFullYear() + 5)
  }

  const currentStart = new Date(startDate)
  const finalEnd = effectiveEnd

  switch (frequency) {
    case "daily": {
      let current = new Date(currentStart)
      let index = 1
      while (current < finalEnd) {
        const dayEnd = new Date(current)
        dayEnd.setDate(dayEnd.getDate() + 1)
        dayEnd.setHours(23, 59, 59, 999)
        
        const scheduleEnd = dayEnd > finalEnd ? finalEnd : dayEnd
        
        schedules.push({
          name: `${templateName} - Day ${index} (${formatDate(current)})`,
          startDate: new Date(current),
          endDate: scheduleEnd,
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })
        
        current.setDate(current.getDate() + 1)
        index++
      }
      break
    }

    case "weekly": {
      let current = new Date(currentStart)
      let weekNumber = 1
      while (current < finalEnd) {
        const weekEnd = new Date(current)
        weekEnd.setDate(weekEnd.getDate() + 6)
        weekEnd.setHours(23, 59, 59, 999)
        
        const scheduleEnd = weekEnd > finalEnd ? finalEnd : weekEnd
        
        schedules.push({
          name: `${templateName} - Week ${weekNumber} (${formatDate(current)} - ${formatDate(scheduleEnd)})`,
          startDate: new Date(current),
          endDate: scheduleEnd,
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })
        
        current.setDate(current.getDate() + 7)
        weekNumber++
      }
      break
    }

    case "monthly": {
      let current = new Date(currentStart)
      while (current < finalEnd) {
        // Calculate next month start (1 month from current)
        const nextStart = new Date(current)
        nextStart.setMonth(nextStart.getMonth() + 1)
        // Preserve the day of month
        if (nextStart.getDate() !== current.getDate()) {
          nextStart.setDate(0) // Go to last day of previous month
          nextStart.setDate(current.getDate()) // Set to same day of month
        }

        // Month end is one day before next month starts
        const monthEnd = new Date(nextStart)
        monthEnd.setDate(monthEnd.getDate() - 1)
        monthEnd.setHours(23, 59, 59, 999)

        // Use the earlier of monthEnd or finalEnd
        const scheduleEnd = monthEnd > finalEnd ? finalEnd : monthEnd

        schedules.push({
          name: `${templateName} - ${formatMonthYear(current)}`,
          startDate: new Date(current),
          endDate: new Date(scheduleEnd),
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })

        // Move to next month start
        current = new Date(nextStart)
      }
      break
    }

    case "quarterly": {
      let current = new Date(currentStart)
      let quarter = 1
      while (current < finalEnd) {
        // Calculate next quarter start (3 months from current)
        const nextStart = new Date(current)
        nextStart.setMonth(nextStart.getMonth() + 3)
        // Preserve the day of month
        if (nextStart.getDate() !== current.getDate()) {
          nextStart.setDate(0) // Go to last day of previous month
          nextStart.setDate(current.getDate()) // Set to same day of month
        }

        // Quarter end is one day before next quarter starts
        const quarterEnd = new Date(nextStart)
        quarterEnd.setDate(quarterEnd.getDate() - 1)
        quarterEnd.setHours(23, 59, 59, 999)

        // Use the earlier of quarterEnd or finalEnd
        const scheduleEnd = quarterEnd > finalEnd ? finalEnd : quarterEnd

        const quarterNumber = Math.floor(current.getMonth() / 3) + 1
        const year = current.getFullYear()

        schedules.push({
          name: `${templateName} - Q${quarterNumber} ${year}`,
          startDate: new Date(current),
          endDate: new Date(scheduleEnd),
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })

        // Move to next quarter start
        current = new Date(nextStart)
        quarter++
      }
      break
    }

    case "yearly": {
      let current = new Date(currentStart)
      while (current < finalEnd) {
        // Calculate next year start (1 year from current)
        const nextStart = new Date(current)
        nextStart.setFullYear(nextStart.getFullYear() + 1)

        // Year end is one day before next year starts
        const yearEnd = new Date(nextStart)
        yearEnd.setDate(yearEnd.getDate() - 1)
        yearEnd.setHours(23, 59, 59, 999)

        // Use the earlier of yearEnd or finalEnd
        const scheduleEnd = yearEnd > finalEnd ? finalEnd : yearEnd

        schedules.push({
          name: `${templateName} - ${current.getFullYear()}`,
          startDate: new Date(current),
          endDate: new Date(scheduleEnd),
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })

        // Move to next year start
        current = new Date(nextStart)
      }
      break
    }

    case "custom": {
      if (!frequencyDays || frequencyDays <= 0) {
        // Default to 30 days if not specified
        frequencyDays = 30
      }
      
      let current = new Date(currentStart)
      let period = 1
      while (current < finalEnd) {
        const periodEnd = new Date(current)
        periodEnd.setDate(periodEnd.getDate() + frequencyDays - 1)
        periodEnd.setHours(23, 59, 59, 999)
        
        const scheduleEnd = periodEnd > finalEnd ? finalEnd : periodEnd
        
        schedules.push({
          name: `${templateName} - Period ${period} (${formatDate(current)} - ${formatDate(scheduleEnd)})`,
          startDate: new Date(current),
          endDate: scheduleEnd,
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })
        
        current.setDate(current.getDate() + frequencyDays)
        period++
      }
      break
    }

    default:
      // Default to monthly if frequency not recognized
      let current = new Date(currentStart)
      while (current < finalEnd) {
        const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0)
        monthEnd.setHours(23, 59, 59, 999)
        
        const scheduleEnd = monthEnd > finalEnd ? finalEnd : monthEnd
        
        schedules.push({
          name: `${templateName} - ${formatMonthYear(current)}`,
          startDate: new Date(current),
          endDate: scheduleEnd,
          noEndDate: false,
          tasks: templateTasks ? JSON.parse(JSON.stringify(templateTasks)) : null,
          status: "pending",
          priority: null,
          notes: null,
        })
        
        current = new Date(current.getFullYear(), current.getMonth() + 1, 1)
      }
  }

  return schedules
}

/**
 * Format period name for ItemMaintenance
 */
function formatPeriodName(frequency: string, date: Date): string {
  switch (frequency) {
    case "quarterly": {
      const quarter = Math.floor(date.getMonth() / 3) + 1
      return `Q${quarter} ${date.getFullYear()}`
    }
    case "monthly":
      return formatMonthYear(date)
    case "yearly":
      return String(date.getFullYear())
    default:
      return formatDate(date)
  }
}

/**
 * Format month and year (e.g., "January 2025")
 */
function formatMonthYear(date: Date): string {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ]
  return `${months[date.getMonth()]} ${date.getFullYear()}`
}

/**
 * Format date as string (e.g., "Jan 1, 2025")
 */
function formatDate(date: Date): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

/**
 * Create ItemMaintenance records in database
 */
export async function createItemMaintenanceRecords(
  maintenanceRecordId: string,
  companyId: string,
  schedules: ItemMaintenanceSchedule[]
): Promise<any[]> {
  const createdRecords = []

  for (const schedule of schedules) {
    const record = await prisma.itemMaintenance.create({
      data: {
        name: schedule.name,
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        noEndDate: schedule.noEndDate,
        tasks: schedule.tasks ? JSON.parse(JSON.stringify(schedule.tasks)) : null,
        status: schedule.status,
        priority: schedule.priority || null,
        notes: schedule.notes || null,
        maintenanceRecordId,
        companyId,
      },
    })
    createdRecords.push(record)
  }

  return createdRecords
}

/**
 * Parse tasks from MaintenanceTemplate
 */
export function parseTemplateTasks(templateTasks: string | null): any[] | null {
  if (!templateTasks) {
    return null
  }

  try {
    const parsed = JSON.parse(templateTasks)
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Convert string array to task objects
      return parsed.map((taskName: string) => ({
        name: taskName,
        category: "General",
        assignedTo: undefined,
        startDate: undefined,
        endDate: undefined,
        noEndDate: false,
      }))
    } else if (typeof parsed === "string") {
      // Single string task
      return [{
        name: parsed,
        category: "General",
        assignedTo: undefined,
        startDate: undefined,
        endDate: undefined,
        noEndDate: false,
      }]
    }
  } catch (e) {
    // If not valid JSON, treat as plain text
    return [{
      name: templateTasks,
      category: "General",
      assignedTo: undefined,
      startDate: undefined,
      endDate: undefined,
      noEndDate: false,
    }]
  }

  return null
}


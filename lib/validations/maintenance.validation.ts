import { z } from "zod"

export const maintenanceTypeEnum = z.enum(["preventive", "corrective", "emergency", "inspection"])
export const maintenanceStatusEnum = z.enum(["scheduled", "in_progress", "completed", "cancelled", "overdue"])
export const maintenancePriorityEnum = z.enum(["low", "medium", "high", "critical"])

/**
 * Validate date range based on template frequency
 * Returns true if valid, false otherwise
 */
export function validateDateRangeByFrequency(
  startDate: Date,
  endDate: Date,
  frequency: string,
  frequencyDays?: number | null
): { valid: boolean; maxEndDate: Date; message?: string } {
  const maxEndDate = new Date(startDate)
  
  switch (frequency) {
    case "daily":
      maxEndDate.setDate(maxEndDate.getDate() + 1)
      break
    case "weekly":
      maxEndDate.setDate(maxEndDate.getDate() + 7)
      break
    case "monthly":
      maxEndDate.setMonth(maxEndDate.getMonth() + 1)
      break
    case "quarterly":
      maxEndDate.setMonth(maxEndDate.getMonth() + 3)
      break
    case "yearly":
      maxEndDate.setFullYear(maxEndDate.getFullYear() + 1)
      break
    case "custom":
      if (frequencyDays && frequencyDays > 0) {
        maxEndDate.setDate(maxEndDate.getDate() + frequencyDays)
      } else {
        // If no frequencyDays specified, allow any date
        return { valid: true, maxEndDate: endDate }
      }
      break
    default:
      // Unknown frequency, allow any date
      return { valid: true, maxEndDate: endDate }
  }
  
  const valid = endDate.getTime() <= maxEndDate.getTime()
  const frequencyName = frequency === "custom" && frequencyDays 
    ? `${frequencyDays} days` 
    : frequency
  
  return {
    valid,
    maxEndDate,
    message: valid ? undefined : `End date must be within one ${frequencyName} period from start date (max: ${maxEndDate.toLocaleDateString()})`
  }
}

/**
 * Validate minimum gap between start date and end date based on template frequency
 * Returns validation result with minimum allowed end date
 */
export function validateMinimumGapByFrequency(
  startDate: Date,
  endDate: Date,
  frequency: string,
  frequencyDays?: number | null
): { valid: boolean; minEndDate: Date; message?: string } {
  const minEndDate = new Date(startDate)
  
  switch (frequency) {
    case "daily":
      minEndDate.setDate(minEndDate.getDate() + 1)
      break
    case "weekly":
      minEndDate.setDate(minEndDate.getDate() + 7)
      break
    case "monthly":
      minEndDate.setMonth(minEndDate.getMonth() + 1)
      break
    case "quarterly":
      minEndDate.setMonth(minEndDate.getMonth() + 3)
      break
    case "yearly":
      minEndDate.setFullYear(minEndDate.getFullYear() + 1)
      break
    case "custom":
      if (frequencyDays && frequencyDays > 0) {
        minEndDate.setDate(minEndDate.getDate() + frequencyDays)
      } else {
        // If no frequencyDays specified, only require end date >= start date
        minEndDate.setDate(minEndDate.getDate())
      }
      break
    default:
      // Unknown frequency, only require end date >= start date
      minEndDate.setDate(minEndDate.getDate())
  }
  
  const valid = endDate.getTime() >= minEndDate.getTime()
  const frequencyName = frequency === "custom" && frequencyDays 
    ? `${frequencyDays} days` 
    : frequency === "yearly"
    ? "1 year"
    : frequency === "quarterly"
    ? "3 months"
    : frequency === "monthly"
    ? "1 month"
    : frequency === "weekly"
    ? "1 week"
    : frequency === "daily"
    ? "1 day"
    : frequency
  
  return {
    valid,
    minEndDate,
    message: valid ? undefined : `End date must be at least ${frequencyName} after start date (minimum: ${minEndDate.toLocaleDateString()})`
  }
}

// Task schema for maintenance tasks
export const maintenanceTaskSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  category: z.string().min(1, "Category is required"),
  assignedTo: z.string().optional(),
  dueDate: z.string().optional().nullable(), // Optional due date
  status: z.enum(["pending", "in_progress", "completed"]).default("pending"),
})

// ItemMaintenance schema
export const itemMaintenanceSchema = z.object({
  id: z.string().optional(), // For updates
  name: z.string().min(1, "Name is required"),
  startDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid start date"),
  endDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid end date").optional().nullable(),
  noEndDate: z.boolean().default(false),
  tasks: z.array(maintenanceTaskSchema).optional().nullable(),
  status: z.enum(["pending", "scheduled", "in_progress", "completed"]).default("pending"),
  priority: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

// Update ItemMaintenance schema (all fields optional for partial updates)
export const updateItemMaintenanceSchema = z.object({
  name: z.string().min(1).optional(),
  startDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid start date").optional(),
  endDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid end date").optional().nullable(),
  noEndDate: z.boolean().optional(),
  tasks: z.union([
    z.array(maintenanceTaskSchema),
    z.string().transform((str) => {
      try {
        return JSON.parse(str)
      } catch {
        return []
      }
    })
  ]).optional().nullable(),
  status: z.enum(["pending", "scheduled", "in_progress", "completed"]).optional(),
  priority: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

export const createMaintenanceSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters"),
  description: z.string().max(1000, "Description must be less than 1000 characters").optional(),
  equipmentName: z.string().min(1, "Equipment name is required").max(255, "Equipment name must be less than 255 characters"),
  equipmentLocation: z.string().max(255, "Equipment location must be less than 255 characters").optional(),
  scheduledDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid date"),
  endDate: z.string().refine((date) => {
    const parsedDate = new Date(date)
    return !isNaN(parsedDate.getTime())
  }, "Please enter a valid end date").optional().nullable(),
  priority: maintenancePriorityEnum.default("medium"),
  type: maintenanceTypeEnum.default("preventive"),
  projectId: z.string().optional(),
  assignedTo: z.string().optional(),
  estimatedDuration: z.coerce.number({
    invalid_type_error: "Please enter a valid number for duration",
  }).positive("Duration must be a positive number").max(1000, "Duration must be less than 1000 hours").optional(),
  notes: z.string().max(2000, "Notes must be less than 2000 characters").optional(),
  cost: z.coerce.number({
    invalid_type_error: "Please enter a valid amount for cost",
  }).positive("Cost must be a positive amount").max(1000000, "Cost must be less than ₹1,000,000").optional(),
  tasks: z.array(maintenanceTaskSchema).optional(),
  itemMaintenances: z.array(itemMaintenanceSchema).optional(),
}).refine((data) => {
  if (data.endDate && data.scheduledDate) {
    return new Date(data.endDate) >= new Date(data.scheduledDate)
  }
  return true
}, {
  message: "End date must be on or after start date",
  path: ["endDate"],
})

const updateMaintenanceSchemaBase = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters").optional(),
  description: z.string().max(1000, "Description must be less than 1000 characters").optional(),
  equipmentName: z.string().min(1, "Equipment name is required").max(255, "Equipment name must be less than 255 characters").optional(),
  equipmentLocation: z.string().max(255, "Equipment location must be less than 255 characters").optional(),
  scheduledDate: z.union([
    z.string().refine((date) => {
      const parsedDate = new Date(date)
      return !isNaN(parsedDate.getTime())
    }, "Invalid date format"),
    z.null()
  ]).optional(),
  endDate: z.union([
    z.string().refine((date) => {
      const parsedDate = new Date(date)
      return !isNaN(parsedDate.getTime())
    }, "Invalid date format"),
    z.null()
  ]).optional(),
  startDate: z.union([
    z.string().refine((date) => {
      const parsedDate = new Date(date)
      return !isNaN(parsedDate.getTime())
    }, "Invalid date format"),
    z.null()
  ]).optional(),
  completedDate: z.union([
    z.string().refine((date) => {
      const parsedDate = new Date(date)
      return !isNaN(parsedDate.getTime())
    }, "Invalid date format"),
    z.null()
  ]).optional(),
  priority: maintenancePriorityEnum.optional(),
  type: maintenanceTypeEnum.optional(),
  status: maintenanceStatusEnum.optional(),
  projectId: z.string().optional(),
  assignedTo: z.string().optional(),
  estimatedDuration: z.coerce.number({
    invalid_type_error: "Please enter a valid number for estimated duration",
  }).positive("Estimated duration must be a positive number").max(1000, "Estimated duration must be less than 1000 hours").optional(),
  actualDuration: z.coerce.number({
    invalid_type_error: "Please enter a valid number for actual duration",
  }).positive("Actual duration must be a positive number").max(1000, "Actual duration must be less than 1000 hours").optional(),
  notes: z.string().max(2000, "Notes must be less than 2000 characters").optional(),
  completionNotes: z.string().max(2000, "Completion notes must be less than 2000 characters").optional(),
  cost: z.coerce.number({
    invalid_type_error: "Please enter a valid amount for cost",
  }).positive("Cost must be a positive amount").max(1000000, "Cost must be less than ₹1,000,000").optional(),
  partsUsed: z.array(z.object({
    name: z.string().min(1),
    qty: z.number().positive(),
    unitPrice: z.number().min(0),
  })).optional(),
  tasks: z.array(maintenanceTaskSchema).optional(),
  maintenanceTemplateId: z.string().optional(),
  itemMaintenances: z.array(itemMaintenanceSchema).optional(),
})

export const updateMaintenanceSchema = updateMaintenanceSchemaBase.refine((data) => {
  if (data.endDate && data.scheduledDate) {
    return new Date(data.endDate as any) >= new Date(data.scheduledDate as any)
  }
  return true
}, {
  message: "End date must be on or after start date",
  path: ["endDate"],
})

export const maintenanceFiltersSchema = z.object({
  page: z.coerce.number({
    invalid_type_error: "Page must be a valid number",
  }).positive("Page must be a positive number").default(1),
  limit: z.coerce.number({
    invalid_type_error: "Limit must be a valid number",
  }).positive("Limit must be a positive number").max(100, "Limit cannot exceed 100").default(20),
  status: z.string().optional(),
  priority: z.string().optional(),
  type: z.string().optional(),
  search: z.string().optional(),
  assignedTo: z.string().optional(),
  projectId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
})

export const bulkUpdateMaintenanceSchema = z.object({
  ids: z.array(z.string()).min(1, "At least one maintenance record must be selected"),
  updates: updateMaintenanceSchemaBase.partial(),
})

export const maintenanceCalendarEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  start: z.string(),
  end: z.string().optional(),
  allDay: z.boolean().default(false),
  backgroundColor: z.string().optional(),
  borderColor: z.string().optional(),
  textColor: z.string().optional(),
  extendedProps: z.object({
    equipmentName: z.string(),
    priority: maintenancePriorityEnum,
    status: maintenanceStatusEnum,
    type: maintenanceTypeEnum,
    assignedTo: z.string().optional(),
  }),
})

// Client-side form validation schemas
export const maintenanceFormSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters"),
  description: z.string().max(1000, "Description must be less than 1000 characters").optional(),
  equipmentName: z.string().min(1, "Equipment name is required").max(255, "Equipment name must be less than 255 characters"),
  equipmentLocation: z.string().max(255, "Equipment location must be less than 255 characters").optional(),
  scheduledDate: z.date({
    required_error: "Scheduled date is required",
  }).optional().nullable(),
  endDate: z.date().optional().nullable(),
  noEndDate: z.boolean().optional().default(true),
  priority: maintenancePriorityEnum,
  type: maintenanceTypeEnum,
  projectId: z.string().optional(),
  assignedTo: z.string().optional(),
  estimatedDuration: z.coerce.number({
    invalid_type_error: "Please enter a valid number for duration",
  }).positive("Duration must be a positive number").max(1000, "Duration must be less than 1000 hours").optional(),
  notes: z.string().max(2000, "Notes must be less than 2000 characters").optional(),
  cost: z.coerce.number({
    invalid_type_error: "Please enter a valid amount for cost",
  }).positive("Cost must be a positive amount").max(1000000, "Cost must be less than ₹1,000,000").optional(),
  tasks: z.array(maintenanceTaskSchema).optional(),
}).superRefine((data, ctx) => {
  // Basic validation: end date must be >= start date
  if (!data.noEndDate && data.endDate && data.scheduledDate) {
    if ((data.endDate as Date).getTime() < (data.scheduledDate as Date).getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date must be on or after start date",
        path: ["endDate"],
      })
    }
  }
  
  // Frequency-based validation will be handled in component
  // since template frequency is not part of form data
})

export const maintenanceUpdateFormSchema = updateMaintenanceSchemaBase.extend({
  scheduledDate: z.date().optional(),
  startDate: z.date().optional(),
  completedDate: z.date().optional(),
  endDate: z.date().optional(),
})

// Type exports
export type MaintenanceTask = z.infer<typeof maintenanceTaskSchema>
export type ItemMaintenance = z.infer<typeof itemMaintenanceSchema>
export type CreateMaintenanceData = z.infer<typeof createMaintenanceSchema>
export type UpdateMaintenanceData = z.infer<typeof updateMaintenanceSchema>
export type MaintenanceFilters = z.infer<typeof maintenanceFiltersSchema>
export type BulkUpdateMaintenanceData = z.infer<typeof bulkUpdateMaintenanceSchema>
export type MaintenanceCalendarEvent = z.infer<typeof maintenanceCalendarEventSchema>
export type MaintenanceFormData = z.infer<typeof maintenanceFormSchema>
export type MaintenanceUpdateFormData = z.infer<typeof maintenanceUpdateFormSchema>
export type MaintenanceType = z.infer<typeof maintenanceTypeEnum>
export type MaintenanceStatus = z.infer<typeof maintenanceStatusEnum>
export type MaintenancePriority = z.infer<typeof maintenancePriorityEnum>

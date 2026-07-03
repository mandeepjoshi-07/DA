import { z } from "zod"

export const createTaskSchema = z.object({
  title: z.string().min(1, "Task title is required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  dueDate: z.string().optional(),
  assigneeId: z.string().min(1, "Assignee is required"),
  stageId: z.string().min(1, "Stage ID is required"),
  projectId: z.string().min(1, "Project ID is required"),
}).refine((data) => {
  // Validate that due date is not in the past (only if provided)
  if (data.dueDate) {
    const dueDate = new Date(data.dueDate + 'T00:00:00') // Set to start of day
    const today = new Date()
    today.setHours(0, 0, 0, 0) // Set to start of today
    
    // Allow today and future dates, but not past dates
    return dueDate >= today
  }
  return true
}, {
  message: "Due date cannot be in the past",
  path: ["dueDate"],
})

export const updateTaskSchema = z.object({
  title: z.string().min(1, "Task title is required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  dueDate: z.string().optional(),
  assigneeId: z.preprocess(v => (v == null ? '' : v), z.string().min(1, "Assignee is required")),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
}).refine((data) => {
  // Validate that due date is not in the past (only if provided)
  if (data.dueDate) {
    const dueDate = new Date(data.dueDate + 'T00:00:00') // Set to start of day
    const today = new Date()
    today.setHours(0, 0, 0, 0) // Set to start of today
    
    // Allow today and future dates, but not past dates
    return dueDate >= today
  }
  return true
}, {
  message: "Due date cannot be in the past",
  path: ["dueDate"],
})

export const taskQuerySchema = z.object({
  page: z.string().optional().default("1"),
  limit: z.string().optional().default("20"),
  search: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  assigneeId: z.string().optional(),
  projectId: z.string().optional(),
  stageId: z.string().optional(),
  sortBy: z.enum(["createdAt", "dueDate", "priority", "title"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
})

export type CreateTaskInput = z.infer<typeof createTaskSchema>
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>
export type TaskQueryInput = z.infer<typeof taskQuerySchema>

import { z } from "zod"

// Workflow Stage Schemas
export const createWorkflowStageSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters"),
  description: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed", "on_hold"]).default("pending"),
  progress: z.number().min(0).max(100).default(0),
  order: z.number().min(0).default(0),
  estimatedDays: z.number().min(1).optional(),
  actualDays: z.number().min(0).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  dependencies: z.array(z.string()).optional(),
  deliverables: z.array(z.string()).optional(),
  projectId: z.string().min(1, "Project ID is required"),
})

export const updateWorkflowStageSchema = z.object({
  id: z.string().min(1, "Stage ID is required"),
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters").optional(),
  description: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed", "on_hold"]).optional(),
  progress: z.number().min(0).max(100).optional(),
  estimatedDays: z.number().min(1).optional(),
  actualDays: z.number().min(0).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  dependencies: z.array(z.string()).optional(),
  deliverables: z.array(z.string()).optional(),
})

export const updateStageStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "on_hold"]),
  progress: z.number().min(0).max(100).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
})

// Workflow Task Schemas
export const createWorkflowTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters"),
  description: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).default("pending"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  estimatedHours: z.number().min(1).optional(),
  actualHours: z.number().min(0).optional(),
  dueDate: z.string().optional(),
  stageId: z.string().min(1, "Stage ID is required"),
  assigneeId: z.string().optional(),
})

export const updateWorkflowTaskSchema = z.object({
  id: z.string().min(1, "Task ID is required"),
  title: z.string().min(1, "Title is required").max(255, "Title must be less than 255 characters").optional(),
  description: z.string().nullable().optional(),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  estimatedHours: z.number().min(1).nullable().optional(),
  actualHours: z.number().min(0).nullable().optional(),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  hvacSummary: z.any().optional(), // HVAC calculation summary JSON
})

export const updateTaskStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]),
  actualHours: z.number().min(0).optional(),
  completedDate: z.string().optional(),
})

// Activity Log Schemas
export const createActivityLogSchema = z.object({
  action: z.string().min(1, "Action is required"),
  description: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
  projectId: z.string().min(1, "Project ID is required"),
})

// Type exports
export type CreateWorkflowStageInput = z.infer<typeof createWorkflowStageSchema>
export type UpdateWorkflowStageInput = z.infer<typeof updateWorkflowStageSchema>
export type UpdateStageStatusInput = z.infer<typeof updateStageStatusSchema>
export type CreateWorkflowTaskInput = z.infer<typeof createWorkflowTaskSchema>
export type UpdateWorkflowTaskInput = z.infer<typeof updateWorkflowTaskSchema>
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>
export type CreateActivityLogInput = z.infer<typeof createActivityLogSchema>

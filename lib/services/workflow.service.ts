import { BaseService } from "./base.service"
import type {
  CreateWorkflowStageInput,
  UpdateWorkflowStageInput,
  CreateWorkflowTaskInput,
  UpdateWorkflowTaskInput,
  CreateActivityLogInput,
} from "@/lib/validations/workflow.validation"

import api from "@/lib/axios"



interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

interface PaginatedResponse<T> {
  activities: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export class WorkflowService extends BaseService {
  // Workflow Stages
  static async createStage(data: CreateWorkflowStageInput): Promise<any> {
    try {
      const response = await api.post("/api/workflow/stages", data)
      return response
    } catch (error) {
      console.error("Error creating workflow stage:", error)
      return {
        success: false,
        error: "Failed to create workflow stage",
      }
    }
  }

  static async getProjectStages(projectId: string): Promise<any> {
    try {
      const response = await api.get(`/api/workflow/stages?projectId=${projectId}`)
      return response
    } catch (error) {
      console.error("Error fetching workflow stages:", error)
      return {
        success: false,
        error: "Failed to fetch workflow stages",
      }
    }
  }

  static async getStageById(id: string): Promise<any> {
    try {
      const response = await api.get(`/api/workflow/stages/${id}`)
      return response
    } catch (error) {
      console.error("Error fetching workflow stage:", error)
      return {
        success: false,
        error: "Failed to fetch workflow stage",
      }
    }
  }

  static async updateStage(id: string, data: Partial<UpdateWorkflowStageInput>): Promise<any> {
    try {
      const response = await api.post(`/api/workflow/stages/${id}/update`, data)
      return response
    } catch (error) {
      console.error("Error updating workflow stage:", error)
      return {
        success: false,
        error: "Failed to update workflow stage",
      }
    }
  }

  static async deleteStage(id: string): Promise<any> {
    try {
      const response = await api.post(`/api/workflow/stages/${id}/delete`)
      return response
    } catch (error) {
      console.error("Error deleting workflow stage:", error)
      return {
        success: false,
        error: "Failed to delete workflow stage",
      }
    }
  }

  static async updateStageStatus(id: string, status: string, progress?: number): Promise<any> {
    try {
      const data: any = { status }
      if (progress !== undefined) {
        data.progress = progress
      }
      const response = await api.post(`/api/workflow/stages/${id}/status`, data)
      return response
    } catch (error) {
      console.error("Error updating workflow stage status:", error)
      return {
        success: false,
        error: "Failed to update workflow stage status",
      }
    }
  }

  // Workflow Tasks
  static async createTask(data: CreateWorkflowTaskInput): Promise<any> {
    try {
      const response = await api.post("/api/workflow/tasks", data)
      return response
    } catch (error) {
      console.error("Error creating workflow task:", error)
      return {
        success: false,
        error: "Failed to create workflow task",
      }
    }
  }

  static async getTasksByStage(stageId: string): Promise<any> {
    try {
      const response = await api.get(`/api/workflow/tasks?stageId=${stageId}`)
      return response
    } catch (error) {
      console.error("Error fetching workflow tasks:", error)
      return {
        success: false,
        error: "Failed to fetch workflow tasks",
      }
    }
  }

  static async getTaskById(id: string): Promise<any> {
    try {
      const response = await api.get(`/api/workflow/tasks/${id}`)
      return response
    } catch (error) {
      console.error("Error fetching workflow task:", error)
      return {
        success: false,
        error: "Failed to fetch workflow task",
      }
    }
  }

  static async updateTask(id: string, data: Partial<UpdateWorkflowTaskInput>): Promise<any> {
    try {
      const response = await api.post(`/api/workflow/tasks/${id}/update`, data)
      return response
    } catch (error) {
      console.error("Error updating workflow task:", error)
      return {
        success: false,
        error: "Failed to update workflow task",
      }
    }
  }

  static async deleteTask(id: string): Promise<any> {
    try {
      const response = await api.post(`/api/workflow/tasks/${id}/delete`)
      return response
    } catch (error) {
      console.error("Error deleting workflow task:", error)
      return {
        success: false,
        error: "Failed to delete workflow task",
      }
    }
  }

  static async updateTaskStatus(id: string, status: string, completedDate?: string): Promise<any> {
    try {
      const data: any = { status }
      if (completedDate) {
        data.completedDate = completedDate
      }
      const response = await api.post(`/api/workflow/tasks/${id}/status`, data)
      return response
    } catch (error) {
      console.error("Error updating workflow task status:", error)
      return {
        success: false,
        error: "Failed to update workflow task status",
      }
    }
  }

  static async bulkUpdateTaskStatus(taskIds: string[], status: string): Promise<any> {
    try {
      const response = await api.post("/api/workflow/tasks/bulk-status", { taskIds, status })
      return response
    } catch (error) {
      console.error("Error bulk updating workflow task status:", error)
      return {
        success: false,
        error: "Failed to bulk update workflow task status",
      }
    }
  }

  // Activity Logs
  static async createActivityLog(data: CreateActivityLogInput): Promise<any> {
    try {
      const response = await api.post("/api/workflow/activities", data)
      return response
    } catch (error) {
      console.error("Error creating activity log:", error)
      return {
        success: false,
        error: "Failed to create activity log",
      }
    }
  }

  static async getActivitiesByProject(
    projectId: string,
    options: { page?: number; limit?: number } = {},
  ): Promise<any> {
    try {
      const { page = 1, limit = 20 } = options
      const response = await api.get(`/api/workflow/activities?projectId=${projectId}&page=${page}&limit=${limit}`)
      return response
    } catch (error) {
      console.error("Error fetching activities:", error)
      return {
        success: false,
        error: "Failed to fetch activities",
      }
    }
  }

  // Progress Calculation
  static async calculateProjectProgress(projectId: string): Promise<any> {
    try {
      const response = await api.get(`/api/workflow/progress/${projectId}`)
      return response
    } catch (error) {
      console.error("Error calculating project progress:", error)
      return {
        success: false,
        error: "Failed to calculate project progress",
      }
    }
  }

  // Export Stage Report (placeholder implementation)
  static async exportStageReport(stageId: string, format: string): Promise<ApiResponse> {
    try {
      // api would typically generate and return a file
      // For now, return a mock response
      return {
        success: false,
        error: "Export functionality not implemented yet",
      }
    } catch (error) {
      console.error("Error exporting stage report:", error)
      return {
        success: false,
        error: "Failed to export stage report",
      }
    }
  }
}

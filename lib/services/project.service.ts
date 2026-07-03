import { BaseService, type ApiResponse, type PaginationParams } from "./base.service"
import api from "@/lib/axios"

export interface Project {
  id: string
  name: string
  description?: string
  projectType?: string
  priority: "low" | "medium" | "high"
  clientName: string
  clientEmail?: string
  clientPhone?: string
  locationAddress?: string
  locationCity?: string
  locationState?: string
  locationZip?: string
  landmark?: string
  latitude?: number
  longitude?: number
  locationRadius?: number
  budget?: number
  startDate?: Date
  endDate?: Date
  estimatedDuration?: number
  requiresPermit: boolean
  hasExistingSystem: boolean
  notes?: string
  status: string
  companyId: string
  createdById: string
  projectManagerId?: string
  createdAt: Date
  updatedAt: Date
  // Relations
  creator?: {
    id: string
    firstName: string
    lastName: string
  }
  projectManager?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
  workflowStages?: WorkflowStage[]
}

export interface WorkflowStage {
  id: string
  title: string
  name: string
  description?: string
  status: "pending" | "in_progress" | "completed" | "blocked"
  order: number
  progress: number
  estimatedDuration?: number
  actualDuration?: number
  startDate?: Date
  endDate?: Date
  deliverables?: string[]
  tasks?: WorkflowTask[]
  assignments?: WorkflowStageAssignment[]
}

export interface WorkflowStageAssignment {
  id: string
  stageId: string
  userId: string
  role: string
  notes?: string
  createdAt: Date
  updatedAt: Date
  companyId: string
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface WorkflowTask {
  id: string
  title: string
  name: string
  description?: string
  status: "pending" | "in_progress" | "completed" | "blocked"
  priority: "low" | "medium" | "high" | "critical"
  order: number
  dueDate?: Date
  completedDate?: Date
  assigneeId?: string
  selectedProducts?: any[] // Stores selected AC systems/products for System Type Recommendation tasks
  hvacSummary?: any // Stores HVAC calculation summary for Heat Load Calculation tasks
  assignedUser?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface CreateProjectData {
  name: string
  description?: string
  projectType?: string
  priority: "low" | "medium" | "high"
  clientName: string
  clientEmail?: string
  clientPhone?: string
  locationAddress?: string
  locationCity?: string
  locationState?: string
  locationZip?: string
  landmark?: string
  latitude?: number | null
  longitude?: number | null
  locationRadius?: number
  budget?: number
  startDate?: string
  endDate?: string
  estimatedDuration?: number
  projectManagerId?: string
  requiresPermit: boolean
  hasExistingSystem: boolean
  notes?: string
}

export interface UpdateProjectData extends Partial<CreateProjectData> {
  id: string
}

export interface ProjectFilters {
  status?: string
  priority?: string
  projectType?: string
  clientName?: string
  projectManagerId?: string
  startDate?: string
  endDate?: string
}

export interface TeamMember {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  phone?: string
  isActive: boolean
}

export class ProjectService extends BaseService {
  constructor() {
    super("/api/projects")
  }

  async getProjects(params?: PaginationParams & { filters?: ProjectFilters }): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(this.baseUrl, { params }))
  }

  async getProjectById(id: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.get(`${this.baseUrl}/${id}`))
  }

  async createProject(data: CreateProjectData): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(this.baseUrl, data))
  }

  async updateProject(id: string, data: UpdateProjectData): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async deleteProject(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/${id}/delete`))
  }

  async getProjectStats(): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`${this.baseUrl}/stats`))
  }

  async getProjectsByStatus(status: string): Promise<ApiResponse<Project[]>> {
    return this.handleRequest<Project[]>(api.get(`${this.baseUrl}?status=${status}`))
  }

  async getProjectsByPriority(priority: string): Promise<ApiResponse<Project[]>> {
    return this.handleRequest<Project[]>(api.get(`${this.baseUrl}?priority=${priority}`))
  }

  async getProjectsByManager(managerId: string): Promise<ApiResponse<Project[]>> {
    return this.handleRequest<Project[]>(api.get(`${this.baseUrl}?projectManagerId=${managerId}`))
  }

  async duplicateProject(id: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/duplicate`))
  }

  async archiveProject(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/${id}/archive`))
  }

  async restoreProject(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/${id}/restore`))
  }

  async exportProjects(format: "csv" | "pdf" | "excel"): Promise<ApiResponse<Blob>> {
    return this.handleRequest<Blob>(
      api.get(`${this.baseUrl}/export?format=${format}`, {
        responseType: "blob",
      }),
    )
  }

  async importProjects(file: File): Promise<ApiResponse<any>> {
    const formData = new FormData()
    formData.append("file", file)
    return this.handleRequest(
      api.post(`${this.baseUrl}/import`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }),
    )
  }

  async getProjectTimeline(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}/timeline`))
  }

  async updateProjectStatus(id: string, status: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/status`, { status }))
  }

  async assignProjectManager(id: string, managerId: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/assign-manager`, { managerId }))
  }

  async removeProjectManager(id: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/remove-manager`))
  }

  async getProjectTeam(id: string): Promise<ApiResponse<TeamMember[]>> {
    return this.handleRequest<TeamMember[]>(api.get(`${this.baseUrl}/${id}/team`))
  }

  async addTeamMember(id: string, userId: string, role: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/team`, { userId, role }))
  }

  async removeTeamMember(id: string, userId: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/${id}/team/${userId}/remove`))
  }

  async getAvailableManagers(): Promise<ApiResponse<TeamMember[]>> {
    return this.handleRequest<TeamMember[]>(api.get("/api/users/managers"))
  }

  async getManagerWorkload(managerId: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`/api/users/${managerId}/workload`))
  }

  async transferProject(id: string, newManagerId: string, reason?: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.post(`${this.baseUrl}/${id}/transfer`, { newManagerId, reason }))
  }

  // Additional methods for dynamic functionality
  async getProject(id: string): Promise<ApiResponse<Project>> {
    return this.handleRequest<Project>(api.get(`${this.baseUrl}/${id}`))
  }

  async getStageTasks(stageId: string): Promise<ApiResponse<WorkflowTask[]>> {
    return this.handleRequest<WorkflowTask[]>(api.get(`/api/workflow/tasks?stageId=${stageId}`))
  }

  async updateTasksStatus(taskIds: string[], status: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.post("/api/workflow/tasks/bulk-status", { taskIds, status }))
  }

  async updateStageStatus(stageId: string, status: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.post(`/api/workflow/stages/${stageId}/status`, { status }))
  }
}

export const projectService = new ProjectService()

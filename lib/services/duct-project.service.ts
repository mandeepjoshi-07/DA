import { BaseService, type ApiResponse, type PaginationParams } from "./base.service"
import api from "@/lib/axios"

export interface DuctProject {
  id: string
  name: string
  description?: string
  unit: "SI" | "Imperial"
  status: string
  projectId?: string
  createdAt: Date
  updatedAt: Date
  companyId: string
  createdById: string
  project?: {
    id: string
    name: string
    clientName: string
  }
  creator?: {
    id: string
    firstName: string
    lastName: string
  }
  _count?: {
    ductCalculations: number
    heatCalculations: number
  }
}

export interface CreateDuctProjectData {
  name: string
  description?: string
  unit: "SI" | "Imperial"
  projectId?: string
}

export interface UpdateDuctProjectData extends Partial<CreateDuctProjectData> {
  id: string
}

export interface DuctProjectFilters {
  status?: string
  name?: string
  projectId?: string
}

export class DuctProjectService extends BaseService {
  constructor() {
    super("/api/operations/duct-projects")
  }

  async getDuctProjects(params?: PaginationParams & { filters?: DuctProjectFilters }): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(this.baseUrl, { params }))
  }

  async getDuctProjectById(id: string): Promise<ApiResponse<DuctProject>> {
    return this.handleRequest<DuctProject>(api.get(`${this.baseUrl}/${id}`))
  }

  async createDuctProject(data: CreateDuctProjectData): Promise<ApiResponse<DuctProject>> {
    return this.handleRequest<DuctProject>(api.post(this.baseUrl, data))
  }

  async updateDuctProject(id: string, data: UpdateDuctProjectData): Promise<ApiResponse<DuctProject>> {
    return this.handleRequest<DuctProject>(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async deleteDuctProject(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest<void>(api.post(`${this.baseUrl}/${id}/delete`))
  }
}

export const ductProjectService = new DuctProjectService()

// Project dropdown service
export interface ProjectDropdownItem {
  id: string
  name: string
  label: string
  clientName: string
  status: string
  projectType?: string
}

export class ProjectDropdownService extends BaseService {
  constructor() {
    super("/api/projects/dropdown")
  }

  async getProjectsDropdown(params?: { search?: string; limit?: number }): Promise<ApiResponse<ProjectDropdownItem[]>> {
    return this.handleRequest<ProjectDropdownItem[]>(api.get(this.baseUrl, { params }))
  }
}

export const projectDropdownService = new ProjectDropdownService()

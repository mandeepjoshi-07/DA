import api from "@/lib/axios"

export interface MaintenanceTemplate {
  id: string
  name: string
  description?: string | null
  frequency: "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom"
  frequencyDays?: number | null
  tasks?: string | null
  estimatedDuration?: number | null
  priority: "low" | "medium" | "high" | "critical"
  type: "preventive" | "corrective" | "inspection"
  category?: string | null
  companyId: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CreateMaintenanceTemplateRequest {
  name: string
  description?: string
  frequency: "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom"
  frequencyDays?: number
  tasks?: string
  estimatedDuration?: number
  priority?: "low" | "medium" | "high" | "critical"
  type?: "preventive" | "corrective" | "inspection"
  category?: string
}

export interface UpdateMaintenanceTemplateRequest extends Partial<CreateMaintenanceTemplateRequest> {}

export interface GetMaintenanceTemplatesParams {
  page?: number
  limit?: number
  search?: string
  all?: boolean
}

class MaintenanceTemplateService {
  async getMaintenanceTemplates(params?: GetMaintenanceTemplatesParams) {
    const queryParams = new URLSearchParams()
    if (params?.page) queryParams.append("page", params.page.toString())
    if (params?.limit) queryParams.append("limit", params.limit.toString())
    if (params?.search) queryParams.append("search", params.search)
    if (params?.all) queryParams.append("all", "true")

    return api.get(`/api/maintenance-templates?${queryParams.toString()}`)
  }

  async getMaintenanceTemplate(id: string) {
    return api.get(`/api/maintenance-templates/${id}`)
  }

  async createMaintenanceTemplate(data: CreateMaintenanceTemplateRequest) {
    return api.post("/api/maintenance-templates", data)
  }

  async updateMaintenanceTemplate(id: string, data: UpdateMaintenanceTemplateRequest) {
    return api.post(`/api/maintenance-templates/${id}`, data)
  }

  async deleteMaintenanceTemplate(id: string) {
    return api.delete(`/api/maintenance-templates/${id}`)
  }
}

export const maintenanceTemplateService = new MaintenanceTemplateService()


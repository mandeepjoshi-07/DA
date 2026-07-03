import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface FeaturePlan {
  id: string
  featureId: string
  planId: string
  limit: string | null
  createdAt: string
  updatedAt: string
  plan: {
    id: string
    name: string
    displayName: string
    description: string | null
    price: string | null
    currency: string
    billingCycle: string
    isActive: boolean
    sortOrder: number
    createdAt: string
    updatedAt: string
  }
}

export interface Feature {
  id: string
  name: string
  description: string
  category: string
  module?: string
  enabled: boolean
  createdAt: string
  updatedAt: string
  featurePlans?: FeaturePlan[]
}

export interface CreateFeatureData {
  name: string
  description: string
  module?: string
  plans: Record<string, boolean>
  limits: Record<string, string | null | undefined>
}

export interface UpdateFeatureData {
  enabled?: boolean
  plans?: Record<string, boolean>
  limits?: Record<string, string | null>
}

class FeatureService extends BaseService {
  constructor() {
    super("/api/super-admin/features")
  }

  async getFeatures(): Promise<ApiResponse<Feature[]>> {
    return this.handleRequest(api.get(this.baseUrl))
  }

  async createFeature(data: CreateFeatureData): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(this.baseUrl, data))
  }

  async editFeature(id: string, data: CreateFeatureData): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/edit`, data))
  }

  async updateFeature(id: string, data: UpdateFeatureData): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async deleteFeature(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`))
  }

  async getFeatureById(id: string): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  async toggleEnabled(id: string, enabled: boolean): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, { enabled }))
  }

  // These methods are no longer needed as we use featurePlans array
  // Plan toggling and limit updates are now handled through the main update method

  async bulkUpdateFeatures(featureIds: string[], updates: Partial<UpdateFeatureData>): Promise<ApiResponse<Feature[]>> {
    return this.handleRequest(api.post(`${this.baseUrl}/bulk/update`, { featureIds, updates }))
  }


  async getFeatureUsage(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}/usage`))
  }

  async exportFeatures(format: "csv" | "excel" = "csv"): Promise<ApiResponse<Blob>> {
    return this.handleRequest(api.get(`${this.baseUrl}/export?format=${format}`, { responseType: "blob" }))
  }

  async importFeatures(file: File): Promise<ApiResponse<{ imported: number; errors: string[] }>> {
    const formData = new FormData()
    formData.append("file", file)
    return this.handleRequest(
      api.post(`${this.baseUrl}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    )
  }

  async duplicateFeature(id: string, newName: string): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/duplicate`, { newName }))
  }

  async getFeatureHistory(id: string): Promise<ApiResponse<any[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}/history`))
  }

  async rollbackFeature(id: string, versionId: string): Promise<ApiResponse<Feature>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/rollback`, { versionId }))
  }
}

export const featureService = new FeatureService()

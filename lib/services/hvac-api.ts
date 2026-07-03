
import type {
  CreateHvacCalculationRequest,
  UpdateHvacCalculationRequest,
  GetHvacCalculationsQuery,
  HvacCalculationApiResponse,
  HvacCalculationListApiResponse,
} from "@/lib/validations/hvac-calculation"
import api from "../axios"

export class HvacApiService {
  /**
   * Get all HVAC calculations for a project
   */
  async getHvacCalculations(query: GetHvacCalculationsQuery): Promise<HvacCalculationListApiResponse> {
    const params = new URLSearchParams()

    if (query.projectId) params.append('projectId', query.projectId)
    if (query.page) params.append('page', query.page.toString())
    if (query.limit) params.append('limit', query.limit.toString())
    if (query.search) params.append('search', query.search)

    const response = await api.get(`/api/hvac-calculations?${params.toString()}`)
    return response.data
  }

  /**
   * Get a single HVAC calculation by ID
   */
  async getHvacCalculation(id: string): Promise<HvacCalculationApiResponse> {
    const response = await api.get(`/api/hvac-calculations/${id}`)
    return response.data
  }

  /**
   * Create a new HVAC calculation
   */
  async createHvacCalculation(
    data: CreateHvacCalculationRequest,
    saved: boolean = false,
    opts?: { taskId?: string }
  ): Promise<HvacCalculationApiResponse> {
    const params = new URLSearchParams()
    params.append('saved', saved.toString())
    if (opts?.taskId) params.append('taskId', opts.taskId)
    const response = await api.post(`/api/hvac-calculations?${params.toString()}`, data)
    return response.data
  }

  /**
   * Calculate HVAC load without saving
   */
  async calculateHvacOnly(data: CreateHvacCalculationRequest): Promise<HvacCalculationApiResponse> {
    const response = await api.post('/api/hvac-calculations/calculate', data)
    return response.data
  }

  /**
   * Create a space without calculations
   */
  async createSpace(data: {
    spaceName: string
    projectId: string
    sizeSqrft?: number
    height?: number
    projectName?: string
    rev?: string,
    spaceInput?: string,
    spaceOutput?: string,
  }): Promise<HvacCalculationApiResponse> {
    try {
      const response = await api.post('/api/hvac-calculations/spaces', {
        spaceName: data.spaceName,
        projectId: data.projectId,
        sizeSqrft: data.sizeSqrft || 0,
        height: data.height || 10,
        projectName: data.projectName,
        rev: data.rev,
        spaceInput: data.spaceInput || {},
        // Copy all output data
        spaceOutput: data.spaceOutput || {},
      })
      return response.data
    } catch (error: any) {
      // Re-throw with enhanced error information
      if (error.response?.data) {
        throw new Error(error.response.data.error || error.response.data.message || 'Failed to create space')
      }
      throw error
    }
  }

  /**
   * Update an existing HVAC calculation
   */
  async updateHvacCalculation(
    id: string,
    data: UpdateHvacCalculationRequest
  ): Promise<HvacCalculationApiResponse> {
    const response = await api.post(`/api/hvac-calculations/${id}/update`, data)
    return response.data
  }

  /**
   * Delete an HVAC calculation
   */
  async deleteHvacCalculation(id: string): Promise<HvacCalculationApiResponse> {
    const response = await api.post(`/api/hvac-calculations/${id}/delete`)
    return response.data
  }
}

export const hvacApi = new HvacApiService()

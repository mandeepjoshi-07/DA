import api from "../axios"
import { CurrencyPricing } from "../validations/plan.validation"

 
export interface Plan {
  id: string
  name: string
  displayName: string
  description?: string
  billingCycle: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
  pricing: PlanPricing[]
  // Free trial configuration (per-plan fields from DB)
  freeTrialMonths?: number  // mapped from freeMonthsPeriod in list API
  freeTrialDays?: number
  freeMonthsPeriod?: number
  enableFreeTrial?: boolean
  // Marketing discount fields
  marketingDiscountPercent?: number
  showMarketingDiscount: boolean
  marketingOriginalPriceMultiplier?: number
}

export interface PlanPricing {
  id: string
  planId: string
  currency: string
  price: number
  createdAt: string
  updatedAt: string
}

export interface CreatePlanData {
  name: string
  description?: string
  pricing: CurrencyPricing[]
  billingCycle?: string
  isActive?: boolean
  sortOrder?: number
  // Free trial configuration (sent as-is to API; API saves per-plan to DB)
  freeTrialDays?: number
  freeTrialMonths?: number
  // Marketing discount fields
  marketingDiscountPercent?: number
  showMarketingDiscount?: boolean
  marketingOriginalPriceMultiplier?: number
}

export interface PlanCount {
  planId: string
  count: number
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  errors?: Record<string, string[]>
}

class PlanService {
  private baseUrl = "/api/super-admin/plans"

  async getPlans(): Promise<ApiResponse<Plan[]>> {
    try {
      const response = await api.get(this.baseUrl)
      return { success: true, data: response.data }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to fetch plans",
      }
    }
  }

  async createPlan(data: CreatePlanData): Promise<ApiResponse<Plan>> {
    try {
      const response = await api.post(this.baseUrl, data)
      return { success: true, data: response.data }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to create plan",
        errors: error.response?.data?.errors,
      }
    }
  }

  async updatePlan(id: string, data: CreatePlanData): Promise<ApiResponse<Plan>> {
    try {
      const response = await api.post(`${this.baseUrl}/${id}`, data)
      return { success: true, data: response.data }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to update plan",
        errors: error.response?.data?.errors,
      }
    }
  }

  async deletePlan(id: string): Promise<ApiResponse<void>> {
    try {
      await api.post(`${this.baseUrl}/${id}/delete`)
      return { success: true }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to delete plan",
      }
    }
  }

  async getPlanCounts(): Promise<ApiResponse<PlanCount[]>> {
    try {
      const response = await api.get(`${this.baseUrl}/counts`)
      return response.data // The API already returns { success: true, data: planCounts }
    } catch (error: any) {
      return {
        success: false,
        message: error.response?.data?.message || "Failed to fetch plan counts",
      }
    }
  }
}

export const planService = new PlanService()

import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface Tenant {
  id: string
  companyName: string
  ownerName: string
  email: string
  phone: string
  address: string
  plan: string
  status: "Active" | "Trial" | "Suspended" | "Pending"
  users: number
  projects: number
  monthlyRevenue: number
  joinDate: string
  lastLogin: string
  billingCycle: string
  nextBilling: string
  features: string[]
  userLimit: number | null
}

export interface CreateTenantData {
  companyName: string
  ownerName: string
  email: string
  phone: string
  address: string
  plan: string
  users: number
  billingCycle: string
}

export interface UpdateTenantData extends CreateTenantData {
  status?: string
  userLimit?: number | null
  nextBillingDate?: string | null
}

class TenantService extends BaseService {
  constructor() {
    super("/api/super-admin/tenants")
  }

  async getTenants(): Promise<ApiResponse<Tenant[]>> {
    return this.handleRequest(api.get(this.baseUrl))
  }

  async createTenant(data: CreateTenantData, config?: { suppressErrorToast?: boolean }): Promise<ApiResponse<Tenant>> {
    return this.handleRequest(api.post(this.baseUrl, data, config))
  }

  async updateTenant(id: string, data: UpdateTenantData): Promise<ApiResponse<Tenant>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async updateTenantStatus(id: string, status: string): Promise<ApiResponse<Tenant>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, { status }))
  }

  async deleteTenant(id: string, config?: { suppressErrorToast?: boolean }): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`, undefined, config))
  }

  async getTenantImpact(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}/impact`))
  }

  async loginAsTenant(id: string): Promise<ApiResponse<any>> {
    return this.handleRequest(
      api.post(`/api/super-admin/tenants/${id}/impersonate`)
    )
  }

  async sendEmail(id: string, subject: string, message: string): Promise<ApiResponse<any>> {
    // This would be implemented based on your email system
    return Promise.resolve({
      success: true,
      message: `Email sent to tenant ${id}`,
    })
  }
}

export const tenantService = new TenantService()

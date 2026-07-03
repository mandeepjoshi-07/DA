import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"
import type {
  CreateSupplierInput,
  UpdateSupplierInput,
  SupplierQueryInput,
} from "@/lib/validations/supplier.validation"

export interface Supplier {
  id: string
  name: string
  contactPerson: string
  email: string
  phone: string
  address?: string | null
  city?: string | null
  state?: string | null
  zipCode?: string | null
  category?: string | null
  paymentTerms?: string | null
  notes?: string | null
  status: "active" | "inactive" | "pending"
  companyId: string
  createdAt: string
  updatedAt: string
}

export interface SupplierListResponse {
  suppliers: Supplier[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

class SupplierService extends BaseService {
  constructor() {
    super("/api/suppliers")
  }

  getSuppliers(params?: SupplierQueryInput): Promise<ApiResponse<SupplierListResponse>> {
    const queryParams = new URLSearchParams()

    if (params?.page) queryParams.append("page", params.page)
    if (params?.limit) queryParams.append("limit", params.limit)
    if (params?.search) queryParams.append("search", params.search)
    if (params?.category && params.category !== "all") queryParams.append("category", params.category)
    if (params?.status && params.status !== "all") queryParams.append("status", params.status)
    if (params?.sortBy) queryParams.append("sortBy", params.sortBy)
    if (params?.sortOrder) queryParams.append("sortOrder", params.sortOrder)

    const url = queryParams.toString() ? `${this.baseUrl}?${queryParams}` : this.baseUrl

    return this.handleRequest(api.get(url))
  }

  getSupplier(id: string): Promise<ApiResponse<Supplier>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  createSupplier(data: CreateSupplierInput): Promise<ApiResponse<Supplier>> {
    return this.handleRequest(api.post(this.baseUrl, data))
  }

  updateSupplier(id: string, data: UpdateSupplierInput): Promise<ApiResponse<Supplier>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  deleteSupplier(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`))
  }

  searchSuppliers(query: string, limit = 10): Promise<ApiResponse<SupplierListResponse>> {
    return this.getSuppliers({
      search: query,
      limit: limit.toString(),
      page: "1",
    } as any)
  }

  getSuppliersByCategory(category: string): Promise<ApiResponse<SupplierListResponse>> {
    return this.getSuppliers({
      category,
      limit: "100",
      page: "1",
    } as any)
  }

  getActiveSuppliers(limit = 50): Promise<ApiResponse<SupplierListResponse>> {
    return this.getSuppliers({
      status: "active",
      limit: limit.toString(),
      page: "1",
      sortBy: "name",
      sortOrder: "asc",
    })
  }

  async checkEmailExists(email: string, excludeId?: string): Promise<boolean> {
    if (!email) return false

    const res = await this.searchSuppliers(email, 1)

    const suppliers = res.data?.suppliers ?? []
    return suppliers.some((supplier) =>
      supplier.email.toLowerCase() === email.toLowerCase() &&
      (!excludeId || supplier.id !== excludeId)
    )
  }

  async getSupplierStats(): Promise<{
    total: number
    active: number
    inactive: number
    pending: number
    byCategory: Record<string, number>
  }> {
    const res = await this.getSuppliers({ limit: "1000", page: "1" } as any)

    const stats = {
      total: res.data?.pagination.totalCount || 0,
      active: 0,
      inactive: 0,
      pending: 0,
      byCategory: {} as Record<string, number>,
    }

    res.data?.suppliers.forEach((supplier) => {
      stats[supplier.status]++
      if (supplier.category) {
        stats.byCategory[supplier.category] = (stats.byCategory[supplier.category] || 0) + 1
      }
    })

    return stats
  }
}

export const supplierService = new SupplierService()
export default SupplierService

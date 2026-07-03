import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface InventoryItem {
  id: string
  name: string
  description?: string
  sku?: string
  category: string
  unit: string
  brand?: string
  model?: string
  specifications?: string
  quantity: number
  minStock: number
  unitPrice?: number
  capacity?: number
  location?: string
  status: string
  companyId: string
  supplierId?: string
  supplier?: {
    id: string
    name: string
  }
  createdAt: string
  updatedAt: string
  isPurchased?: boolean
}

export interface CreateInventoryItemRequest {
  name: string
  description?: string
  sku?: string
  category: string
  unit: string
  brand?: string
  model?: string
  specifications?: string
  quantity?: number
  minStock?: number
  unitPrice?: number
  capacity?: number
  location?: string
  status?: string
  supplierId?: string
}

export interface UpdateInventoryItemRequest {
  name?: string
  description?: string
  sku?: string
  category?: string
  unit?: string
  brand?: string
  model?: string
  specifications?: string
  quantity?: number
  minStock?: number
  unitPrice?: number
  capacity?: number
  location?: string
  status?: string
  supplierId?: string
}

class InventoryItemService extends BaseService {
  constructor() {
    super("/api/inventory-items")
  }

  async getInventoryItems(params?: {
    page?: number
    limit?: number
    search?: string
    category?: string
    status?: string
    supplierId?: string
    sortBy?: string
    sortOrder?: string
  }): Promise<ApiResponse<{
    items: InventoryItem[]
    pagination: {
      page: number
      limit: number
      totalCount: number
      totalPages: number
      hasNext: boolean
      hasPrev: boolean
    }
  }>> {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append("page", params.page.toString())
    if (params?.limit) searchParams.append("limit", params.limit.toString())
    if (params?.search) searchParams.append("search", params.search)
    if (params?.category) searchParams.append("category", params.category)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.supplierId) searchParams.append("supplierId", params.supplierId)
    if (params?.sortBy) searchParams.append("sortBy", params.sortBy)
    if (params?.sortOrder) searchParams.append("sortOrder", params.sortOrder)

    const url = searchParams.toString() ? `${this.baseUrl}?${searchParams}` : this.baseUrl
    return this.handleRequest(api.get(url))
  }

  async createInventoryItem(itemData: CreateInventoryItemRequest): Promise<ApiResponse<InventoryItem>> {
    return this.handleRequest(api.post(this.baseUrl, itemData))
  }

  async updateInventoryItem(id: string, itemData: UpdateInventoryItemRequest): Promise<ApiResponse<InventoryItem>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, itemData))
  }

  async deleteInventoryItem(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`))
  }

  async getInventoryItem(id: string): Promise<ApiResponse<InventoryItem>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  async getInventoryStats(): Promise<ApiResponse<{
    totalItems: number
    activeItems: number
    lowStockItems: number
    totalValue: number
    categories: Array<{
      category: string
      count: number
    }>
  }>> {
    return this.handleRequest(api.get(`${this.baseUrl}/stats`))
  }

  async checkSkuExists(sku: string, excludeId?: string): Promise<ApiResponse<{ exists: boolean }>> {
    const params = new URLSearchParams({ sku })
    if (excludeId) params.append("excludeId", excludeId)
    return this.handleRequest(api.get(`${this.baseUrl}/check-sku?${params}`))
  }
}

export const inventoryItemService = new InventoryItemService()

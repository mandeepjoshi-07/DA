import { BaseService } from "./base.service"
import type { ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface PurchaseOrder {
  id: string
  orderNumber: string
  supplier: {
    id: string
    name: string
    contactPerson: string
    email: string
  }
  orderDate: string
  expectedDeliveryDate?: string
  status: "draft" | "sent" | "confirmed" | "delivered" | "cancelled" | 'partially_received'
  totalAmount: number
  taxRate?: number | null
  taxAmount?: number | null
  currency?: string
  notes?: string
  items: PurchaseOrderItem[]
  emailSentAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface PurchaseOrderItem {
  id: string
  item: {
    id: string
    name: string
    unit: string
    brand?: string
    model?: string
    specifications?: string
  }
  quantity: number
  unitPrice: number
  totalPrice: number
  specifications?: string
}

export interface CreatePurchaseOrderData {
  supplierId: string
  orderNumber: string
  orderDate: string
  expectedDeliveryDate?: string
  status?: "draft" | "sent" | "confirmed" | "delivered" | "cancelled" | 'partially_received'
  currency?: string
  notes?: string
  taxRate?: number
  taxAmount?: number
  items: {
    itemId: string
    quantity: number
    unitPrice: number
    totalPrice: number
    specifications?: string
  }[]
}

export interface UpdatePurchaseOrderData {
  status?: "draft" | "sent" | "confirmed" | "delivered" | "cancelled" | "partially_received"
  expectedDeliveryDate?: string
  notes?: string
}

export interface PurchaseOrderFilters {
  page?: number
  limit?: number
  search?: string
  status?: string
  supplierId?: string
  dateFrom?: string
  dateTo?: string
  sortBy?: "orderDate" | "orderNumber" | "totalAmount" | "status"
  sortOrder?: "asc" | "desc"
}

export interface PurchaseOrderListResponse {
  purchaseOrders: PurchaseOrder[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export interface PurchaseOrderStats {
  totalOrders: number
  totalAmount: number
  draftOrders: number
  confirmedOrders: number
  deliveredOrders: number
  cancelledOrders: number
  averageOrderValue: number
}

class PurchaseOrderService extends BaseService {
  constructor() {
    super("/api/purchase-orders")
  }

  async getPurchaseOrders(filters?: PurchaseOrderFilters): Promise<ApiResponse<PurchaseOrderListResponse>> {
    const params = new URLSearchParams()

    if (filters?.page) params.append("page", filters.page.toString())
    if (filters?.limit) params.append("limit", filters.limit.toString())
    if (filters?.search) params.append("search", filters.search)
    if (filters?.status && filters.status !== "all") params.append("status", filters.status)
    if (filters?.supplierId) params.append("supplierId", filters.supplierId)
    if (filters?.dateFrom) params.append("dateFrom", filters.dateFrom)
    if (filters?.dateTo) params.append("dateTo", filters.dateTo)
    if (filters?.sortBy) params.append("sortBy", filters.sortBy)
    if (filters?.sortOrder) params.append("sortOrder", filters.sortOrder)

    const url = params.toString() ? `${this.baseUrl}?${params}` : this.baseUrl
    return this.handleRequest(api.get(url))
  }

  async getPurchaseOrderById(id: string): Promise<ApiResponse<PurchaseOrder>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  async createPurchaseOrder(data: CreatePurchaseOrderData): Promise<ApiResponse<PurchaseOrder>> {
    return this.handleRequest(api.post(this.baseUrl, data))
  }

  async updatePurchaseOrder(id: string, data: UpdatePurchaseOrderData): Promise<ApiResponse<PurchaseOrder>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async deletePurchaseOrder(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`))
  }

  async getPurchaseOrderStats(): Promise<ApiResponse<PurchaseOrderStats>> {
    return this.handleRequest(api.get(`${this.baseUrl}/stats`))
  }

  async duplicatePurchaseOrder(id: string): Promise<ApiResponse<PurchaseOrder>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/duplicate`))
  }

  async exportPurchaseOrders(filters?: PurchaseOrderFilters): Promise<ApiResponse<{ downloadUrl: string }>> {
    const params = new URLSearchParams()

    if (filters?.search) params.append("search", filters.search)
    if (filters?.status && filters.status !== "all") params.append("status", filters.status)
    if (filters?.supplierId) params.append("supplierId", filters.supplierId)

    const url = params.toString() ? `${this.baseUrl}/export?${params}` : `${this.baseUrl}/export`
    return this.handleRequest(api.get(url))
  }
}

export const purchaseOrderService = new PurchaseOrderService()

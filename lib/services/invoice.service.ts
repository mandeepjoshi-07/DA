import { BaseService } from "./base.service"
import type { ApiResponse, PaginatedResponse } from "./base.service"
import type {
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceQueryInput,
  MarkAsPaidInput,
} from "@/lib/validations/invoice.validation"
import api from "@/lib/axios"

export interface Invoice {
  id: string
  invoiceNumber: string
  status: string
  issueDate: string
  dueDate: string
  subtotal: number
  total: number
  receivedAmount?: number
  notes?: string
  milestone?: string
  paymentTerms?: string
  clientName?: string
  clientEmail?: string
  clientPhone?: string
  clientAddress?: string
  createdAt: string
  updatedAt: string
  companyId: string
  projectId?: string
  createdBy?: string
  currency?: string
  project?: {
    id: string
    name: string
    clientName: string
    clientEmail?: string
  }
  items: InvoiceItem[]
  paymentDate?: string
  paymentMethod?: string
  paymentReference?: string
}

export interface InvoiceItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  total: number
  receivedAmount?: number
  inventoryItemId?: string
  inventoryItem?: {
    id: string
    name: string
    sku?: string
  }
}

export interface InvoiceStats {
  totalInvoices: number
  totalRevenue: number
  pendingAmount: number
  overdueAmount: number
  paidInvoices: number
  draftInvoices: number
  sentInvoices: number
  overdueInvoices: number
  averageInvoiceValue: number
  revenueByCurrency: Array<{ currency: string; amount: number }>
  pendingByCurrency: Array<{ currency: string; amount: number }>
  overdueByCurrency: Array<{ currency: string; amount: number }>
  monthlyRevenue: Array<{
    month: string
    revenue: number
    count: number
  }>
}

export class InvoiceService extends BaseService {
  constructor() {
    super("/api/invoices")
  }

  async getInvoices(params?: InvoiceQueryInput): Promise<ApiResponse<PaginatedResponse<Invoice>>> {
    const searchParams = new URLSearchParams()

    if (params?.page) searchParams.append("page", params.page)
    if (params?.limit) searchParams.append("limit", params.limit)
    if (params?.search) searchParams.append("search", params.search)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.projectId) searchParams.append("projectId", params.projectId)
    if ((params as any)?.invoiceType) searchParams.append("invoiceType", (params as any).invoiceType)
    if (params?.dateFrom) searchParams.append("dateFrom", params.dateFrom)
    if (params?.dateTo) searchParams.append("dateTo", params.dateTo)
    if (params?.sortBy) searchParams.append("sortBy", params.sortBy)
    if (params?.sortOrder) searchParams.append("sortOrder", params.sortOrder)

    const url = searchParams.toString() ? `${this.baseUrl}?${searchParams.toString()}` : this.baseUrl
    return api.get<PaginatedResponse<Invoice>>(url) as any
  }

  async getInvoice(id: string): Promise<ApiResponse<Invoice>> {
    return api.get<Invoice>(`${this.baseUrl}/${id}`) as any
  }

  async createInvoice(data: CreateInvoiceInput): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(this.baseUrl, data) as any
  }

  async updateInvoice(id: string, data: UpdateInvoiceInput | FormData): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/update`, data) as any
  }

  async deleteInvoice(id: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/delete`) as any
  }

  async duplicateInvoice(id: string): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/duplicate`) as any
  }

  async markAsPaid(id: string, data: MarkAsPaidInput): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/mark-paid`, data) as any
  }

  async addPayment(id: string, data: {
    paymentAmount: number
    paymentDate?: string
    paymentMethod: string
    paymentReference?: string
    notes?: string
  }): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/add-payment`, data) as any
  }

  async cancelInvoice(id: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/cancel`) as any
  }

  async sendInvoice(id: string, email?: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/send`, { email }) as any
  }

  async getInvoiceStats(): Promise<ApiResponse<InvoiceStats>> {
    return api.get<InvoiceStats>(`${this.baseUrl}/stats`) as any
  }

  async downloadInvoicePDF(id: string): Promise<ApiResponse<{ url: string }>> {
    return api.get<{ url: string }>(`${this.baseUrl}/${id}/pdf`) as any
  }

  async exportInvoices(params?: InvoiceQueryInput): Promise<ApiResponse<{ url: string }>> {
    const searchParams = new URLSearchParams()

    if (params?.search) searchParams.append("search", params.search)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.projectId) searchParams.append("projectId", params.projectId)

    const url = searchParams.toString()
      ? `${this.baseUrl}/export?${searchParams.toString()}`
      : `${this.baseUrl}/export`

    return api.get<{ url: string }>(url) as any
  }
}


export class BillingInvoiceService extends BaseService {
  constructor() {
    super("/api/billingInvoices")
  }

  async getInvoices(params?: InvoiceQueryInput): Promise<ApiResponse<PaginatedResponse<Invoice>>> {
    const searchParams = new URLSearchParams()

    if (params?.page) searchParams.append("page", params.page)
    if (params?.limit) searchParams.append("limit", params.limit)
    if (params?.search) searchParams.append("search", params.search)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.projectId) searchParams.append("projectId", params.projectId)
    if ((params as any)?.invoiceType) searchParams.append("invoiceType", (params as any).invoiceType)
    if (params?.sortBy) searchParams.append("sortBy", params.sortBy)
    if (params?.sortOrder) searchParams.append("sortOrder", params.sortOrder)

    const url = searchParams.toString() ? `${this.baseUrl}?${searchParams.toString()}` : this.baseUrl
    return api.get<PaginatedResponse<Invoice>>(url) as any
  }

  async getInvoice(id: string): Promise<ApiResponse<Invoice>> {
    return api.get<Invoice>(`${this.baseUrl}/${id}`) as any
  }

  async createInvoice(data: CreateInvoiceInput): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(this.baseUrl, data) as any
  }

  async updateInvoice(id: string, data: UpdateInvoiceInput): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/update`, data) as any
  }

  async deleteInvoice(id: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/delete`) as any
  }

  async duplicateInvoice(id: string): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/duplicate`) as any
  }

  async markAsPaid(id: string, data: MarkAsPaidInput): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/mark-paid`, data) as any
  }

  async addPayment(id: string, data: {
    paymentAmount: number
    paymentDate?: string
    paymentMethod: string
    paymentReference?: string
    notes?: string
  }): Promise<ApiResponse<Invoice>> {
    return api.post<Invoice>(`${this.baseUrl}/${id}/add-payment`, data) as any
  }

  async cancelInvoice(id: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/cancel`) as any
  }

  async sendInvoice(id: string, email?: string): Promise<ApiResponse<void>> {
    return api.post<void>(`${this.baseUrl}/${id}/send`, { email }) as any
  }

  async getInvoiceStats(): Promise<ApiResponse<InvoiceStats>> {
    return api.get<InvoiceStats>(`${this.baseUrl}/stats`) as any
  }

  async downloadInvoicePDF(id: string): Promise<ApiResponse<{ url: string }>> {
    return api.get<{ url: string }>(`${this.baseUrl}/${id}/pdf`) as any
  }

  async exportInvoices(params?: InvoiceQueryInput): Promise<ApiResponse<{ url: string }>> {
    const searchParams = new URLSearchParams()

    if (params?.search) searchParams.append("search", params.search)
    if (params?.status) searchParams.append("status", params.status)
    if (params?.projectId) searchParams.append("projectId", params.projectId)

    const url = searchParams.toString()
      ? `${this.baseUrl}/export?${searchParams.toString()}`
      : `${this.baseUrl}/export`

    return api.get<{ url: string }>(url) as any
  }
}

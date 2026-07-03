import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"
import type { ClientCreateInput, ClientUpdateInput, ClientListQueryInput } from "@/lib/validations/client.validation"

export interface ClientDto {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  companyName?: string | null
  address?: string | null
  notes?: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ClientListResponse {
  data: ClientDto[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

class ClientService extends BaseService {
  constructor() {
    super("/api/clients")
  }

  list(params?: ClientListQueryInput): Promise<ApiResponse<ClientListResponse>> {
    const query = new URLSearchParams()
    if (params?.page) query.append("page", params.page)
    if (params?.limit) query.append("limit", params.limit)
    if (params?.search) query.append("search", params.search)
    if (params?.isActive) query.append("isActive", params.isActive)
    if (params?.includeDeleted) query.append("includeDeleted", params.includeDeleted)
    if (params?.sortBy) query.append("sortBy", params.sortBy)
    if (params?.sortOrder) query.append("sortOrder", params.sortOrder)
    const url = query.toString() ? `${this.baseUrl}?${query}` : this.baseUrl
    return this.handleRequest(api.get(url))
  }

  get(id: string): Promise<ApiResponse<ClientDto>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  getAllLite(limit = 100): Promise<ApiResponse<Array<{ id: string; name: string; email?: string; phone?: string }>>> {
    return this.handleRequest(api.get(`${this.baseUrl}/all?limit=${limit}`))
  }

  getAllActive(): Promise<ApiResponse<Array<{ id: string; name: string; email?: string; phone?: string }>>> {
    return this.handleRequest(api.get(`${this.baseUrl}/active`))
  }

  createClient(data: ClientCreateInput): Promise<ApiResponse<ClientDto>> {
    return this.handleRequest(api.post(this.baseUrl, { action: "create", payload: data }, { suppressErrorToast: true } as any))
  }

  updateClient(id: string, data: Omit<ClientUpdateInput, "id">): Promise<ApiResponse<ClientDto>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}`, { action: "update", payload: data }, { suppressErrorToast: true } as any))
  }

  softDelete(id: string): Promise<ApiResponse<ClientDto>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}`, { action: "softDelete", payload: { id } }))
  }

  restore(id: string): Promise<ApiResponse<ClientDto>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}`, { action: "restore", payload: { id } }))
  }
}

export const clientService = new ClientService()
export default ClientService



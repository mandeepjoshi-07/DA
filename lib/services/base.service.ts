import api from "@/lib/axios"
import type { AxiosResponse } from "axios"

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  errors?: Record<string, string[]>
}

export interface PaginationParams {
  page?: number
  limit?: number
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  filters?: Record<string, any>
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export class BaseService {
  protected baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  protected async handleRequest<T>(request: Promise<AxiosResponse>): Promise<ApiResponse<T>> {
    try {
      const response = await request
      return {
        success: true,
        data: response.data,
        message: response.data.message || "Operation successful",
      }
    } catch (error: any) {
      console.error("API Error:", error)

      // Handle timeout errors specifically
      if (error.isTimeout || error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        return {
          success: false,
          message: "Request timed out. The server is taking too long to respond. Please try again.",
        }
      }

      const status = error.response?.status as number | undefined
      const data = error.response?.data as
        | {
            message?: string
            error?: string
            errors?: Record<string, string[]>
            [key: string]: any
          }
        | undefined

      // 1) Prefer explicit server message
      let message = data?.message?.toString().trim()

      // 2) Fallback to explicit server error field
      if (!message) {
        message = data?.error?.toString().trim()
      }

      // 3) If still no message, derive a helpful one by status
      if (!message) {
        if (status === 401) message = "Your session has expired. Please sign in again."
        else if (status === 403) message = "You do not have permission to perform this action."
        else if (status === 404) message = "Requested resource was not found."
        else if (status && status >= 500) message = "A server error occurred. Please try again later."
        else message = error.message || "A network error occurred. Please check your connection and try again."
      }

      // Pass through validation/details if provided
      const errors = data?.errors

      return {
        success: false,
        message,
        errors,
      }
    }
  }

  protected buildQueryParams(params: PaginationParams): string {
    const searchParams = new URLSearchParams()

    if (params.page) searchParams.append("page", params.page.toString())
    if (params.limit) searchParams.append("limit", params.limit.toString())
    if (params.search) searchParams.append("search", params.search)
    if (params.sortBy) searchParams.append("sortBy", params.sortBy)
    if (params.sortOrder) searchParams.append("sortOrder", params.sortOrder)

    if (params.filters) {
      Object.entries(params.filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          searchParams.append(key, value.toString())
        }
      })
    }

    return searchParams.toString()
  }

  async getAll<T>(params?: PaginationParams): Promise<ApiResponse<PaginatedResponse<T>>> {
    const queryString = params ? this.buildQueryParams(params) : ""
    const url = queryString ? `${this.baseUrl}?${queryString}` : this.baseUrl
    return this.handleRequest<PaginatedResponse<T>>(api.get(url))
  }

  async getById<T>(id: string): Promise<ApiResponse<T>> {
    return this.handleRequest<T>(api.get(`${this.baseUrl}/${id}`))
  }

  async create<T>(data: any): Promise<ApiResponse<T>> {
    return this.handleRequest<T>(api.post(this.baseUrl, data))
  }

  async update<T>(id: string, data: any): Promise<ApiResponse<T>> {
    return this.handleRequest<T>(api.post(`${this.baseUrl}/${id}/update`, data))
  }

  async delete<T>(id: string): Promise<ApiResponse<T>> {
    return this.handleRequest<T>(api.post(`${this.baseUrl}/${id}/delete`))
  }
}

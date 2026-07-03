import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface User {
  id: string
  firstName: string
  lastName: string
  name: string
  email: string
  role: string
  status: string
  avatar?: string
  lastActive: string
  phone?: string
  department?: string
  joinDate: string
  tenant?: string
  tenantId?: string
  permissions?: string[]
  lastLogin?: string
}

export interface CreateUserRequest {
  name: string
  email: string
  role: string
  phone?: string
  department?: string
  tenant?: string
  password?: string
  permissions?: string[]
}

export interface UpdateUserRequest {
  name?: string
  email?: string
  role?: string
  phone?: string
  department?: string
  status?: string
  password?: string
  permissions?: string[]
}

class UserService extends BaseService {
  constructor() {
    super("/api/super-admin/users")
  }

  async getUsers(params?: { limit?: number; role?: string }): Promise<ApiResponse<{ users: User[] }>> {
    return this.handleRequest(api.get(this.baseUrl, { params }))
  }

  async createUser(userData: CreateUserRequest): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(this.baseUrl, userData))
  }

  async updateUser(id: string, userData: UpdateUserRequest): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, userData))
  }

  async deleteUser(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/delete`))
  }

  async resetPassword(id: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/reset-password`, {}))
  }

  async changePassword(id: string, newPassword: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/change-password`, { password: newPassword }))
  }

  async getUserById(id: string): Promise<ApiResponse<User>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}`))
  }

  async updateUserStatus(id: string, status: string): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, { status }))
  }

  async updateUserRole(id: string, role: string): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/update`, { role }))
  }

  async getUsersByTenant(tenantId: string): Promise<ApiResponse<User[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}?tenantId=${tenantId}`))
  }

  async bulkUpdateUsers(userIds: string[], updates: Partial<UpdateUserRequest>): Promise<ApiResponse<User[]>> {
    return this.handleRequest(api.post(`${this.baseUrl}/bulk/update`, { userIds, updates }))
  }

  async exportUsers(format: "csv" | "excel" = "csv"): Promise<ApiResponse<Blob>> {
    return this.handleRequest(api.get(`${this.baseUrl}/export?format=${format}`, { responseType: "blob" }))
  }

  async importUsers(file: File): Promise<ApiResponse<{ imported: number; errors: string[] }>> {
    const formData = new FormData()
    formData.append("file", file)
    return this.handleRequest(
      api.post(`${this.baseUrl}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    )
  }

  async getUserActivity(id: string): Promise<ApiResponse<any[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/${id}/activity`))
  }

  async suspendUser(id: string, reason?: string): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/suspend`, { reason }))
  }

  async unsuspendUser(id: string): Promise<ApiResponse<User>> {
    return this.handleRequest(api.post(`${this.baseUrl}/${id}/unsuspend`, {}))
  }
}

export const userService = new UserService()

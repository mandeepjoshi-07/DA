import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface BloggerProfileData {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
}

export interface UpdateBloggerProfileRequest {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
}

export interface BloggerSecuritySettings {
  twoFactorEnabled: boolean
  emailNotifications: boolean
  smsNotifications: boolean
  loginAlerts: boolean
  sessionTimeout: number
  allowedIPs?: string
}

export interface BloggerActivityLog {
  id: number
  action: string
  description: string
  timestamp: string
  ip: string
  status: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

class BloggerProfileService extends BaseService {
  constructor() {
    super("/api/blogger/profile")
  }

  async getProfile(): Promise<ApiResponse<BloggerProfileData>> {
    return this.handleRequest(api.get(this.baseUrl))
  }

  async updateProfile(profileData: UpdateBloggerProfileRequest): Promise<ApiResponse<BloggerProfileData>> {
    return this.handleRequest(api.post(`${this.baseUrl}/update`, profileData))
  }

  async changePassword(passwordData: ChangePasswordRequest): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/password/update`, passwordData))
  }

  async getSecuritySettings(): Promise<ApiResponse<BloggerSecuritySettings>> {
    return this.handleRequest(api.get(`${this.baseUrl}/security`))
  }

  async updateSecuritySettings(settings: BloggerSecuritySettings): Promise<ApiResponse<BloggerSecuritySettings>> {
    return this.handleRequest(api.post(`${this.baseUrl}/security/update`, settings))
  }

  async getRecentActivity(): Promise<ApiResponse<BloggerActivityLog[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/activity`))
  }
}

export const bloggerProfileService = new BloggerProfileService()


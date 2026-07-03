import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface SuperAdminProfileData {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  title: string
  department: string
  location?: string
  bio?: string
  timezone?: string
  language?: string
  avatar?: string
}

export interface UpdateSuperAdminProfileRequest {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  title?: string
  department?: string
  location?: string
  bio?: string
  timezone?: string
  language?: string
}

export interface SuperAdminSecuritySettings {
  twoFactorEnabled: boolean
  emailNotifications: boolean
  smsNotifications: boolean
  loginAlerts: boolean
  sessionTimeout: number
  allowedIPs?: string
}

export interface SuperAdminActivityLog {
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

class SuperAdminProfileService extends BaseService {
  constructor() {
    super("/api/super-admin/profile")
  }

  async getProfile(): Promise<ApiResponse<SuperAdminProfileData>> {
    return this.handleRequest(api.get(this.baseUrl))
  }

  async updateProfile(profileData: UpdateSuperAdminProfileRequest): Promise<ApiResponse<SuperAdminProfileData>> {
    return this.handleRequest(api.post(`${this.baseUrl}/update`, profileData))
  }

  async changePassword(passwordData: ChangePasswordRequest): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/password/update`, passwordData))
  }

  async getSecuritySettings(): Promise<ApiResponse<SuperAdminSecuritySettings>> {
    return this.handleRequest(api.get(`${this.baseUrl}/security`))
  }

  async updateSecuritySettings(settings: SuperAdminSecuritySettings): Promise<ApiResponse<SuperAdminSecuritySettings>> {
    return this.handleRequest(api.post(`${this.baseUrl}/security/update`, settings))
  }

  async getRecentActivity(): Promise<ApiResponse<SuperAdminActivityLog[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/activity`))
  }

  async uploadAvatar(file: File): Promise<ApiResponse<{ avatarUrl: string }>> {
    const formData = new FormData()
    formData.append("avatar", file)
    return this.handleRequest(
      api.post(`${this.baseUrl}/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    )
  }

  async deleteAvatar(): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/avatar/delete`))
  }

  async enable2FA(): Promise<ApiResponse<{ qrCode: string; secret: string }>> {
    return this.handleRequest(api.post(`${this.baseUrl}/2fa/enable`, {}))
  }

  async verify2FA(token: string): Promise<ApiResponse<{ backupCodes: string[] }>> {
    return this.handleRequest(api.post(`${this.baseUrl}/2fa/verify`, { token }))
  }

  async disable2FA(password: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/2fa/disable`, { password }))
  }

  async generateBackupCodes(): Promise<ApiResponse<{ backupCodes: string[] }>> {
    return this.handleRequest(api.post(`${this.baseUrl}/2fa/backup-codes`, {}))
  }

  async getLoginHistory(): Promise<ApiResponse<any[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/login-history`))
  }

  async revokeAllSessions(): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/revoke-sessions`, {}))
  }

  async exportActivityLog(format: "csv" | "pdf" = "csv"): Promise<ApiResponse<Blob>> {
    return this.handleRequest(api.get(`${this.baseUrl}/activity/export?format=${format}`, { responseType: "blob" }))
  }
}

export const superAdminProfileService = new SuperAdminProfileService()

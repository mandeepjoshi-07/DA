import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface ProfileData {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  company?: string
  position?: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  bio?: string
  website?: string
  license?: string
  avatar?: string
}

export interface UpdateProfileRequest {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  company?: string
  position?: string
  address?: string
  city?: string
  state?: string
  zipCode?: string
  bio?: string
  website?: string
  license?: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface NotificationPreferences {
  emailNotifications: boolean
  smsNotifications: boolean
  projectUpdates: boolean
  invoiceReminders: boolean
  maintenanceAlerts: boolean
  systemUpdates: boolean
  marketingEmails: boolean
}

export interface SecuritySettings {
  twoFactorEnabled: boolean
  sessionTimeout: string
  loginAlerts: boolean
}

class ProfileService extends BaseService {
  constructor() {
    super("/api/profile")
  }

  async getProfile(): Promise<ApiResponse<ProfileData>> {
    return this.handleRequest(api.get(this.baseUrl))
  }

  async updateProfile(profileData: UpdateProfileRequest): Promise<ApiResponse<ProfileData>> {
    return this.handleRequest(api.post(`${this.baseUrl}/update`, profileData, { 
      suppressErrorToast: true,
      silent: true,
      headers: { 'X-Suppress-Error-Toast': 'true' }
    } as any))
  }

  async changePassword(passwordData: ChangePasswordRequest): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/password/update`, passwordData))
  }

  async getNotificationPreferences(): Promise<ApiResponse<NotificationPreferences>> {
    return this.handleRequest(api.get(`${this.baseUrl}/notifications`))
  }

  async updateNotificationPreferences(
    preferences: NotificationPreferences,
  ): Promise<ApiResponse<NotificationPreferences>> {
    return this.handleRequest(api.post(`${this.baseUrl}/notifications/update`, preferences))
  }

  async getSecuritySettings(): Promise<ApiResponse<SecuritySettings>> {
    return this.handleRequest(api.get(`${this.baseUrl}/security`))
  }

  async updateSecuritySettings(settings: SecuritySettings): Promise<ApiResponse<SecuritySettings>> {
    return this.handleRequest(api.post(`${this.baseUrl}/security/update`, settings))
  }

  async getRecentActivity(params?: {
    page?: number
    limit?: number
    action?: string
    startDate?: string
    endDate?: string
  }): Promise<ApiResponse<{
    data: any[]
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
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.action) searchParams.append('action', params.action)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    
    const queryString = searchParams.toString()
    const url = queryString ? `${this.baseUrl}/activity?${queryString}` : `${this.baseUrl}/activity`
    
    return this.handleRequest(api.get(url))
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

  async exportProfile(format: "json" | "pdf" = "json"): Promise<ApiResponse<Blob>> {
    return this.handleRequest(api.get(`${this.baseUrl}/export?format=${format}`, { responseType: "blob" }))
  }

  async deleteAccount(password: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/delete`, { password }))
  }

  async requestDataExport(): Promise<ApiResponse<{ requestId: string }>> {
    return this.handleRequest(api.post(`${this.baseUrl}/data-export`, {}))
  }

  async getDataExportStatus(requestId: string): Promise<ApiResponse<{ status: string; downloadUrl?: string }>> {
    return this.handleRequest(api.get(`${this.baseUrl}/data-export/${requestId}`))
  }
}

export const profileService = new ProfileService()

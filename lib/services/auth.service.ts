import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface ForgotPasswordRequest {
  email: string
}

export interface VerifyOTPRequest {
  email: string
  otp: string
}

export interface ResetPasswordRequest {
  email: string
  otp: string
  newPassword: string
  confirmPassword: string
}

export interface LoginRequest {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterRequest {
  firstName: string
  lastName: string
  email: string
  password: string
  confirmPassword: string
  company?: string
  phone?: string
}

export interface AuthResponse {
  success: boolean
  message: string
  data?: any
}

export interface LoginResponse {
  user: {
    id: string
    email: string
    firstName: string
    lastName: string
    role: string
    avatar?: string
  }
  token: string
  refreshToken: string
  expiresIn: number
}

export interface RefreshTokenRequest {
  refreshToken: string
}

class AuthService extends BaseService {
  constructor() {
    super("/api/auth")
  }

  async login(data: LoginRequest): Promise<ApiResponse<LoginResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/login`, data))
  }

  async register(data: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/register`, data))
  }

  async logout(): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/logout`, {}))
  }

  async forgotPassword(data: ForgotPasswordRequest): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/forgot-password`, data))
  }

  async verifyOTP(data: VerifyOTPRequest): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/verify-otp`, data))
  }

  async resetPassword(data: ResetPasswordRequest): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/reset-password`, data))
  }

  async resendOTP(email: string): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/resend-otp`, { email }))
  }

  async refreshToken(data: RefreshTokenRequest): Promise<ApiResponse<LoginResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/refresh-token`, data))
  }

  async verifyEmail(token: string): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/verify-email`, { token }))
  }

  async resendVerificationEmail(email: string): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/resend-verification`, { email }))
  }

  async changePassword(data: {
    currentPassword: string
    newPassword: string
    confirmPassword: string
  }): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/change-password`, data))
  }

  async validateToken(token: string): Promise<ApiResponse<{ valid: boolean; user?: any }>> {
    return this.handleRequest(api.post(`${this.baseUrl}/validate-token`, { token }))
  }

  async getMe(): Promise<ApiResponse<any>> {
    return this.handleRequest(api.get(`${this.baseUrl}/me`))
  }

  async updateProfile(data: {
    firstName?: string
    lastName?: string
    phone?: string
    avatar?: string
  }): Promise<ApiResponse<any>> {
    return this.handleRequest(api.post(`${this.baseUrl}/profile/update`, data))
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

  async loginWith2FA(email: string, password: string, token: string): Promise<ApiResponse<LoginResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/login-2fa`, { email, password, token }))
  }

  async getLoginHistory(): Promise<ApiResponse<any[]>> {
    return this.handleRequest(api.get(`${this.baseUrl}/login-history`))
  }

  async revokeAllSessions(): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/revoke-sessions`, {}))
  }

  async deleteAccount(password: string): Promise<ApiResponse<void>> {
    return this.handleRequest(api.post(`${this.baseUrl}/account/delete`, { password }))
  }

  async checkEmailAvailability(email: string): Promise<ApiResponse<{ available: boolean }>> {
    return this.handleRequest(api.get(`${this.baseUrl}/check-email?email=${encodeURIComponent(email)}`))
  }

  async requestPasswordlessLogin(email: string): Promise<ApiResponse<AuthResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/passwordless-login`, { email }))
  }

  async verifyPasswordlessLogin(token: string): Promise<ApiResponse<LoginResponse>> {
    return this.handleRequest(api.post(`${this.baseUrl}/verify-passwordless`, { token }))
  }
}

export const authService = new AuthService()

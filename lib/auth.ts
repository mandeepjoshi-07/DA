import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { type NextRequest, NextResponse } from "next/server"
import { getUserWithCompany, getCompanyRolePermissions, prisma } from "./db"
import { getDefaultPermissions } from "./constants/role-permissions"

const JWT_SECRET = process.env.JWT_SECRET || "your-super-secret-jwt-key"
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || (JWT_SECRET + "-refresh") || (process.env.JWT_SECRET + "-refresh")

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return await bcrypt.compare(password, hashedPassword)
}

export function generateToken(userId: string, role: string, companyId?: string): string {
  return jwt.sign({ userId, role, companyId }, JWT_SECRET, { expiresIn: "7d" })
}

export function generateRefreshToken(userId: string, role: string, companyId?: string): string {
  return jwt.sign({ userId, role, companyId }, REFRESH_SECRET, { expiresIn: "30d" })
}

export function verifyToken(token: string): { userId: string, role: string, companyId?: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string, role: string, companyId?: string }
  } catch (e) {
    return null
  }
}

export function verifyRefreshToken(token: string): { userId: string, role: string, companyId?: string } | null {
  try {
    return jwt.verify(token, REFRESH_SECRET) as { userId: string, role: string, companyId?: string }
  } catch (e) {
    return null
  }
}

export async function getAuthenticatedUser(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    let token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
    if (!token) {
      token = (request.cookies.get("authToken")?.value || request.cookies.get("token")?.value) ?? null
    }
    if (!token) return null
    const decoded = verifyToken(token)
    if (!decoded) return null

    // Check if token has been revoked (logout blacklist)
    const revoked = await prisma.revokedToken.findUnique({ where: { token } })
    if (revoked) return null

    const user = await getUserWithCompany(decoded.userId)
    if (!user) return null
    return user
  } catch (error) {
    console.error("Auth error:", error)
    return null
  }
}

export async function getAuthenticatedWorker(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    let token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
    if (!token) {
      token = (request.cookies.get("workerToken")?.value || request.cookies.get("authToken")?.value || request.cookies.get("token")?.value) ?? null
    }
    if (!token) return null
    const decoded = verifyToken(token)
    if (!decoded) return null

    // Check if token has been revoked (logout blacklist)
    const revoked = await prisma.revokedToken.findUnique({ where: { token } })
    if (revoked) return null

    const user = await getUserWithCompany(decoded.userId)
    if (!user || user.role !== "worker") return null
    return user
  } catch (error) {
    console.error("Associate auth error:", error)
    return null
  }
}

export const createAuthResponse = async (token: string, user: any, refreshToken?: string) => {
  let permissions: string[] = []
  if (user.permissions) {
    try {
      permissions = Array.isArray(user.permissions) ? user.permissions : JSON.parse(user.permissions as string)
    } catch (e) {
      permissions = []
    }
  }
  if (permissions.length === 0 && user.companyId) {
    const defaults = await getCompanyRolePermissions(user.role, user.companyId)
    permissions = (defaults && defaults.length > 0) ? defaults : getDefaultPermissions(user.role)
  }
  const response = NextResponse.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        company: user.company,
        isActive: user.isActive,
        onboardingCompleted: user.onboardingCompleted,
        permissions: permissions,
      },
    },
    message: "Authentication successful",
  })

  if (refreshToken) {
    response.cookies.set("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: "/",
    })
  }

  return response
}

export const createLogoutResponse = () => {
  return NextResponse.json({
    success: true,
    message: "Logged out successfully",
  })
}

export const requireAuth = async (request: NextRequest) => {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 })
  return user
}

export const requireSuperAdmin = async (request: NextRequest) => {
  const user = await getAuthenticatedUser(request)
  if (!user || user.role !== "super_admin") return NextResponse.json({ success: false, error: "Super admin access required" }, { status: 403 })
  return user
}

export const requireSuperAdminOrBlogger = async (request: NextRequest) => {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
  const role = user.role?.toLowerCase() || ''
  if (role !== "super_admin" && role !== "super-admin" && role !== "blogger") {
    return NextResponse.json({ success: false, error: "Super admin or blogger access required" }, { status: 403 })
  }
  return user
}

export function getUserRoles(user: { role: string; roles?: unknown }): string[] {
  if (user.roles && Array.isArray(user.roles) && user.roles.length > 0) return user.roles as string[]
  return [user.role]
}

export function hasRole(user: { role: string; roles?: unknown }, role: string): boolean {
  return getUserRoles(user).includes(role)
}

export function hasAnyRole(user: { role: string; roles?: unknown }, roles: string[]): boolean {
  const userRoles = getUserRoles(user)
  return roles.some((r) => userRoles.includes(r))
}

export async function requireHrmsRole(request: NextRequest, allowedRoles: string[]) {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 })
  if (!hasAnyRole(user, [...allowedRoles, "admin"])) return NextResponse.json({ success: false, error: "HRMS access required" }, { status: 403 })
  return user
}
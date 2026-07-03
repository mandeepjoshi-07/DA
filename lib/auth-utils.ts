import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser, requireSuperAdmin } from "./auth"

/**
 * Helper function to get authenticated user from JWT token in headers
 * This replaces the old cookie-based authentication pattern
 */
export async function getAuthUser(request: NextRequest) {
  const user = await getAuthenticatedUser(request)
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return user
}

/**
 * Helper function to get authenticated super admin from JWT token in headers
 * This replaces the old cookie-based authentication pattern
 */
export async function getAuthSuperAdmin(request: NextRequest) {
  const user = await requireSuperAdmin(request)
  if (user instanceof NextResponse) return user
  return user
}

/**
 * Helper function to extract user ID from JWT token in headers
 * This replaces the old decoded.userId pattern
 */
export async function getUserId(request: NextRequest): Promise<string> {
  const user = await getAuthenticatedUser(request)
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user.id
}

/**
 * Helper function to extract user role from JWT token in headers
 * This replaces the old decoded.role pattern
 */
export async function getUserRole(request: NextRequest): Promise<string> {
  const user = await getAuthenticatedUser(request)
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user.role
}

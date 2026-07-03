import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin, createAuthResponse, generateToken } from "@/lib/auth"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Require super admin
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    // Await params in Next.js 15+
    const resolvedParams = await params
    const companyId = resolvedParams.id
    if (!companyId) {
      return Response.json({ success: false, error: "Missing company id" }, { status: 400 })
    }

    // Check if this is for a new window (private window login)
    const url = new URL(request.url)
    const newWindow = url.searchParams.get('newWindow') === 'true'

    // Prefer active owner/admin, then any active user, then any user (inactive) as last resort
    let targetUser = await prisma.user.findFirst({
      where: {
        companyId,
        isActive: true,
        role: { in: ["owner", "admin"] },
      },
      include: { company: true },
      orderBy: { createdAt: "asc" },
    })

    if (!targetUser) {
      targetUser = await prisma.user.findFirst({
        where: { companyId, isActive: true },
        include: { company: true },
        orderBy: { createdAt: "asc" },
      })
    }

    // Final fallback: any user including inactive — super admin can always impersonate
    if (!targetUser) {
      targetUser = await prisma.user.findFirst({
        where: { companyId },
        include: { company: true },
        orderBy: { createdAt: "asc" },
      })
    }

    if (!targetUser) {
      return Response.json({ success: false, error: "No users found for this tenant" }, { status: 404 })
    }

    // Generate a token for the target user (tenant user, not super admin)
    // Include companyId in token generation
    // IMPORTANT: This token is for the TENANT user (admin/owner role), NOT the super admin
    const token = generateToken(targetUser.id, targetUser.role, targetUser.companyId || undefined)
    
    console.log('Impersonating tenant user for new window:', {
      userId: targetUser.id,
      email: targetUser.email,
      role: targetUser.role, // Should be "admin" or "owner", NOT "super-admin"
      companyId: targetUser.companyId,
      companyName: targetUser.company?.name
    })
    
    // If newWindow is true, return token for use in new window
    if (newWindow) {
      return Response.json({
        success: true,
        data: {
          token,
          user: {
            id: targetUser.id,
            email: targetUser.email,
            firstName: targetUser.firstName,
            lastName: targetUser.lastName,
            role: targetUser.role, // This should be "admin" or "owner", NOT "super-admin"
            companyId: targetUser.companyId,
            company: targetUser.company,
            isActive: targetUser.isActive,
          },
        },
      })
    }

    // Otherwise, return auth response with cookie set (existing behavior)
    return createAuthResponse(token, targetUser)
  } catch (error) {
    console.error("Impersonation error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}



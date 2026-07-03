import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// POST with action: "update" | "delete"
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "super_admin", "hr_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const { id } = await params
    const existing: any[] = await prisma.$queryRaw`
      SELECT id, name, slug, color FROM hrms_roles
      WHERE id = ${id} AND companyId = ${user.companyId}
      LIMIT 1
    `
    if (existing.length === 0) {
      return NextResponse.json({ success: false, error: "Role not found" }, { status: 404 })
    }

    const role = existing[0]
    const body = await request.json()
    const { action, name, color, defaultPermissions } = body

    const VALID_FEATURE_MODULES = [
      "DASHBOARD","PROJECTS","ENQUIRIES","FINANCIAL","OPERATIONS",
      "MANAGEMENT","MOBILE_APP","WORKER_TRACKING","SUPPLIERS",
      "PURCHASE_ORDERS","RECEIVING","INVENTORY","MAINTENANCE",
      "ACCOUNTS","AI_ASSISTANT","HRMS",
    ]

    // ── DELETE ──────────────────────────────────────────
    if (action === "delete") {
      // Check if any employee uses this role slug
      const usersWithRole: any[] = await prisma.$queryRaw`
        SELECT COUNT(*) as count FROM users
        WHERE companyId = ${user.companyId} AND role = ${role.slug}
      `
      const count = Number(usersWithRole[0]?.count ?? 0)
      if (count > 0) {
        return NextResponse.json(
          { success: false, error: `Cannot delete — ${count} employee(s) have this role. Reassign them first.` },
          { status: 400 }
        )
      }

      await prisma.$executeRaw`DELETE FROM hrms_roles WHERE id = ${id}`
      return NextResponse.json({ success: true, message: "Role deleted" })
    }

    // ── UPDATE ──────────────────────────────────────────
    const newName  = name  !== undefined ? name.trim()  : role.name
    const newColor = color !== undefined ? color        : role.color
    const now      = new Date()

    // Validate and serialize defaultPermissions
    let permissionsJson: string | null = null
    if (Array.isArray(defaultPermissions)) {
      const filtered = defaultPermissions.filter((p: string) =>
        VALID_FEATURE_MODULES.includes(String(p).toUpperCase())
      )
      permissionsJson = JSON.stringify(filtered)
    }

    if (permissionsJson !== null) {
      await prisma.$executeRaw`
        UPDATE hrms_roles
        SET name = ${newName}, color = ${newColor}, defaultPermissions = ${permissionsJson}, updatedAt = ${now}
        WHERE id = ${id}
      `
    } else {
      await prisma.$executeRaw`
        UPDATE hrms_roles
        SET name = ${newName}, color = ${newColor}, updatedAt = ${now}
        WHERE id = ${id}
      `
    }

    const updated: any[] = await prisma.$queryRaw`
      SELECT id, name, slug, color, companyId, isActive, defaultPermissions, createdAt, updatedAt
      FROM hrms_roles WHERE id = ${id}
    `

    const updatedRole = {
      ...updated[0],
      defaultPermissions: updated[0]?.defaultPermissions
        ? (typeof updated[0].defaultPermissions === "string"
            ? JSON.parse(updated[0].defaultPermissions)
            : updated[0].defaultPermissions)
        : [],
    }

    return NextResponse.json({ success: true, data: updatedRole, message: "Role updated" })
  } catch (error) {
    console.error("HRMS role [id] POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to process request" }, { status: 500 })
  }
}

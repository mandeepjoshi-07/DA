import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Default system roles — seeded when company has no custom roles yet
const DEFAULT_ROLES = [
  { name: "Admin",      slug: "admin",      color: "purple" },
  { name: "Manager",    slug: "manager",    color: "blue"   },
  { name: "User",       slug: "user",       color: "gray"   },
  { name: "Technician", slug: "technician", color: "orange" },
  { name: "Worker",     slug: "worker",     color: "yellow" },
  { name: "HR",         slug: "hr_admin",   color: "pink"   },
]

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Raw query — includes defaultPermissions column
    let roles: any[] = await prisma.$queryRaw`
      SELECT id, name, slug, color, companyId, isActive, defaultPermissions, createdAt, updatedAt
      FROM hrms_roles
      WHERE companyId = ${user.companyId} AND isActive = 1
      ORDER BY createdAt ASC
    `

    // If no custom roles yet, seed defaults for this company
    if (roles.length === 0) {
      const now = new Date()
      for (const r of DEFAULT_ROLES) {
        const id = generateId()
        await prisma.$executeRaw`
          INSERT IGNORE INTO hrms_roles (id, name, slug, color, companyId, isActive, createdAt, updatedAt)
          VALUES (${id}, ${r.name}, ${r.slug}, ${r.color}, ${user.companyId}, 1, ${now}, ${now})
        `
      }
      roles = await prisma.$queryRaw`
        SELECT id, name, slug, color, companyId, isActive, defaultPermissions, createdAt, updatedAt
        FROM hrms_roles
        WHERE companyId = ${user.companyId} AND isActive = 1
        ORDER BY createdAt ASC
      `
    }

    // Parse defaultPermissions JSON string → array
    roles = roles.map((r: any) => ({
      ...r,
      defaultPermissions: r.defaultPermissions
        ? (typeof r.defaultPermissions === "string"
            ? JSON.parse(r.defaultPermissions)
            : r.defaultPermissions)
        : [],
    }))

    return NextResponse.json({ success: true, data: roles })
  } catch (error) {
    console.error("HRMS roles GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch roles" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "super_admin", "hr_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const { name, color = "gray", defaultPermissions = [] } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: "Role name is required" }, { status: 400 })
    }

    const slug = name.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "")
    const permissionsJson = JSON.stringify(Array.isArray(defaultPermissions) ? defaultPermissions : [])

    // Check duplicate
    const existing: any[] = await prisma.$queryRaw`
      SELECT id FROM hrms_roles
      WHERE slug = ${slug} AND companyId = ${user.companyId}
      LIMIT 1
    `
    if (existing.length > 0) {
      return NextResponse.json({ success: false, error: "A role with this name already exists" }, { status: 409 })
    }

    const id  = generateId()
    const now = new Date()
    await prisma.$executeRaw`
      INSERT INTO hrms_roles (id, name, slug, color, defaultPermissions, companyId, isActive, createdAt, updatedAt)
      VALUES (${id}, ${name.trim()}, ${slug}, ${color}, ${permissionsJson}, ${user.companyId}, 1, ${now}, ${now})
    `

    const created: any[] = await prisma.$queryRaw`
      SELECT id, name, slug, color, companyId, isActive, defaultPermissions, createdAt, updatedAt
      FROM hrms_roles WHERE id = ${id}
    `

    const createdRole = {
      ...created[0],
      defaultPermissions: created[0]?.defaultPermissions
        ? (typeof created[0].defaultPermissions === "string"
            ? JSON.parse(created[0].defaultPermissions)
            : created[0].defaultPermissions)
        : [],
    }

    return NextResponse.json(
      { success: true, data: createdRole, message: "Role created successfully" },
      { status: 201 }
    )
  } catch (error) {
    console.error("HRMS roles POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to create role" }, { status: 500 })
  }
}

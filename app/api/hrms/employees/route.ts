import { type NextRequest, NextResponse } from "next/server"
import { prismaHrms as prisma } from "@/lib/db"
import { getAuthenticatedUser, hashPassword } from "@/lib/auth"

async function generateEmployeeId(companyId: string): Promise<string> {
  const last = await prisma.user.findFirst({
    where: { companyId, employeeId: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { employeeId: true },
  })
  if (last?.employeeId) {
    const parts = last.employeeId.split("-")
    const num = parseInt(parts[parts.length - 1]) || 0
    return `EMP-${String(num + 1).padStart(3, "0")}`
  }
  return "EMP-001"
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search       = searchParams.get("search") || ""
    const roleFilter   = searchParams.get("role") || ""   // filter by HRMS role slug
    const statusFilter = searchParams.get("status") || ""
    const page         = parseInt(searchParams.get("page") || "1")
    const limit        = parseInt(searchParams.get("limit") || "50")
    const skip         = (page - 1) * limit

    const where: any = {
      companyId: user.companyId,
      role: { not: "super_admin" },
    }

    if (search) {
      where.OR = [
        { firstName:   { contains: search } },
        { lastName:    { contains: search } },
        { email:       { contains: search } },
        { employeeId:  { contains: search } },
        { designation: { contains: search } },
      ]
    }

    // Filter by HRMS role: check inside roles JSON array OR fallback to role string
    // We do this in JS after fetch (MySQL JSON_CONTAINS not always available)
    if (statusFilter) where.employeeStatus = statusFilter

    const [allEmployees, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          employeeId: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          role: true,
          roles: true,
          designation: true,
          department: true,
          employeeStatus: true,
          dateOfJoining: true,
          gender: true,
          isActive: true,
          createdAt: true,
          permissions: true,
          managerId: true,
          shiftStart: true,
          shiftEnd: true,
          officeLatitude: true,
          officeLongitude: true,
          officeRadius: true,
        },
        orderBy: { firstName: "asc" },
      }),
      prisma.user.count({ where }),
    ])

    // Normalize: if roles JSON is null/empty, fall back to [role]
    let employees = allEmployees.map((emp: any) => {
      const hrmsRoles: string[] = Array.isArray(emp.roles) && emp.roles.length > 0
        ? emp.roles
        : [emp.role]
      return { ...emp, hrmsRoles }
    })

    // officeId lives on users.officeId — fetched via raw SQL since the column
    // may not be in the Prisma client schema yet on older databases.
    if (employees.length > 0) {
      try {
        const ids = employees.map((e: any) => e.id)
        const placeholders = ids.map(() => "?").join(",")
        const rows: any[] = await prisma.$queryRawUnsafe(
          `SELECT id, officeId FROM users WHERE id IN (${placeholders})`,
          ...ids
        )
        const map = new Map(rows.map((r) => [r.id, r.officeId]))
        employees = employees.map((e: any) => ({
          ...e,
          officeId: map.get(e.id) ?? null,
        }))
      } catch (e) {
        // Column missing — leave officeId undefined, employee form will fall through.
      }
    }

    // Apply role filter in JS (works regardless of DB JSON support)
    if (roleFilter) {
      employees = employees.filter((emp: any) => emp.hrmsRoles.includes(roleFilter))
    }

    // Apply pagination after JS filter
    const paginated = employees.slice(skip, skip + limit)

    return NextResponse.json({
      success: true,
      data: paginated,
      pagination: {
        page, limit,
        total: employees.length,
        totalPages: Math.ceil(employees.length / limit),
      },
    })
  } catch (error) {
    console.error("HRMS employees GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch employees" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!["admin", "hr_admin"].includes(user.role)) {
      return NextResponse.json({ success: false, error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const {
      firstName, lastName, email, phone, password,
      permissionRole = "user",    // users.role — permission level (existing system)
      hrmsRoles = [],             // users.roles — HRMS job roles (array)
      permissions = [],           // feature module permissions
      designation,
      dateOfJoining, dateOfBirth, gender,
      employeeAddress, emergencyContact, bankDetails,
      employeeStatus = "active",
      officeId,
    } = body

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json(
        { success: false, error: "firstName, lastName, email and password are required" },
        { status: 400 }
      )
    }

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ success: false, error: "Email already in use" }, { status: 409 })
    }

    const [hashedPassword, employeeId] = await Promise.all([
      hashPassword(password),
      generateEmployeeId(user.companyId),
    ])

    // Normalize hrmsRoles — must be a non-empty array
    const rolesArray: string[] = Array.isArray(hrmsRoles) && hrmsRoles.length > 0
      ? hrmsRoles
      : [permissionRole]

    const employee = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        password: hashedPassword,
        phone: phone || null,
        role: permissionRole,
        roles: rolesArray,
        companyId: user.companyId,
        employeeId,
        designation: designation || null,
        dateOfJoining: dateOfJoining ? new Date(dateOfJoining) : null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        gender: gender || null,
        employeeAddress: employeeAddress || null,
        emergencyContact: emergencyContact || null,
        bankDetails: bankDetails || null,
        employeeStatus,
        permissions: Array.isArray(permissions) && permissions.length > 0 ? permissions : null,
        isActive: true,
        // HRMS-created employees skip email verification — admin sets password directly
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true, employeeId: true, firstName: true, lastName: true,
        email: true, phone: true, role: true, roles: true,
        designation: true, employeeStatus: true, dateOfJoining: true, createdAt: true,
      },
    })

    // officeId is on users.officeId — written via raw SQL because the column
    // may not exist on older databases. Failure is non-fatal.
    if (officeId) {
      try {
        await prisma.$executeRawUnsafe(
          `UPDATE users SET officeId = ? WHERE id = ? AND companyId = ?`,
          String(officeId), employee.id, user.companyId
        )
      } catch (e) {
        console.error("Failed to set users.officeId on create (column missing?):", e)
      }
    }

    return NextResponse.json(
      { success: true, data: employee, message: "Employee created successfully" },
      { status: 201 }
    )
  } catch (error) {
    console.error("HRMS employees POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to create employee" }, { status: 500 })
  }
}

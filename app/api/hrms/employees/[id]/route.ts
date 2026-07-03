import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const db = prisma as any

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const employee = await db.user.findFirst({
      where: { id, companyId: user.companyId },
      select: {
        id: true, employeeId: true, firstName: true, lastName: true,
        email: true, phone: true,
        role: true,   // permission level
        roles: true,  // HRMS job roles array
        designation: true, department: true,
        employeeStatus: true, dateOfJoining: true, dateOfBirth: true,
        gender: true, employeeAddress: true, emergencyContact: true,
        bankDetails: true, documents: true, isActive: true,
        createdAt: true, updatedAt: true,
        leaveBalances: {
          include: { leaveType: { select: { id: true, name: true, code: true } } },
        },
        salaryStructures: {
          where: { isActive: true },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
        },
      },
    })

    if (!employee) {
      return NextResponse.json({ success: false, error: "Employee not found" }, { status: 404 })
    }

    // Normalize hrmsRoles
    const hrmsRoles: string[] = Array.isArray(employee.roles) && (employee.roles as string[]).length > 0
      ? (employee.roles as string[])
      : [employee.role]

    return NextResponse.json({ success: true, data: { ...employee, hrmsRoles } })
  } catch (error) {
    console.error("HRMS employee GET error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch employee" }, { status: 500 })
  }
}

// POST handles both update and delete via `action` field
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { action, ...rest } = body

    const existing = await db.user.findFirst({
      where: { id, companyId: user.companyId },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Employee not found" }, { status: 404 })
    }

    // ── DEACTIVATE ─────────────────────────────────────────
    if (action === "deactivate") {
      if (existing.id === user.id)
        return NextResponse.json({ success: false, error: "Cannot deactivate yourself" }, { status: 400 })
      await db.user.update({ where: { id }, data: { isActive: false, employeeStatus: "inactive" } })
      return NextResponse.json({ success: true, message: "Employee deactivated successfully" })
    }

    // ── ACTIVATE ──────────────────────────────────────────
    if (action === "activate") {
      await db.user.update({ where: { id }, data: { isActive: true, employeeStatus: "active" } })
      return NextResponse.json({ success: true, message: "Employee activated successfully" })
    }

    // ── PERMANENT DELETE ──────────────────────────────────
    if (action === "delete") {
      if (existing.id === user.id)
        return NextResponse.json({ success: false, error: "Cannot delete yourself" }, { status: 400 })
      await db.user.delete({ where: { id } })
      return NextResponse.json({ success: true, message: "Employee deleted permanently" })
    }

    // ── UPDATE ─────────────────────────────────────────────
    const {
      firstName, lastName, phone, designation, employeeId,
      permissionRole,
      hrmsRoles,
      permissions,
      dateOfJoining, dateOfBirth, gender, employeeAddress,
      emergencyContact, bankDetails, employeeStatus, isActive,
      managerId, shiftStart, shiftEnd,
      officeId,
      officeLatitude, officeLongitude, officeRadius,
    } = rest

    // Normalize hrmsRoles if provided
    let rolesData: string[] | undefined
    if (hrmsRoles !== undefined) {
      rolesData = Array.isArray(hrmsRoles) && hrmsRoles.length > 0
        ? hrmsRoles
        : (permissionRole ? [permissionRole] : undefined)
    }

    // Auto-generate employeeId if missing
    let empIdUpdate: any = {}
    const existingEmpId: any[] = await db.$queryRawUnsafe(
      `SELECT employeeId FROM users WHERE id = ? LIMIT 1`, id
    )
    if (!existingEmpId[0]?.employeeId) {
      const last: any[] = await db.$queryRawUnsafe(
        `SELECT employeeId FROM users WHERE companyId = ? AND employeeId IS NOT NULL ORDER BY createdAt DESC LIMIT 1`,
        user.companyId
      )
      let nextId = "EMP-001"
      if (last.length && last[0].employeeId) {
        const parts = last[0].employeeId.split("-")
        const num = parseInt(parts[parts.length - 1]) || 0
        nextId = `EMP-${String(num + 1).padStart(3, "0")}`
      }
      empIdUpdate = { employeeId: nextId }
    }

    const updated = await db.user.update({
      where: { id },
      data: {
        ...empIdUpdate,
        ...(firstName !== undefined      && { firstName }),
        ...(lastName !== undefined       && { lastName }),
        ...(phone !== undefined          && { phone }),
        ...(designation !== undefined    && { designation }),
        ...(employeeId !== undefined     && { employeeId: employeeId || null }),
        ...(permissionRole !== undefined && { role: permissionRole }),
        ...(rolesData !== undefined      && { roles: rolesData }),
        ...(permissions !== undefined    && { permissions: Array.isArray(permissions) && permissions.length > 0 ? permissions : null }),
        ...(dateOfJoining !== undefined  && { dateOfJoining: dateOfJoining ? new Date(dateOfJoining) : null }),
        ...(dateOfBirth !== undefined    && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
        ...(gender !== undefined         && { gender }),
        ...(employeeAddress !== undefined && { employeeAddress }),
        ...(emergencyContact !== undefined && { emergencyContact }),
        ...(bankDetails !== undefined    && { bankDetails }),
        ...(employeeStatus !== undefined && { employeeStatus }),
        ...(isActive !== undefined       && { isActive }),
        ...(managerId !== undefined      && { managerId: managerId || null }),
        ...(shiftStart !== undefined     && { shiftStart: shiftStart || null }),
        ...(shiftEnd !== undefined       && { shiftEnd: shiftEnd || null }),
        ...(officeLatitude !== undefined  && { officeLatitude:  officeLatitude  ? parseFloat(officeLatitude)  : null }),
        ...(officeLongitude !== undefined && { officeLongitude: officeLongitude ? parseFloat(officeLongitude) : null }),
        ...(officeRadius !== undefined    && { officeRadius:    officeRadius    ? parseInt(officeRadius)       : 100 }),
      },
      select: {
        id: true, employeeId: true, firstName: true, lastName: true,
        email: true, role: true, roles: true, designation: true,
        employeeStatus: true, isActive: true, updatedAt: true,
        managerId: true, shiftStart: true, shiftEnd: true,
        officeLatitude: true, officeLongitude: true, officeRadius: true,
      },
    })

    // officeId is stored on users.officeId — written via raw SQL because
    // the column may not yet exist on older databases (the Prisma client
    // schema wouldn't include it). Failure is non-fatal.
    if (officeId !== undefined) {
      try {
        const value = officeId ? String(officeId) : null
        await db.$executeRawUnsafe(
          `UPDATE users SET officeId = ? WHERE id = ? AND companyId = ?`,
          value, id, user.companyId
        )
      } catch (e) {
        console.error("Failed to update users.officeId (column missing?):", e)
      }
    }

    return NextResponse.json({ success: true, data: updated, message: "Employee updated successfully" })
  } catch (error) {
    console.error("HRMS employee POST error:", error)
    return NextResponse.json({ success: false, error: "Failed to process request" }, { status: 500 })
  }
}

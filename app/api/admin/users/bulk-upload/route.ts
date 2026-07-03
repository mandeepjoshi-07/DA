import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import bcrypt from "bcryptjs"
import ExcelJS from "exceljs"
import { getDefaultPermissions } from "@/lib/constants/role-permissions"

const MAX_ROWS = 100
const VALID_ROLES = ["admin", "manager", "technician", "worker", "user", "super_admin", "hr_admin"]

// Password must have uppercase, lowercase, digit, and special char
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]+$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface RowError {
  row: number
  message: string
}

interface ParsedUser {
  row: number
  name: string
  email: string
  password: string
  role: string
  phone?: string
  department?: string
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getAuthenticatedUser(request)
    if (!currentUser?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 })
    }

    // Fetch all custom roles for this company to get default permissions and valid roles
    const hrmsRoles: any[] = await (prisma as any).hrmsRole.findMany({
      where: { companyId: currentUser.companyId }
    })
    const customRoleSlugs = hrmsRoles.map(r => r.slug)
    const allValidRoles = [...new Set([...VALID_ROLES, ...customRoleSlugs])]

    const fileName = file.name.toLowerCase()
    if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Please upload an .xlsx or .xls file" },
        { status: 400 }
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer)

    const sheet =
      workbook.getWorksheet("Users") ??
      workbook.worksheets.find((ws) => ws.state !== "hidden") ??
      workbook.worksheets[0]

    if (!sheet) {
      return NextResponse.json({ success: false, error: "No valid worksheet found in the file" }, { status: 400 })
    }

    const DATA_START = 3
    const errors: RowError[] = []
    const parsed: ParsedUser[] = []

    const getCellString = (val: any): string => {
      if (val === null || val === undefined) return ""
      if (typeof val === "object") {
        return (val.text || val.result || JSON.stringify(val)).toString().trim()
      }
      return val.toString().trim()
    }

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber < DATA_START) return

      const cells = row.values as any[] // index 1-based
      const rawName = getCellString(cells[1])
      const rawEmail = getCellString(cells[2])
      const rawPassword = getCellString(cells[3])
      const rawRole = getCellString(cells[4]).trim().toLowerCase()
      const rawPhone = getCellString(cells[5])
      const rawDepartment = getCellString(cells[6])

      if (!rawName && !rawEmail && !rawRole) return

      const rowErrors: string[] = []
      if (!rawName) rowErrors.push("Name is required")
      if (!rawEmail) {
        rowErrors.push("Email is required")
      } else if (!EMAIL_REGEX.test(rawEmail)) {
        rowErrors.push("Invalid email address")
      }

      if (!rawPassword) {
        rowErrors.push("Password is required")
      } else if (rawPassword.length < 8) {
        rowErrors.push("Password must be at least 8 characters")
      } else if (!PASSWORD_REGEX.test(rawPassword)) {
        rowErrors.push("Password must include uppercase, lowercase, number, and special character (@$!%*?&#)")
      }

      // Role Mapping
      const standardRoleMap: Record<string, string> = {
        "admin": "admin",
        "manager": "manager",
        "technician": "technician",
        "worker": "worker",
        "user": "user",
        "hr management system": "hr_admin",
        "hr-management-system": "hr_admin",
        "hrms": "hr_admin",
        "hr admin": "hr_admin",
        "hr_admin": "hr_admin",
        "super admin": "super_admin",
        "super_admin": "super_admin"
      }

      let finalRole = rawRole
      if (standardRoleMap[rawRole]) {
        finalRole = standardRoleMap[rawRole]
      } else {
        const matchingHrmsRole = hrmsRoles.find(r => 
          r.slug.toLowerCase() === rawRole || 
          r.name.toLowerCase() === rawRole
        )
        if (matchingHrmsRole) {
          finalRole = matchingHrmsRole.slug
        }
      }

      if (!rawRole) {
        rowErrors.push("Role is required")
      } else if (!VALID_ROLES.includes(finalRole) && !customRoleSlugs.includes(finalRole)) {
        rowErrors.push(`Invalid role "${rawRole}".`)
      } else if (finalRole === "super_admin" && currentUser.role !== "super_admin") {
        rowErrors.push("You are not allowed to create super_admin users")
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, message: rowErrors.join("; ") })
        return
      }

      parsed.push({
        row: rowNumber,
        name: rawName,
        email: rawEmail.toLowerCase(),
        password: rawPassword,
        role: finalRole,
        phone: rawPhone || undefined,
        department: rawDepartment || undefined,
      })
    })

    if (errors.length > 0) {
      return NextResponse.json({ success: false, error: "Validation failed. Fix the errors and re-upload.", errors }, { status: 400 })
    }

    if (parsed.length === 0) {
      return NextResponse.json({ success: false, error: "No data rows found." }, { status: 400 })
    }

    const emailsInFile = parsed.map((u) => u.email)
    const existingUsers = await prisma.user.findMany({
      where: { email: { in: emailsInFile } },
      select: { email: true },
    })
    const existingEmails = new Set(existingUsers.map((u) => u.email))

    const skipped: string[] = []
    const toCreate = parsed.filter((u) => {
      if (existingEmails.has(u.email)) {
        skipped.push(u.email)
        return false
      }
      return true
    })

    if (toCreate.length === 0) {
      return NextResponse.json({ success: true, data: { created: 0, skipped: skipped.length }, message: "All users already exist." })
    }

    const BATCH_SIZE = 10
    let created = 0

    for (let i = 0; i < toCreate.length; i += BATCH_SIZE) {
      const batch = toCreate.slice(i, i + BATCH_SIZE)
      await Promise.all(
        batch.map(async (u) => {
          const hashedPassword = await bcrypt.hash(u.password, 12)
          const [firstName, ...lastNameParts] = u.name.split(" ")
          const lastName = lastNameParts.join(" ")
          
          // Get correct permissions for this role
          const roleDefaults = hrmsRoles.find(r => r.slug === u.role)?.defaultPermissions || getDefaultPermissions(u.role)

          await prisma.user.create({
            data: {
              email: u.email,
              firstName,
              lastName: lastName || "",
              password: hashedPassword,
              role: u.role,
              permissions: roleDefaults,
              companyId: currentUser.companyId!,
              phone: u.phone || null,
              department: u.department || "General",
              emailVerified: true,
              emailVerifiedAt: new Date(),
              isActive: true,
            } as any,
          })
          created++
        })
      )
    }

    return NextResponse.json({
      success: true,
      data: { created, skipped: skipped.length },
      message: `${created} user(s) created, ${skipped.length} skipped.`,
    })
  } catch (error: any) {
    console.error("Users bulk upload error:", error)
    return NextResponse.json({ success: false, error: error.message || "Internal server error" }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import ExcelJS from "exceljs"

// Standard roles with their display names
const STANDARD_ROLES = [
  { slug: "admin", name: "Admin" },
  { slug: "manager", name: "Manager" },
  { slug: "technician", name: "Technician" },
  { slug: "user", name: "User" },
  { slug: "worker", name: "Worker" },
]

const DATA_FIRST_ROW = 3
const DATA_LAST_ROW = 102  // max 100 users per upload

function colLetter(index: number): string {
  let letter = ""
  let n = index
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter
    n = Math.floor(n / 26) - 1
  }
  return letter
}

const COL = { name: 0, email: 1, password: 2, role: 3, phone: 4, department: 5 }

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Fetch custom roles for this company
    const hrmsRoles: any[] = await (prisma as any).hrmsRole.findMany({
      where: { companyId: user.companyId },
      select: { slug: true, name: true }
    });
    
    let availableRoleOptions: string[] = []

    if (hrmsRoles.length > 0) {
      // If company has custom roles, use their names (includes standard ones if seeded)
      availableRoleOptions = hrmsRoles.map(r => r.name)
    } else {
      // Fallback to standard role names
      availableRoleOptions = STANDARD_ROLES.map(r => r.name)
    }

    // Special case for super_admin
    if (user.role === "super_admin") {
      availableRoleOptions.push("Super Admin")
    }

    // Deduplicate just in case
    availableRoleOptions = [...new Set(availableRoleOptions)]

    const workbook = new ExcelJS.Workbook()

    // Role dropdown as inline comma-separated string
    const roleListRef = `"${availableRoleOptions.join(",")}"`

    // ── Main sheet ────────────────────────────────────────────────────────────
    const sheet = workbook.addWorksheet("Users", {
      views: [{ state: "frozen", ySplit: 2 }],
    })

    // Header row
    sheet.addRow(["name", "email", "password", "role", "phone", "department"])

    // Hint row
    sheet.addRow([
      "Required — letters and spaces only",
      "Required — valid email address",
      "Required — min 8 chars, include A-Z a-z 0-9 and special char (@$!%*?&#)",
      "Required — select from dropdown",
      "Optional — e.g. +919876543210",
      "Optional — e.g. Operations",
    ])

    // Column widths
    sheet.columns = [
      { width: 22 },  // name
      { width: 28 },  // email
      { width: 38 },  // password
      { width: 30 },  // role (increased width for longer names)
      { width: 20 },  // phone
      { width: 20 },  // department
    ]

    // Style header row — bold only, no background
    sheet.getRow(1).font = { bold: true }

    // Style hint row — italic grey, no background
    sheet.getRow(2).font = { italic: true, color: { argb: "FF6B7280" }, size: 9 }

    const range = (col: number) =>
      `${colLetter(col)}${DATA_FIRST_ROW}:${colLetter(col)}${DATA_LAST_ROW}`

    // ── Dropdown: Role ────────────────────────────────────────────────────────
    ;(sheet as any).dataValidations.add(range(COL.role), {
      type: "list",
      allowBlank: false,
      formulae: [roleListRef],
      showInputMessage: true,
      promptTitle: "Role",
      prompt: `Select a role: ${availableRoleOptions.join(", ")}`,
      showErrorMessage: true,
      errorTitle: "Invalid Role",
      error: `Choose one of: ${availableRoleOptions.join(", ")}`,
    })

    const buffer = await workbook.xlsx.writeBuffer()

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="users_bulk_upload_template.xlsx"`,
        "Content-Length": String(buffer.byteLength),
      },
    })
  } catch (error) {
    console.error("Users template error:", error)
    return NextResponse.json({ success: false, error: "Failed to generate template" }, { status: 500 })
  }
}

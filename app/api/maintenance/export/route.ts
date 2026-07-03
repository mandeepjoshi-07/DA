import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const status = searchParams.get("status")

    const where: any = { companyId: user.companyId! }

    if (status && status !== "all") where.status = status

    if (startDate || endDate) {
      where.scheduledDate = {}
      if (startDate) where.scheduledDate.gte = new Date(startDate)
      if (endDate) where.scheduledDate.lte = new Date(endDate + "T23:59:59")
    }

    const records = await prisma.maintenanceRecord.findMany({
      where,
      include: {
        assignedUser: { select: { firstName: true, lastName: true } },
        project: { select: { name: true } },
        inventoryItem: { select: { name: true } },
        maintenanceTemplate: { select: { name: true, serviceType: true } },
      },
      orderBy: { scheduledDate: "asc" },
    })

    // Build CSV rows
    const header = [
      "Title",
      "Equipment",
      "Location",
      "Type",
      "Status",
      "Priority",
      "Scheduled Date",
      "Completed Date",
      "Assigned To",
      "Project",
      "Template",
      "Service Type",
      "Estimated Duration (min)",
      "Actual Duration (min)",
      "Cost",
      "Notes",
    ]

    const escape = (val: any) => {
      if (val === null || val === undefined) return ""
      const str = String(val)
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`
      }
      return str
    }

    const formatDate = (d: Date | null | undefined) => {
      if (!d) return ""
      return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }

    const rows = records.map((r) => [
      escape(r.title),
      escape(r.equipmentName),
      escape(r.equipmentLocation),
      escape(r.type),
      escape(r.status),
      escape(r.priority),
      escape(formatDate(r.scheduledDate)),
      escape(formatDate(r.completedDate)),
      escape(r.assignedUser ? `${r.assignedUser.firstName} ${r.assignedUser.lastName}` : ""),
      escape(r.project?.name),
      escape(r.maintenanceTemplate?.name),
      escape((r.maintenanceTemplate as any)?.serviceType),
      escape(r.estimatedDuration),
      escape(r.actualDuration),
      escape(r.cost ? Number(r.cost).toFixed(2) : ""),
      escape(r.notes),
    ])

    const csvContent = [header.join(","), ...rows.map((row) => row.join(","))].join("\n")

    const fileName = `maintenance-report-${new Date().toISOString().split("T")[0]}.csv`

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    })
  } catch (error) {
    console.error("Maintenance export error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

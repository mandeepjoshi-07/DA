import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const projectId = searchParams.get("projectId")

    const companyFilter: any = { companyId: user.companyId, status: "paid" }

    if (projectId) {
      companyFilter.projectId = projectId
    }

    const dateFilter: any = {}
    if (startDate) {
      dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`)
    }
    if (endDate) {
      dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`)
    }

    if (Object.keys(dateFilter).length > 0) {
      companyFilter.issueDate = dateFilter
    }

    // Get invoices with project details
    const invoices = await prisma.invoice.findMany({
      where: companyFilter,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            projectType: true,
          },
        },
        creator: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
        items: true,
      },
      orderBy: { issueDate: "desc" },
    })

    // Calculate totals
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0)
    const totalInvoices = invoices.length

    // Group by project
    const byProject = invoices.reduce((acc: any, inv) => {
      const projectName = inv.project?.name || "No Project"
      if (!acc[projectName]) {
        acc[projectName] = {
          projectName,
          projectId: inv.projectId,
          revenue: 0,
          invoiceCount: 0,
        }
      }
      acc[projectName].revenue += Number(inv.total)
      acc[projectName].invoiceCount += 1
      return acc
    }, {})

    // Group by month
    const byMonth = invoices.reduce((acc: any, inv) => {
      const month = new Date(inv.issueDate).toLocaleDateString("en-US", { month: "short", year: "numeric" })
      if (!acc[month]) {
        acc[month] = { month, revenue: 0, invoiceCount: 0 }
      }
      acc[month].revenue += Number(inv.total)
      acc[month].invoiceCount += 1
      return acc
    }, {})

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalRevenue,
          totalInvoices,
          averageInvoice: totalInvoices > 0 ? totalRevenue / totalInvoices : 0,
        },
        byProject: Object.values(byProject),
        byMonth: Object.values(byMonth),
        invoices: invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          date: inv.issueDate,
          amount: Number(inv.total),
          projectName: inv.project?.name || "No Project",
          creator: inv.creator ? `${inv.creator.firstName} ${inv.creator.lastName}` : null,
        })),
      },
    })
  } catch (error) {
    console.error("Get monthly revenue report error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}


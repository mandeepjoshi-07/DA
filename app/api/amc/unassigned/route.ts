import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Returns all AMC quarters (Q1–Q4) that are not yet assigned and not done
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || ""

    // DB-level filter: only fetch AMCs that have at least one unassigned non-done quarter
    const unassignedFilter = [
      { q1AssignedTo: null, NOT: { q1Status: "done" } },
      { q2AssignedTo: null, NOT: { q2Status: "done" } },
      { q3AssignedTo: null, NOT: { q3Status: "done" } },
      { q4AssignedTo: null, NOT: { q4Status: "done" } },
    ]

    const where: any = {
      companyId: user.companyId,
      OR: unassignedFilter,
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { contractNo: { contains: search } },
            { client: { name: { contains: search } } },
            { clientCompanyName: { contains: search } },
          ],
        },
      ]
    }

    const amcs = await prisma.amc.findMany({
      where,
      select: {
        id: true,
        contractNo: true,
        clientCompanyName: true,
        q1AssignedTo: true,
        q1Status: true,
        q1ServicingDate: true,
        q1StartDate: true,
        q1EndDate: true,
        q2AssignedTo: true,
        q2Status: true,
        q2ServicingDate: true,
        q2StartDate: true,
        q2EndDate: true,
        q3AssignedTo: true,
        q3Status: true,
        q3ServicingDate: true,
        q3StartDate: true,
        q3EndDate: true,
        q4AssignedTo: true,
        q4Status: true,
        q4ServicingDate: true,
        q4StartDate: true,
        q4EndDate: true,
        client: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    // Flatten into one row per unassigned, non-done quarter
    const rows: any[] = []
    for (const amc of amcs) {
      const quarters = [
        { q: "Q1", assignedTo: amc.q1AssignedTo, status: amc.q1Status, servicingDate: amc.q1ServicingDate, startDate: amc.q1StartDate, endDate: amc.q1EndDate },
        { q: "Q2", assignedTo: amc.q2AssignedTo, status: amc.q2Status, servicingDate: amc.q2ServicingDate, startDate: amc.q2StartDate, endDate: amc.q2EndDate },
        { q: "Q3", assignedTo: amc.q3AssignedTo, status: amc.q3Status, servicingDate: amc.q3ServicingDate, startDate: amc.q3StartDate, endDate: amc.q3EndDate },
        { q: "Q4", assignedTo: amc.q4AssignedTo, status: amc.q4Status, servicingDate: amc.q4ServicingDate, startDate: amc.q4StartDate, endDate: amc.q4EndDate },
      ]

      for (const quarter of quarters) {
        if (!quarter.assignedTo && quarter.status !== "done") {
          rows.push({
            amcId: amc.id,
            contractNo: amc.contractNo,
            customerName: amc.client?.name || amc.clientCompanyName || "—",
            quarter: quarter.q,
            scheduledDate: quarter.servicingDate,
            quarterStartDate: quarter.startDate,
            quarterEndDate: quarter.endDate,
          })
        }
      }
    }

    return NextResponse.json({ success: true, data: rows, total: rows.length })
  } catch (error) {
    console.error("Error fetching unassigned AMC quarters:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch unassigned visits" }, { status: 500 })
  }
}

import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const enquiries = await prisma.enquiry.findMany({
      where: {
        companyId: user.companyId,
      },
      select: {
        id: true,
        enquiryNumber: true,
        clientName: true,
        clientEmail: true,
        clientPhone: true,
        clientCompany: true,
        clientAddress: true,
        projectType: true,
        budget: true,
        status: true,
        notes: true,
        _count: {
          select: { quotations: true },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ success: true, data: enquiries })
  } catch (error: any) {
    console.error("Error fetching all enquiries:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch enquiries" }, { status: 500 })
  }
}

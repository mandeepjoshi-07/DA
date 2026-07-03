import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const companyId = params.id
    const invoices = await prisma.invoice.findMany({
      where: { companyId },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        issueDate: true,
        dueDate: true,
        subtotal: true,
        tax: true,
        total: true,
        paymentDate: true,
        paymentMethod: true,
        paymentReference: true,
        notes: true,
      },
      orderBy: { issueDate: "desc" },
    })

    return Response.json({ success: true, data: invoices })
  } catch (error) {
    console.error("Billing history fetch error:", error)
    return Response.json({ success: false, message: "Failed to fetch billing history" }, { status: 500 })
  }
}



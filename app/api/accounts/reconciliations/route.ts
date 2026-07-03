import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const bankAccountId = searchParams.get("bankAccountId")
    const status = searchParams.get("status")

    const where: any = {
      companyId: user.companyId,
    }

    if (bankAccountId) {
      where.bankAccountId = bankAccountId
    }

    if (status) {
      where.status = status
    }

    const reconciliations = await prisma.bankReconciliation.findMany({
      where,
      include: {
        bankAccount: {
          select: {
            id: true,
            accountName: true,
            accountNumber: true,
            bankName: true,
          },
        },
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: {
        statementDate: "desc",
      },
    })

    return NextResponse.json({
      success: true,
      data: reconciliations,
    })
  } catch (error: any) {
    console.error("Error fetching reconciliations:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}


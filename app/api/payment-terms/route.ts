import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

const DEFAULT_TERMS = [
  { label: "Net 15 Days", days: 15 },
  { label: "Net 30 Days", days: 30 },
  { label: "Net 45 Days", days: 45 },
  { label: "Net 60 Days", days: 60 },
]

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    let terms = await prisma.paymentTerm.findMany({
      where: { companyId: user.companyId },
      orderBy: { days: "asc" },
      select: { id: true, label: true, days: true },
    })

    if (terms.length === 0) {
      const created = await prisma.paymentTerm.createMany({
        data: DEFAULT_TERMS.map((t) => ({
          companyId: user.companyId,
          label: t.label,
          days: t.days,
          isDefault: true,
        })),
      })
      terms = await prisma.paymentTerm.findMany({
        where: { companyId: user.companyId },
        orderBy: { days: "asc" },
        select: { id: true, label: true, days: true },
      })
    }

    return NextResponse.json({ success: true, data: terms })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to fetch payment terms" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { label, days } = body

    if (!label || typeof label !== "string" || !label.trim()) {
      return NextResponse.json({ success: false, error: "Label is required" }, { status: 400 })
    }
    if (!days || typeof days !== "number" || days <= 0 || !Number.isInteger(days)) {
      return NextResponse.json({ success: false, error: "Days must be a positive integer" }, { status: 400 })
    }

    const term = await prisma.paymentTerm.create({
      data: {
        companyId: user.companyId,
        label: label.trim(),
        days,
      },
      select: { id: true, label: true, days: true },
    })

    return NextResponse.json({ success: true, data: term }, { status: 201 })
  } catch {
    return NextResponse.json({ success: false, error: "Failed to create payment term" }, { status: 500 })
  }
}

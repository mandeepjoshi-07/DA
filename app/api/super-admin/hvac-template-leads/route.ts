import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1)
    const pageSize = Math.min(Math.max(parseInt(searchParams.get("pageSize") || "25", 10), 1), 100)

    const [total, items] = await Promise.all([
      (prisma as any).hvacTemplateLead.count(),
      (prisma as any).hvacTemplateLead.findMany({
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          company: true,
          country: true,
          hvacRole: true,
          downloadedAt: true,
          createdAt: true,
        },
      }),
    ])

    return Response.json({
      success: true,
      data: { items, total, page, pageSize },
    })
  } catch (error) {
    console.error("Super-admin hvac template leads error:", error)
    return Response.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const count = await prisma.machineContract.count({ where: { companyId: user.companyId } })
    const now = new Date()
    const yy = String(now.getFullYear()).slice(-2)
    const mm = String(now.getMonth() + 1).padStart(2, "0")
    const seq = String(count + 1).padStart(4, "0")
    const serviceNo = `SRV-${yy}${mm}-${seq}`

    return NextResponse.json({ success: true, data: serviceNo })
  } catch (error) {
    console.error("Error generating service number:", error)
    return NextResponse.json({ success: false, error: "Failed to generate service number" }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const count = await prisma.amc.count({ where: { companyId: user.companyId } })
    const now = new Date()
    const yy = String(now.getFullYear()).slice(-2)
    const mm = String(now.getMonth() + 1).padStart(2, "0")
    const seq = String(count + 1).padStart(4, "0")
    const contractNo = `AMC-${yy}${mm}-${seq}`

    return NextResponse.json({ success: true, data: contractNo })
  } catch (error) {
    console.error("Error generating AMC contract number:", error)
    return NextResponse.json({ success: false, error: "Failed to generate contract number" }, { status: 500 })
  }
}

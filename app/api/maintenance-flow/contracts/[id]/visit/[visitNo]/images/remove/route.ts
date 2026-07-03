import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import path from "path"
import fs from "fs"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; visitNo: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id, visitNo: visitNoStr } = await params
    const visitNo = parseInt(visitNoStr, 10)

    const contract = await prisma.machineContract.findFirst({ where: { id, companyId: user.companyId } })
    if (!contract) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const body = await request.json()
    const { type, filename } = body

    if (type !== "before" && type !== "after") return NextResponse.json({ success: false, error: "Invalid type" }, { status: 400 })
    if (!filename) return NextResponse.json({ success: false, error: "filename required" }, { status: 400 })

    const filePath = path.join(process.cwd(), "public", "uploads", "maintenance-flow", id, `v${visitNo}`, type, filename)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)

    const paidConfig: any = (contract.paidConfig as any) || {}
    const visits: any[] = Array.isArray(paidConfig.scheduledVisits) ? [...paidConfig.scheduledVisits] : []
    const idx = visits.findIndex((v: any) => v.visitNo === visitNo)
    if (idx === -1) return NextResponse.json({ success: false, error: "Visit not found" }, { status: 404 })

    const field = type === "before" ? "beforeImages" : "afterImages"
    const existing = Array.isArray(visits[idx][field]) ? visits[idx][field] : []
    visits[idx] = { ...visits[idx], [field]: existing.filter((img: any) => img.filename !== filename) }

    await prisma.machineContract.update({
      where: { id },
      data: { paidConfig: { ...paidConfig, scheduledVisits: visits } },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("MF visit image remove error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

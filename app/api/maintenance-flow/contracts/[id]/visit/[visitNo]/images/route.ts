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

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const type = formData.get("type") as string

    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    if (type !== "before" && type !== "after") return NextResponse.json({ success: false, error: "type must be before or after" }, { status: 400 })
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ success: false, error: "File too large (max 10MB)" }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
    const filename = `${Date.now()}_${safeName}`
    const dir = path.join(process.cwd(), "public", "uploads", "maintenance-flow", id, `v${visitNo}`, type)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, filename), buffer)

    const entry = {
      url: `/api/uploads/maintenance-flow/${id}/v${visitNo}/${type}/${filename}`,
      filename,
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
      uploadedBy: user.id,
    }

    const paidConfig: any = (contract.paidConfig as any) || {}
    const visits: any[] = Array.isArray(paidConfig.scheduledVisits) ? [...paidConfig.scheduledVisits] : []
    const idx = visits.findIndex((v: any) => v.visitNo === visitNo)
    if (idx === -1) return NextResponse.json({ success: false, error: "Visit not found" }, { status: 404 })

    const field = type === "before" ? "beforeImages" : "afterImages"
    const existing = Array.isArray(visits[idx][field]) ? visits[idx][field] : []
    visits[idx] = { ...visits[idx], [field]: [...existing, entry] }

    await prisma.machineContract.update({
      where: { id },
      data: { paidConfig: { ...paidConfig, scheduledVisits: visits } },
    })

    return NextResponse.json({ success: true, data: entry })
  } catch (error: any) {
    console.error("MF visit image upload error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

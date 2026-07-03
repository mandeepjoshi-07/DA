import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import path from "path"
import fs from "fs"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { type, filename } = await request.json()

    if (type !== "before" && type !== "after") return NextResponse.json({ success: false, error: "Invalid type" }, { status: 400 })
    if (!filename) return NextResponse.json({ success: false, error: "filename required" }, { status: 400 })

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
    })
    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })

    try {
      const filePath = path.join(process.cwd(), "public", "uploads", "service-assignments", id, type, filename)
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    } catch { /* ignore */ }

    const field = type === "before" ? "beforeImages" : "afterImages"
    const existing = ((assignment as any)[field] as any[] | null) ?? []
    const updated = existing.filter((img: any) => img.filename !== filename)

    await prisma.machineAssignment.update({ where: { id }, data: { [field]: updated } })

    return NextResponse.json({ success: true, images: updated })
  } catch (error) {
    console.error("Worker service assignment image remove error:", error)
    return NextResponse.json({ success: false, error: "Remove failed" }, { status: 500 })
  }
}

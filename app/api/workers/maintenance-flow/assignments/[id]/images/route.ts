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

    const assignment = await prisma.machineAssignment.findFirst({
      where: { id, companyId: worker.companyId!, technicianId: worker.id },
    })
    if (!assignment) return NextResponse.json({ success: false, error: "Assignment not found" }, { status: 404 })
    if (assignment.status === "done") return NextResponse.json({ success: false, error: "Cannot add photos to completed service" }, { status: 400 })

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const type = (formData.get("type") as string) || ""

    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    if (type !== "before" && type !== "after") return NextResponse.json({ success: false, error: "type must be before or after" }, { status: 400 })
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ success: false, error: "File too large (max 10MB)" }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
    const filename = `${Date.now()}_${safeName}`
    const dir = path.join(process.cwd(), "public", "uploads", "service-assignments", id, type)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, filename), buffer)

    const entry = {
      url: `/api/uploads/service-assignments/${id}/${type}/${filename}`,
      filename,
      originalName: file.name,
      uploadedAt: new Date().toISOString(),
      uploadedBy: worker.id,
    }

    const field = type === "before" ? "beforeImages" : "afterImages"
    const existing = ((assignment as any)[field] as any[] | null) ?? []
    const updated = [...existing, entry]

    await prisma.machineAssignment.update({ where: { id }, data: { [field]: updated } })

    return NextResponse.json({ success: true, data: entry, images: updated })
  } catch (error) {
    console.error("Worker service assignment image upload error:", error)
    return NextResponse.json({ success: false, error: "Upload failed" }, { status: 500 })
  }
}

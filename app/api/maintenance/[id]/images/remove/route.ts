import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"
import path from "path"
import fs from "fs"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { id } = await params
    const { type, filename } = await request.json()

    if (type !== "before" && type !== "after") return NextResponse.json({ success: false, error: "Invalid type" }, { status: 400 })
    if (!filename) return NextResponse.json({ success: false, error: "filename required" }, { status: 400 })

    const record = await prisma.maintenanceRecord.findFirst({
      where: { id, companyId: user.companyId! },
    })
    if (!record) return NextResponse.json({ success: false, error: "Record not found" }, { status: 404 })

    // Delete file from disk
    try {
      const filePath = path.join(process.cwd(), "public", "uploads", "maintenance", id, type, filename)
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    } catch { /* ignore file deletion errors */ }

    const field = type === "before" ? "beforeServiceImages" : "afterServiceImages"
    const existing = ((record as any)[field] as any[] | null) || []
    const updated = existing.filter((img: any) => img.filename !== filename)

    await prisma.maintenanceRecord.update({
      where: { id },
      data: { [field]: updated },
    })

    return NextResponse.json({ success: true, images: updated })
  } catch (error) {
    console.error("Maintenance image remove error:", error)
    return NextResponse.json({ success: false, error: "Remove failed" }, { status: 500 })
  }
}

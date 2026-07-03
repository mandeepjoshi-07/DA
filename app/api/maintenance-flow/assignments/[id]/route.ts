import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.machineAssignment.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const body = await request.json()
    const updated = await prisma.machineAssignment.update({
      where: { id },
      data: {
        technicianId: body.technicianId ?? existing.technicianId,
        scheduledDate: body.scheduledDate ? new Date(body.scheduledDate) : existing.scheduledDate,
        dueDate: body.dueDate !== undefined ? (body.dueDate ? new Date(body.dueDate) : null) : existing.dueDate,
        visitDate: body.visitDate !== undefined ? (body.visitDate ? new Date(body.visitDate) : null) : existing.visitDate,
        priority: body.priority ?? existing.priority,
        purpose: body.purpose !== undefined ? body.purpose : existing.purpose,
        status: body.status ?? existing.status,
        notes: body.notes !== undefined ? body.notes : existing.notes,
        completedAt: body.status === "done" ? new Date() : existing.completedAt,
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: any) {
    console.error("MF assignment PATCH error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.machineAssignment.findFirst({ where: { id, companyId: user.companyId } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.machineAssignment.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("MF assignment DELETE error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

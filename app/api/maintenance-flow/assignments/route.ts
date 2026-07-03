import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const machineContractId = searchParams.get("machineContractId") || ""
    const technicianId = searchParams.get("technicianId") || ""
    const status = searchParams.get("status") || ""
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const limit = Math.min(100, parseInt(searchParams.get("limit") || "20"))
    const skip = (page - 1) * limit

    const where: any = { companyId: user.companyId }
    if (machineContractId) where.machineContractId = machineContractId
    if (technicianId) where.technicianId = technicianId
    if (status) where.status = status

    const [assignments, total] = await Promise.all([
      prisma.machineAssignment.findMany({
        where,
        orderBy: { scheduledDate: "desc" },
        skip,
        take: limit,
        include: {
          machineContract: { select: { id: true, machineNo: true, machineName: true, clientName: true } },
          technician: { select: { id: true, firstName: true, lastName: true } },
          assignedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      prisma.machineAssignment.count({ where }),
    ])

    return NextResponse.json({ success: true, data: assignments, total, page, limit })
  } catch (error: any) {
    console.error("MF assignments GET error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { machineContractId, technicianId, scheduledDate, dueDate, visitDate, priority, purpose, notes } = body

    if (!machineContractId || !technicianId || !scheduledDate)
      return NextResponse.json({ success: false, error: "machineContractId, technicianId, scheduledDate are required" }, { status: 400 })

    const contract = await prisma.machineContract.findFirst({ where: { id: machineContractId, companyId: user.companyId } })
    if (!contract) return NextResponse.json({ success: false, error: "Machine contract not found" }, { status: 404 })

    const assignment = await prisma.machineAssignment.create({
      data: {
        companyId: user.companyId,
        machineContractId,
        technicianId,
        assignedById: user.id,
        scheduledDate: new Date(scheduledDate),
        dueDate: dueDate ? new Date(dueDate) : null,
        visitDate: visitDate ? new Date(visitDate) : null,
        priority: priority || "Normal",
        purpose: purpose || null,
        notes: notes || null,
      },
    })

    return NextResponse.json({ success: true, data: assignment }, { status: 201 })
  } catch (error: any) {
    console.error("MF assignments POST error:", error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

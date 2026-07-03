import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") || "all"
    const source = searchParams.get("source") || "all" // "Individual" | "Service" | "all"

    // "active" and "overdue" are computed — fetch all and post-filter
    const dbStatus = status === "active" || status === "overdue" ? "all" : status
    const statusFilter = dbStatus !== "all" ? Prisma.sql`AND ma.status = ${dbStatus}` : Prisma.empty
    const sourceFilter = source !== "all" ? Prisma.sql`AND mc.source = ${source}` : Prisma.empty

    // INNER JOIN naturally excludes orphaned rows (null/deleted machineContractId).
    const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        ma.id, ma.machineContractId, ma.technicianId, ma.assignedById,
        ma.scheduledDate, ma.dueDate, ma.visitDate, ma.priority, ma.purpose,
        ma.status, ma.notes, ma.completedAt, ma.actualDuration, ma.checkInTime,
        ma.checkInLocation, ma.breakMinutes, ma.breakStartedAt, ma.createdAt, ma.updatedAt,
        mc.id          AS mc_id,
        mc.machineNo,
        mc.machineName,
        mc.machineType,
        mc.clientName,
        mc.clientPhone,
        mc.location,
        mc.latitude    AS mc_latitude,
        mc.longitude   AS mc_longitude,
        mc.projectName,
        mc.warrantyEndDate,
        mc.source      AS mc_source
      FROM machine_assignments ma
      INNER JOIN machine_contracts mc ON ma.machineContractId = mc.id
      WHERE ma.companyId    = ${worker.companyId!}
        AND ma.technicianId = ${worker.id}
        ${statusFilter}
        ${sourceFilter}
      ORDER BY ma.scheduledDate ASC
    `)

    const now = new Date()
    now.setHours(0, 0, 0, 0)

    const data = rows.map(row => {
      const dueDateRaw = row.dueDate ? new Date(row.dueDate) : null
      const isOverdue = row.status !== "done" && dueDateRaw ? dueDateRaw < now : false

      let checkInLocation = row.checkInLocation
      if (typeof checkInLocation === "string") {
        try { checkInLocation = JSON.parse(checkInLocation) } catch { checkInLocation = null }
      }

      return {
        id: row.id,
        status: row.status,
        priority: row.priority,
        purpose: row.purpose ?? null,
        notes: row.notes ?? null,
        scheduledDate: row.scheduledDate ? new Date(row.scheduledDate).toISOString() : null,
        dueDate: dueDateRaw ? dueDateRaw.toISOString() : null,
        visitDate: row.visitDate ? new Date(row.visitDate).toISOString() : null,
        completedAt: row.completedAt ? new Date(row.completedAt).toISOString() : null,
        actualDuration: row.actualDuration ?? null,
        checkInTime: row.checkInTime ? new Date(row.checkInTime).toISOString() : null,
        isActive: row.status === "in_progress" && row.checkInTime != null,
        isCompleted: row.status === "completed",
        isCheckedOut: row.status === "checked_out",
        isDone: row.status === "done",
        checkInLocation,
        breakMinutes: row.breakMinutes ?? 0,
        breakStartedAt: row.breakStartedAt ? new Date(row.breakStartedAt).toISOString() : null,
        createdAt: new Date(row.createdAt).toISOString(),
        isOverdue,
        machineContract: {
          id: row.mc_id,
          machineNo: row.machineNo ?? null,
          machineName: row.machineName ?? null,
          machineType: row.machineType ?? null,
          clientName: row.clientName ?? null,
          clientPhone: row.clientPhone ?? null,
          location: row.location ?? null,
          latitude: row.mc_latitude != null ? Number(row.mc_latitude) : null,
          longitude: row.mc_longitude != null ? Number(row.mc_longitude) : null,
          projectName: row.projectName ?? null,
          warrantyEndDate: row.warrantyEndDate ? new Date(row.warrantyEndDate).toISOString() : null,
          source: row.mc_source ?? null,
        },
      }
    })

    // Post-fetch filters for computed statuses
    const filtered = status === "active"
      ? data.filter(a => a.status === "in_progress" && a.checkInTime != null)
      : status === "overdue"
      ? data.filter(a => a.isOverdue)
      : data

    // Sort: isActive → isCompleted → isCheckedOut → isOverdue → date ASC → isDone last
    filtered.sort((a, b) => {
      const rank = (x: typeof a) => {
        if (x.isActive) return 0
        if (x.isCompleted) return 1
        if (x.isCheckedOut) return 2
        if (x.isOverdue) return 3
        if (x.isDone) return 5
        return 4 // pending / scheduled
      }
      const ra = rank(a), rb = rank(b)
      if (ra !== rb) return ra - rb
      const da = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Infinity
      const db = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Infinity
      return da - db
    })

    const stats = {
      total: filtered.length,
      pending: filtered.filter(a => a.status === "pending").length,
      inProgress: filtered.filter(a => a.status === "in_progress").length,
      active: filtered.filter(a => a.status === "in_progress" && a.checkInTime != null).length,
      done: filtered.filter(a => a.status === "done").length,
      overdue: filtered.filter(a => a.isOverdue).length,
    }

    return NextResponse.json({ success: true, data: filtered, stats })
  } catch (error) {
    console.error("Worker maintenance-flow assignments GET error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json().catch(() => ({}))
    const statusParam: string = body.status || "all"
    const source: string = body.source || "Individual"
    const page: number = Math.max(1, parseInt(body.page) || 1)
    const limit: number = Math.min(100, Math.max(1, parseInt(body.limit) || 20))
    const search: string = (body.search || "").trim().toLowerCase()

    const dbStatus = statusParam === "active" || statusParam === "overdue" ? "all" : statusParam
    const statusFilter = dbStatus !== "all" ? Prisma.sql`AND ma.status = ${dbStatus}` : Prisma.empty
    const sourceFilter = source !== "all" ? Prisma.sql`AND mc.source = ${source}` : Prisma.empty

    const rows = await prisma.$queryRaw<any[]>(Prisma.sql`
      SELECT
        ma.id, ma.machineContractId, ma.technicianId, ma.assignedById,
        ma.scheduledDate, ma.dueDate, ma.visitDate, ma.priority, ma.purpose,
        ma.status, ma.notes, ma.completedAt, ma.actualDuration, ma.checkInTime,
        ma.checkInLocation, ma.breakMinutes, ma.breakStartedAt, ma.createdAt, ma.updatedAt,
        mc.id          AS mc_id,
        mc.machineNo,
        mc.machineName,
        mc.machineType,
        mc.clientName,
        mc.clientPhone,
        mc.location,
        mc.latitude    AS mc_latitude,
        mc.longitude   AS mc_longitude,
        mc.projectName,
        mc.warrantyEndDate,
        mc.source      AS mc_source
      FROM machine_assignments ma
      INNER JOIN machine_contracts mc ON ma.machineContractId = mc.id
      WHERE ma.companyId    = ${worker.companyId!}
        AND ma.technicianId = ${worker.id}
        ${statusFilter}
        ${sourceFilter}
      ORDER BY ma.scheduledDate ASC
    `)

    const now = new Date()
    now.setHours(0, 0, 0, 0)

    const data = rows.map(row => {
      const dueDateRaw = row.dueDate ? new Date(row.dueDate) : null
      const isOverdue = row.status !== "done" && dueDateRaw ? dueDateRaw < now : false

      let checkInLocation = row.checkInLocation
      if (typeof checkInLocation === "string") {
        try { checkInLocation = JSON.parse(checkInLocation) } catch { checkInLocation = null }
      }

      return {
        id: row.id,
        status: row.status,
        priority: row.priority,
        purpose: row.purpose ?? null,
        notes: row.notes ?? null,
        scheduledDate: row.scheduledDate ? new Date(row.scheduledDate).toISOString() : null,
        dueDate: dueDateRaw ? dueDateRaw.toISOString() : null,
        visitDate: row.visitDate ? new Date(row.visitDate).toISOString() : null,
        completedAt: row.completedAt ? new Date(row.completedAt).toISOString() : null,
        actualDuration: row.actualDuration ?? null,
        checkInTime: row.checkInTime ? new Date(row.checkInTime).toISOString() : null,
        isActive: row.status === "in_progress" && row.checkInTime != null,
        isCompleted: row.status === "completed",
        isCheckedOut: row.status === "checked_out",
        isDone: row.status === "done",
        checkInLocation,
        breakMinutes: row.breakMinutes ?? 0,
        breakStartedAt: row.breakStartedAt ? new Date(row.breakStartedAt).toISOString() : null,
        createdAt: new Date(row.createdAt).toISOString(),
        isOverdue,
        machineContract: {
          id: row.mc_id,
          machineNo: row.machineNo ?? null,
          machineName: row.machineName ?? null,
          machineType: row.machineType ?? null,
          clientName: row.clientName ?? null,
          clientPhone: row.clientPhone ?? null,
          location: row.location ?? null,
          latitude: row.mc_latitude != null ? Number(row.mc_latitude) : null,
          longitude: row.mc_longitude != null ? Number(row.mc_longitude) : null,
          projectName: row.projectName ?? null,
          warrantyEndDate: row.warrantyEndDate ? new Date(row.warrantyEndDate).toISOString() : null,
          source: row.mc_source ?? null,
        },
      }
    })

    // Post-fetch filters for computed statuses
    let filtered = statusParam === "active"
      ? data.filter(a => a.status === "in_progress" && a.checkInTime != null)
      : statusParam === "overdue"
      ? data.filter(a => a.isOverdue)
      : data

    // Search filter: clientName OR projectName OR machineNo (contract number)
    if (search) {
      filtered = filtered.filter(a =>
        (a.machineContract?.clientName || "").toLowerCase().includes(search) ||
        (a.machineContract?.projectName || "").toLowerCase().includes(search) ||
        (a.machineContract?.machineNo || "").toLowerCase().includes(search)
      )
    }

    // Sort: isActive → isCompleted → isCheckedOut → isOverdue → date ASC → isDone last
    filtered.sort((a, b) => {
      const rank = (x: typeof a) => {
        if (x.isActive) return 0
        if (x.isCompleted) return 1
        if (x.isCheckedOut) return 2
        if (x.isOverdue) return 3
        if (x.isDone) return 5
        return 4 // pending / scheduled
      }
      const ra = rank(a), rb = rank(b)
      if (ra !== rb) return ra - rb
      const da = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Infinity
      const db = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Infinity
      return da - db
    })

    // Stats on full pre-search dataset
    const stats = {
      total: data.length,
      pending: data.filter(a => a.status === "pending").length,
      inProgress: data.filter(a => a.status === "in_progress").length,
      active: data.filter(a => a.status === "in_progress" && a.checkInTime != null).length,
      done: data.filter(a => a.status === "done").length,
      overdue: data.filter(a => a.isOverdue).length,
    }

    const total = filtered.length
    const totalPages = Math.ceil(total / limit)
    const offset = (page - 1) * limit
    const paginated = filtered.slice(offset, offset + limit)

    return NextResponse.json({
      success: true,
      data: paginated,
      stats,
      pagination: { page, limit, total, totalPages },
    })
  } catch (error) {
    console.error("Worker maintenance-flow assignments POST error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

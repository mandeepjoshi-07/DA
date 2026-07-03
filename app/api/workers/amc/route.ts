import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

const QUARTERS = ["q1", "q2", "q3", "q4"] as const

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const amcs = await prisma.amc.findMany({
      where: {
        companyId: user.companyId!,
        OR: [
          { q1AssignedTo: { contains: user.id } },
          { q2AssignedTo: { contains: user.id } },
          { q3AssignedTo: { contains: user.id } },
          { q4AssignedTo: { contains: user.id } },
        ],
      },
      include: {
        client: { select: { name: true, phone: true } },
        project: { select: { id: true, name: true, latitude: true, longitude: true, locationRadius: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    const amcIds = amcs.map((amc) => amc.id)
    const linkedRecords = amcIds.length
      ? await prisma.maintenanceRecord.findMany({
          where: {
            companyId: user.companyId!,
            assignedTo: user.id,
            amcId: { in: amcIds },
            status: { notIn: ["cancelled"] },
          },
          select: { id: true, amcId: true, amcQuarter: true, status: true, completedDate: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        })
      : []
    const recordByQuarter = new Map<string, typeof linkedRecords[number]>()
    linkedRecords.forEach((record) => {
      if (record.amcId && record.amcQuarter) {
        const key = `${record.amcId}_${record.amcQuarter}`
        if (!recordByQuarter.has(key)) recordByQuarter.set(key, record)
      }
    })

    const items = amcs.flatMap(amc =>
      QUARTERS.filter(q => {
        const val: string | null = (amc as any)[`${q}AssignedTo`]
        return val ? val.split(",").map((s: string) => s.trim()).includes(user.id) : false
      }).map(q => {
        const servicingDate: string | null = (amc as any)[`${q}ServicingDate`] ?? null
        const status: string = (amc as any)[`${q}Status`] ?? "pending"
        const checkInTime: string | null = (amc as any)[`${q}CheckInTime`] ?? null
        const linkedRecord = recordByQuarter.get(`${amc.id}_${q}`)
        const today = new Date(); today.setHours(0, 0, 0, 0)
        const isOverdue = status === "pending" && servicingDate !== null && new Date(servicingDate) < today
        const isActive = status === "in_progress" && checkInTime !== null
        const isCompleted = status === "completed"
        const isCheckedOut = status === "checked_out"
        return {
          amcId: amc.id,
          contractNo: amc.contractNo,
          clientName: amc.client?.name ?? amc.contractNo,
          clientPhone: amc.client?.phone ?? null,
          amcType: amc.amcType ?? "Non-Comprehensive",
          quarter: q,
          servicingDate,
          status,
          isOverdue,
          isDone: status === "done",
          isActive,
          isCompleted,
          isCheckedOut,
          checkInTime,
          maintenanceRecordId: linkedRecord?.id ?? null,
          maintenanceRecordStatus: linkedRecord?.status ?? null,
          maintenanceCompletedDate: (amc as any)[`${q}CompletedAt`] ?? linkedRecord?.completedDate ?? null,
          timeTaken: (amc as any)[`${q}TimeTaken`] ?? linkedRecord?.actualDuration ?? null,
          startDate: amc.startDate,
          endDate: amc.endDate,
          projectId: amc.project?.id ?? null,
          projectName: amc.project?.name ?? null,
          // AMC site address is always the source of truth for worker location
          siteAddress: (amc as any).siteAddress ?? null,
          siteLatitude: (amc as any).latitude ?? (amc.project?.latitude ? Number(amc.project.latitude) : null),
          siteLongitude: (amc as any).longitude ?? (amc.project?.longitude ? Number(amc.project.longitude) : null),
          siteRadius: amc.project?.locationRadius ?? 100,
          description: amc.description ?? null,
        }
      })
    )

    // Sort: active first, then completed (needs checkout), then checked_out, then overdue, then by date, done last
    items.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? -1 : 1
      if (a.isCheckedOut !== b.isCheckedOut) return a.isCheckedOut ? -1 : 1
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1
      if (!a.servicingDate) return 1
      if (!b.servicingDate) return -1
      return new Date(a.servicingDate).getTime() - new Date(b.servicingDate).getTime()
    })

    // Status filter: all | pending | overdue | done
    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get("status") || "all"

    const filtered = items.filter(item => {
      if (statusFilter === "pending") return !item.isDone && !item.isOverdue
      if (statusFilter === "overdue") return item.isOverdue
      if (statusFilter === "done") return item.isDone
      return true // "all"
    })

    const stats = {
      total: items.length,
      pending: items.filter(a => !a.isDone && !a.isOverdue).length,
      overdue: items.filter(a => a.isOverdue).length,
      done: items.filter(a => a.isDone).length,
    }

    return NextResponse.json({ success: true, data: filtered, stats })
  } catch (error) {
    console.error("Workers AMC fetch error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const body = await request.json().catch(() => ({}))
    const statusFilter: string = body.status || "all"
    const page: number = Math.max(1, parseInt(body.page) || 1)
    const limit: number = Math.min(100, Math.max(1, parseInt(body.limit) || 20))
    const search: string = (body.search || "").trim().toLowerCase()

    const amcs = await prisma.amc.findMany({
      where: {
        companyId: user.companyId!,
        OR: [
          { q1AssignedTo: { contains: user.id } },
          { q2AssignedTo: { contains: user.id } },
          { q3AssignedTo: { contains: user.id } },
          { q4AssignedTo: { contains: user.id } },
        ],
      },
      include: {
        client: { select: { name: true, phone: true } },
        project: { select: { id: true, name: true, latitude: true, longitude: true, locationRadius: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    const amcIds = amcs.map((amc) => amc.id)
    const linkedRecords = amcIds.length
      ? await prisma.maintenanceRecord.findMany({
          where: {
            companyId: user.companyId!,
            assignedTo: user.id,
            amcId: { in: amcIds },
            status: { notIn: ["cancelled"] },
          },
          select: { id: true, amcId: true, amcQuarter: true, status: true, completedDate: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        })
      : []
    const recordByQuarter = new Map<string, typeof linkedRecords[number]>()
    linkedRecords.forEach((record) => {
      if (record.amcId && record.amcQuarter) {
        const key = `${record.amcId}_${record.amcQuarter}`
        if (!recordByQuarter.has(key)) recordByQuarter.set(key, record)
      }
    })

    const items = amcs.flatMap(amc =>
      QUARTERS.filter(q => {
        const val: string | null = (amc as any)[`${q}AssignedTo`]
        return val ? val.split(",").map((s: string) => s.trim()).includes(user.id) : false
      }).map(q => {
        const servicingDate: string | null = (amc as any)[`${q}ServicingDate`] ?? null
        const status: string = (amc as any)[`${q}Status`] ?? "pending"
        const checkInTime: string | null = (amc as any)[`${q}CheckInTime`] ?? null
        const linkedRecord = recordByQuarter.get(`${amc.id}_${q}`)
        const today = new Date(); today.setHours(0, 0, 0, 0)
        const isOverdue = status === "pending" && servicingDate !== null && new Date(servicingDate) < today
        const isActive = status === "in_progress" && checkInTime !== null
        const isCompleted = status === "completed"
        const isCheckedOut = status === "checked_out"
        return {
          amcId: amc.id,
          contractNo: amc.contractNo,
          clientName: amc.client?.name ?? amc.contractNo,
          clientPhone: amc.client?.phone ?? null,
          amcType: amc.amcType ?? "Non-Comprehensive",
          quarter: q,
          servicingDate,
          status,
          isOverdue,
          isDone: status === "done",
          isActive,
          isCompleted,
          isCheckedOut,
          checkInTime,
          maintenanceRecordId: linkedRecord?.id ?? null,
          maintenanceRecordStatus: linkedRecord?.status ?? null,
          maintenanceCompletedDate: (amc as any)[`${q}CompletedAt`] ?? linkedRecord?.completedDate ?? null,
          timeTaken: (amc as any)[`${q}TimeTaken`] ?? linkedRecord?.actualDuration ?? null,
          startDate: amc.startDate,
          endDate: amc.endDate,
          projectId: amc.project?.id ?? null,
          projectName: amc.project?.name ?? null,
          siteAddress: (amc as any).siteAddress ?? null,
          siteLatitude: (amc as any).latitude ?? (amc.project?.latitude ? Number(amc.project.latitude) : null),
          siteLongitude: (amc as any).longitude ?? (amc.project?.longitude ? Number(amc.project.longitude) : null),
          siteRadius: amc.project?.locationRadius ?? 100,
          description: amc.description ?? null,
        }
      })
    )

    // Same sort as GET
    items.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? -1 : 1
      if (a.isCheckedOut !== b.isCheckedOut) return a.isCheckedOut ? -1 : 1
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1
      if (!a.servicingDate) return 1
      if (!b.servicingDate) return -1
      return new Date(a.servicingDate).getTime() - new Date(b.servicingDate).getTime()
    })

    // Stats on full dataset (not affected by pagination)
    const stats = {
      total: items.length,
      pending: items.filter(a => !a.isDone && !a.isOverdue).length,
      overdue: items.filter(a => a.isOverdue).length,
      done: items.filter(a => a.isDone).length,
    }

    // Status + search filter
    const filtered = items.filter(item => {
      if (statusFilter === "pending" && (item.isDone || item.isOverdue)) return false
      if (statusFilter === "overdue" && !item.isOverdue) return false
      if (statusFilter === "done" && !item.isDone) return false
      if (search) {
        return (
          item.clientName.toLowerCase().includes(search) ||
          item.contractNo.toLowerCase().includes(search) ||
          (item.projectName || "").toLowerCase().includes(search)
        )
      }
      return true
    })

    const total = filtered.length
    const totalPages = Math.ceil(total / limit)
    const offset = (page - 1) * limit
    const paginated = filtered.slice(offset, offset + limit)

    return NextResponse.json({
      success: true,
      data: paginated,
      stats,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error("Workers AMC POST fetch error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

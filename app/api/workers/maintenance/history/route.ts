import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const worker = await getAuthenticatedWorker(request)
    if (!worker) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type") || "all" // all | individual | service | amc
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20")))

    const dateFrom = startDate ? new Date(`${startDate}T00:00:00.000Z`) : undefined
    const dateTo = endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined

    // Fetch Individual + Service assignments (MachineAssignment)
    const fetchAssignments = async () => {
      if (type === "amc") return []
      const sourceFilter = type === "individual"
        ? ["Individual"]
        : type === "service"
        ? ["Service"]
        : ["Individual", "Service"]

      const rows = await prisma.machineAssignment.findMany({
        where: {
          companyId: worker.companyId!,
          technicianId: worker.id,
          checkInTime: {
            not: null,
            ...(dateFrom ? { gte: dateFrom } : {}),
            ...(dateTo ? { lte: dateTo } : {}),
          },
          machineContract: { source: { in: sourceFilter } },
        },
        include: {
          machineContract: {
            select: { machineName: true, machineNo: true, clientName: true, projectName: true, source: true },
          },
        },
        orderBy: { checkInTime: "desc" },
      })

      return rows.map(r => {
        let checkInLocation = (r as any).checkInLocation
        if (typeof checkInLocation === "string") {
          try { checkInLocation = JSON.parse(checkInLocation) } catch { checkInLocation = null }
        }
        const src = r.machineContract?.source ?? "Service"
        return {
          id: r.id,
          type: src === "Individual" ? "individual" : "service",
          itemName: [r.machineContract?.machineName, r.machineContract?.machineNo].filter(Boolean).join(" — "),
          clientName: r.machineContract?.clientName ?? null,
          checkInTime: r.checkInTime ? new Date(r.checkInTime).toISOString() : null,
          checkOutTime: r.completedAt ? new Date(r.completedAt).toISOString() : null,
          duration: r.actualDuration ?? null,
          status: r.status,
          workCompleted: r.notes
            ? r.notes.replace(/\n?__extra__.*$/s, "").trim() || null
            : null,
          checkInLocation,
          projectId: null,
          projectName: r.machineContract?.projectName ?? null,
        }
      })
    }

    // Fetch AMC quarters
    const fetchAmcSessions = async () => {
      if (type === "individual" || type === "service") return []

      const QUARTERS = ["q1", "q2", "q3", "q4"] as const

      const amcs = await prisma.amc.findMany({
        where: {
          companyId: worker.companyId!,
          OR: [
            { q1AssignedTo: { contains: worker.id } },
            { q2AssignedTo: { contains: worker.id } },
            { q3AssignedTo: { contains: worker.id } },
            { q4AssignedTo: { contains: worker.id } },
          ],
        },
        include: {
          client: { select: { name: true } },
          project: { select: { id: true, name: true } },
        },
      })

      const sessions: any[] = []

      for (const amc of amcs) {
        for (const q of QUARTERS) {
          const assignedTo: string = (amc as any)[`${q}AssignedTo`] ?? ""
          const ids = assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean)
          if (!ids.includes(worker.id)) continue

          const checkInTime: Date | null = (amc as any)[`${q}CheckInTime`] ?? null
          if (!checkInTime) continue

          const checkInDate = new Date(checkInTime)
          if (dateFrom && checkInDate < dateFrom) continue
          if (dateTo && checkInDate > dateTo) continue

          const completedAt: Date | null = (amc as any)[`${q}CompletedAt`] ?? null
          const status: string = (amc as any)[`${q}Status`] ?? "pending"
          const timeTaken: number | null = (amc as any)[`${q}TimeTaken`] ?? null
          const contractNo: string = (amc as any).contractNo ?? ""

          sessions.push({
            id: `${amc.id}_${q}`,
            type: "amc",
            itemName: `${contractNo} — ${q.toUpperCase()}`,
            clientName: amc.client?.name ?? contractNo,
            checkInTime: checkInDate.toISOString(),
            checkOutTime: completedAt ? new Date(completedAt).toISOString() : null,
            duration: timeTaken,
            status,
            workCompleted: (amc as any)[`${q}CompletionNotes`] ?? null,
            checkInLocation: null,
            projectId: amc.project?.id ?? null,
            projectName: amc.project?.name ?? null,
          })
        }
      }

      return sessions
    }

    const [assignments, amcSessions] = await Promise.all([fetchAssignments(), fetchAmcSessions()])

    // Merge + sort by checkInTime DESC
    const all = [...assignments, ...amcSessions].sort((a, b) => {
      const ta = a.checkInTime ? new Date(a.checkInTime).getTime() : 0
      const tb = b.checkInTime ? new Date(b.checkInTime).getTime() : 0
      return tb - ta
    })

    const total = all.length
    const totalPages = Math.ceil(total / limit)
    const offset = (page - 1) * limit
    const sessions = all.slice(offset, offset + limit)

    const totalDuration = all.reduce((sum, s) => sum + (s.duration ?? 0), 0)
    const completedCount = all.filter(s => s.duration != null).length

    return NextResponse.json({
      success: true,
      data: {
        sessions,
        pagination: { total, limit, page, totalPages },
        statistics: {
          totalSessions: total,
          totalDuration,
          averageDuration: completedCount > 0 ? Math.round(totalDuration / completedCount) : 0,
        },
      },
    })
  } catch (error) {
    console.error("Maintenance history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

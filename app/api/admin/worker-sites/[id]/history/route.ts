import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

const parseJson = (value: unknown) => {
  if (!value) return null
  if (typeof value !== "string") return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const formatWorkerName = (worker?: { firstName: string; lastName: string } | null) =>
  worker ? `${worker.firstName} ${worker.lastName}`.trim() || "Unknown Associate" : "Unknown Associate"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User not associated with a company" }, { status: 400 })
    }

    const { id: projectId } = await context.params
    const { searchParams } = new URL(request.url)
    const from = searchParams.get("from")
    const to = searchParams.get("to")
    const workerId = searchParams.get("workerId")

    // Parse date param as IST day boundaries (UTC+5:30)
    // Accepts both "yyyy-mm-dd" and full ISO strings — always use only the date part
    const IST_OFFSET = 5.5 * 60 * 60 * 1000
    const datePart = (d: string) => d.split("T")[0]
    const toLocalStart = (d: string) => new Date(new Date(`${datePart(d)}T00:00:00.000Z`).getTime() - IST_OFFSET)
    const toLocalEnd   = (d: string) => new Date(new Date(`${datePart(d)}T23:59:59.999Z`).getTime() - IST_OFFSET)

    const dateFilter: { gte?: Date; lte?: Date } = {}
    if (from) dateFilter.gte = toLocalStart(from)
    if (to)   dateFilter.lte = toLocalEnd(to)

    const project = await prisma.project.findFirst({
      where: { id: projectId, companyId: user.companyId },
      select: {
        id: true,
        name: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        clientId: true,
        status: true,
        locationAddress: true,
        locationCity: true,
        locationState: true,
        locationZip: true,
        latitude: true,
        longitude: true,
        locationRadius: true,
        startDate: true,
        endDate: true,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    const sessionWhere: any = { projectId, companyId: user.companyId }
    if (from || to) sessionWhere.checkInTime = dateFilter
    if (workerId) sessionWhere.workerId = workerId

    const activityWhere: any = { projectId, companyId: user.companyId }
    if (from || to) activityWhere.createdAt = dateFilter
    if (workerId) activityWhere.userId = workerId

    const maintenanceWhere: any = { projectId, companyId: user.companyId }
    if (workerId) maintenanceWhere.assignedTo = workerId
    if (from || to) {
      // Filter by scheduledDate OR completedDate falling within range
      maintenanceWhere.OR = [
        { scheduledDate: dateFilter },
        { completedDate: dateFilter },
      ]
    }

    const amcWhere: any = { projectId, companyId: user.companyId }
    if (workerId) {
      amcWhere.OR = [
        { q1AssignedTo: workerId },
        { q2AssignedTo: workerId },
        { q3AssignedTo: workerId },
        { q4AssignedTo: workerId },
      ]
    }

    const [workSessions, activityLogs, maintenanceRecords, amcRows, machineContracts] = await Promise.all([
      prisma.workSession.findMany({
        where: sessionWhere,
        include: {
          worker: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true } },
          locationLogs: {
            orderBy: { timestamp: "desc" },
            take: 25,
            select: {
              id: true,
              latitude: true,
              longitude: true,
              accuracy: true,
              speed: true,
              heading: true,
              timestamp: true,
              createdAt: true,
            },
          },
        },
        orderBy: { checkInTime: "desc" },
        take: 500,
      }),
      prisma.activityLog.findMany({
        where: activityWhere,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.maintenanceRecord.findMany({
        where: maintenanceWhere,
        include: {
          assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: [{ scheduledDate: "desc" }, { updatedAt: "desc" }],
        take: 200,
      }),
      prisma.amc.findMany({
        where: amcWhere,
        select: {
          id: true,
          contractNo: true,
          status: true,
          startDate: true,
          endDate: true,
          q1AssignedTo: true,
          q1Status: true,
          q1ServicingDate: true,
          q1CompletedAt: true,
          q1CompletionNotes: true,
          q2AssignedTo: true,
          q2Status: true,
          q2ServicingDate: true,
          q2CompletedAt: true,
          q2CompletionNotes: true,
          q3AssignedTo: true,
          q3Status: true,
          q3ServicingDate: true,
          q3CompletedAt: true,
          q3CompletionNotes: true,
          q4AssignedTo: true,
          q4Status: true,
          q4ServicingDate: true,
          q4CompletedAt: true,
          q4CompletionNotes: true,
        },
      }),
      project.clientId
        ? prisma.machineContract.findMany({
            where: { clientId: project.clientId, companyId: user.companyId },
            select: { id: true, machineName: true, machineNo: true, clientName: true },
          })
        : Promise.resolve([]),
    ])

    const sessionIds = workSessions.map((session) => session.id)
    const locationLogOr: any[] = []
    if (sessionIds.length > 0) {
      locationLogOr.push({ workSessionId: { in: sessionIds } })
    }
    if (workerId) {
      locationLogOr.push({ workSessionId: null, userId: workerId })
    }
    const locationLogs = locationLogOr.length
      ? await prisma.locationLog.findMany({
          where: {
            companyId: user.companyId,
            OR: locationLogOr,
            ...(workerId ? { userId: workerId } : {}),
            ...(from || to ? { timestamp: dateFilter } : {}),
          },
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true } },
            workSession: {
              select: {
                id: true,
                projectId: true,
                project: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { timestamp: "desc" },
          take: 1000,
        })
      : []

    const machineContractIds = machineContracts.map((c) => c.id)
    const machineContractById = new Map(machineContracts.map((c) => [c.id, c]))

    const serviceCallAssignments = machineContractIds.length
      ? await prisma.machineAssignment.findMany({
          where: {
            machineContractId: { in: machineContractIds },
            companyId: user.companyId,
            ...(workerId ? { technicianId: workerId } : {}),
            ...(from || to ? {
              OR: [
                { scheduledDate: dateFilter },
                { visitDate: dateFilter },
                { completedAt: dateFilter },
              ]
            } : {}),
          },
          include: {
            technician: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
          orderBy: { scheduledDate: "desc" },
          take: 200,
        })
      : []

    const amcWorkerIds = new Set<string>()
    amcRows.forEach((amc) => {
      ;(["q1", "q2", "q3", "q4"] as const).forEach((quarter) => {
        const workerId = (amc as any)[`${quarter}AssignedTo`]
        if (workerId) amcWorkerIds.add(workerId)
      })
    })

    const amcWorkers = amcWorkerIds.size
      ? await prisma.user.findMany({
          where: { id: { in: Array.from(amcWorkerIds) }, companyId: user.companyId },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : []
    const amcWorkerById = new Map(amcWorkers.map((worker) => [worker.id, worker]))

    const amcAssignments = amcRows.flatMap((amc) =>
      (["q1", "q2", "q3", "q4"] as const)
        .map((quarter) => {
          const quarterWorkerId = (amc as any)[`${quarter}AssignedTo`] as string | null
          if (!quarterWorkerId || (workerId && quarterWorkerId !== workerId)) return null
          const worker = amcWorkerById.get(quarterWorkerId)
          return {
            id: `${amc.id}-${quarter}`,
            contractNo: amc.contractNo,
            quarter: quarter.toUpperCase(),
            workerId: quarterWorkerId,
            workerName: formatWorkerName(worker),
            workerEmail: worker?.email || "",
            status: (amc as any)[`${quarter}Status`] || "pending",
            scheduledDate: (amc as any)[`${quarter}ServicingDate`],
            completedAt: (amc as any)[`${quarter}CompletedAt`],
            notes: (amc as any)[`${quarter}CompletionNotes`] || "",
          }
        })
        .filter(Boolean)
    )

    const workerSummary = new Map<string, {
      workerId: string
      workerName: string
      workerEmail: string
      workerPhone: string
      role: string
      sessions: number
      totalMinutes: number
      locationLogs: number
      firstSeen: Date | null
      lastSeen: Date | null
    }>()

    const touchWorker = (worker: {
      id: string
      name: string
      email?: string
      phone?: string | null
      role?: string | null
      minutes?: number
      sessionTime?: Date | null
      locationLogCount?: number
      sessionCount?: number
    }) => {
      const current = workerSummary.get(worker.id) ?? {
        workerId: worker.id,
        workerName: worker.name,
        workerEmail: worker.email || "",
        workerPhone: worker.phone || "",
        role: worker.role || "worker",
        sessions: 0,
        totalMinutes: 0,
        locationLogs: 0,
        firstSeen: null,
        lastSeen: null,
      }

      current.sessions += worker.sessionCount ?? 0
      current.totalMinutes += worker.minutes ?? 0
      current.locationLogs += worker.locationLogCount ?? 0
      if (worker.sessionTime) {
        if (!current.firstSeen || worker.sessionTime < current.firstSeen) current.firstSeen = worker.sessionTime
        if (!current.lastSeen || worker.sessionTime > current.lastSeen) current.lastSeen = worker.sessionTime
      }
      workerSummary.set(worker.id, current)
    }

    workSessions.forEach((session) => {
      const minutes = session.duration ?? (
        session.checkOutTime
          ? Math.max(0, Math.round((session.checkOutTime.getTime() - session.checkInTime.getTime()) / 60000))
          : 0
      )
      touchWorker({
        id: session.workerId,
        name: formatWorkerName(session.worker),
        email: session.worker.email,
        phone: session.worker.phone,
        role: session.worker.role,
        minutes,
        sessionTime: session.checkInTime,
        locationLogCount: session.locationLogs.length,
        sessionCount: 1,
      })
    })

    // Build virtual sessions from maintenance records that have a clock-in time.
    // Workers use /workers/maintenance (not WorkSession) so this is the only source of their visit data.
    const maintenanceSessions = maintenanceRecords
      .filter((r) => r.checkInTime && r.assignedTo)
      .map((r) => {
        const checkInMs = r.checkInTime!.getTime()
        const checkOutMs = r.completedDate?.getTime()
        const duration = checkOutMs
          ? Math.max(0, Math.round((checkOutMs - checkInMs) / 60000))
          : r.status === "in_progress"
            ? Math.max(0, Math.round((Date.now() - checkInMs) / 60000))
            : null
        return {
          id: `maint-${r.id}`,
          workerId: r.assignedTo!,
          workerName: formatWorkerName(r.assignedUser),
          workerEmail: r.assignedUser?.email || "",
          workerPhone: "",
          workType: `maintenance`,
          status: r.status === "completed" ? "completed" : r.status === "in_progress" ? "active" : "scheduled",
          checkInTime: r.checkInTime!,
          checkOutTime: r.completedDate ?? null,
          duration,
          notes: r.title,
          workCompleted: r.completionNotes || r.notes || null,
          checkInLocation: r.checkInLocation,
          checkOutLocation: null,
          recentLocations: [] as any[],
          source: "maintenance" as const,
        }
      })

    // Count maintenance sessions in worker summary
    maintenanceSessions.forEach((session) => {
      touchWorker({
        id: session.workerId,
        name: session.workerName,
        email: session.workerEmail,
        minutes: session.duration ?? 0,
        sessionTime: session.checkInTime,
        locationLogCount: 0,
        sessionCount: 1,
      })
    })

    // Workers with maintenance records but no clock-in yet — still appear in summary
    maintenanceRecords
      .filter((r) => !r.checkInTime && r.assignedUser)
      .forEach((r) => {
        touchWorker({
          id: r.assignedUser!.id,
          name: formatWorkerName(r.assignedUser),
          email: r.assignedUser!.email,
          sessionTime: r.completedDate ?? r.updatedAt,
        })
      })

    amcAssignments.forEach((assignment: any) => {
      touchWorker({
        id: assignment.workerId,
        name: assignment.workerName,
        email: assignment.workerEmail,
        sessionTime: assignment.completedAt || assignment.scheduledDate,
      })
    })

    serviceCallAssignments.forEach((assignment) => {
      touchWorker({
        id: assignment.technicianId,
        name: formatWorkerName(assignment.technician),
        email: assignment.technician?.email || "",
        sessionTime: assignment.completedAt || (assignment.visitDate as Date | null) || assignment.scheduledDate,
      })
    })

    const formattedSessions = workSessions.map((session) => {
      const minutes = session.duration ?? (
        session.checkOutTime
          ? Math.max(0, Math.round((session.checkOutTime.getTime() - session.checkInTime.getTime()) / 60000))
          : null
      )

      return {
        id: session.id,
        workerId: session.workerId,
        workerName: formatWorkerName(session.worker),
        workerEmail: session.worker.email,
        workerPhone: session.worker.phone || "",
        workType: session.workType,
        status: session.status,
        checkInTime: session.checkInTime,
        checkOutTime: session.checkOutTime,
        duration: minutes,
        notes: session.notes,
        workCompleted: session.workCompleted,
        checkInLocation: parseJson(session.checkInLocation),
        checkOutLocation: parseJson(session.checkOutLocation),
        recentLocations: session.locationLogs.map((log) => ({
          id: log.id,
          latitude: Number(log.latitude),
          longitude: Number(log.longitude),
          accuracy: log.accuracy,
          speed: log.speed,
          heading: log.heading,
          timestamp: log.timestamp,
          createdAt: log.createdAt,
        })),
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        project: {
          ...project,
          address: [
            project.locationAddress,
            project.locationCity,
            project.locationState,
            project.locationZip,
          ].filter(Boolean).join(", ") || "No address",
          latitude: project.latitude === null ? null : Number(project.latitude),
          longitude: project.longitude === null ? null : Number(project.longitude),
          radius: project.locationRadius ?? 100,
        },
        stats: {
          workers: workerSummary.size,
          sessions: workSessions.length + maintenanceSessions.length,
          activeSessions:
            workSessions.filter((s) => !s.checkOutTime || s.status === "active").length +
            maintenanceSessions.filter((s) => s.status === "active").length,
          totalMinutes: Array.from(workerSummary.values()).reduce((sum, worker) => sum + worker.totalMinutes, 0),
          locationLogs: locationLogs.length,
          activities: activityLogs.length,
          maintenanceRecords: maintenanceRecords.length,
          amcAssignments: amcAssignments.length,
          serviceCallAssignments: serviceCallAssignments.length,
        },
        workers: Array.from(workerSummary.values())
          .filter((w) => {
            // When date filter is active, only show workers who had activity in range
            if (!from && !to) return true
            const seen = w.lastSeen ?? w.firstSeen
            if (!seen) return false
            if (dateFilter.gte && seen < dateFilter.gte) return false
            if (dateFilter.lte && seen > dateFilter.lte) return false
            return true
          })
          .sort((a, b) => {
            const bTime = b.lastSeen?.getTime() ?? 0
            const aTime = a.lastSeen?.getTime() ?? 0
            return bTime - aTime || a.workerName.localeCompare(b.workerName)
          }),
        workSessions: [...formattedSessions, ...maintenanceSessions]
          .sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime()),
        activityLogs: activityLogs.map((log) => ({
          id: log.id,
          action: log.action,
          description: log.description || "",
          timestamp: log.createdAt,
          userId: log.userId,
          userName: formatWorkerName(log.user),
          userEmail: log.user.email,
          metadata: parseJson(log.metadata) || {},
        })),
        locationLogs: locationLogs.map((log) => ({
          id: log.id,
          workerId: log.userId,
          workerName: formatWorkerName(log.user),
          workerEmail: log.user.email,
          workSessionId: log.workSessionId,
          projectId: log.workSession?.projectId || null,
          projectName: log.workSession?.project?.name || (log.workSessionId ? project.name : "No Project"),
          latitude: Number(log.latitude),
          longitude: Number(log.longitude),
          accuracy: log.accuracy,
          altitude: log.altitude,
          speed: log.speed,
          heading: log.heading,
          timestamp: log.timestamp,
          createdAt: log.createdAt,
        })),
        maintenanceRecords: maintenanceRecords.map((record) => ({
          id: record.id,
          title: record.title,
          equipmentName: record.equipmentName,
          equipmentLocation: record.equipmentLocation,
          type: record.type,
          status: record.status,
          priority: record.priority,
          scheduledDate: record.scheduledDate,
          completedDate: record.completedDate,
          assignedTo: record.assignedTo,
          assignedWorkerName: formatWorkerName(record.assignedUser),
          completionNotes: record.completionNotes,
          checkInTime: record.checkInTime,
          checkInLocation: record.checkInLocation,
        })),
        amcAssignments,
        serviceCallAssignments: serviceCallAssignments.map((a) => ({
          id: a.id,
          machineContractId: a.machineContractId,
          machineName: machineContractById.get(a.machineContractId)?.machineName || "Machine",
          machineNo: machineContractById.get(a.machineContractId)?.machineNo || "",
          clientName: machineContractById.get(a.machineContractId)?.clientName || "",
          technicianId: a.technicianId,
          technicianName: formatWorkerName(a.technician),
          technicianEmail: a.technician?.email || "",
          scheduledDate: a.scheduledDate,
          visitDate: a.visitDate,
          checkInTime: a.checkInTime,
          completedAt: a.completedAt,
          status: a.status,
          purpose: a.purpose,
          notes: a.notes,
          actualDuration: a.actualDuration,
          breakMinutes: a.breakMinutes,
          priority: a.priority,
        })),
      },
    })
  } catch (error) {
    console.error("Admin worker-site history error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

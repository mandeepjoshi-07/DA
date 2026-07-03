import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    const [projects, amcRows] = await Promise.all([
      // Projects with GPS + their maintenance assignments
      prisma.project.findMany({
        where: {
          companyId: user.companyId!,
          latitude: { not: null },
          longitude: { not: null },
        },
        select: {
          id: true,
          name: true,
          clientName: true,
          status: true,
          locationAddress: true,
          locationCity: true,
          locationState: true,
          latitude: true,
          longitude: true,
          locationRadius: true,
          maintenanceRecords: {
            where: { companyId: user.companyId!, assignedTo: { not: null } },
            select: {
              status: true,
              assignedTo: true,
              assignedUser: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
          },
          workflowStages: {
            select: {
              assignments: {
                select: {
                  user: { select: { id: true, firstName: true, lastName: true } },
                  role: true,
                },
              },
              tasks: {
                where: { assigneeId: { not: null } },
                select: {
                  status: true,
                  assignedUser: {
                    select: { id: true, firstName: true, lastName: true },
                  },
                },
              },
            },
          },
        },
      }),

      // AMC rows for projects in this company (need to join workers separately)
      prisma.amc.findMany({
        where: {
          companyId: user.companyId!,
          projectId: { not: null },
          OR: [
            { q1AssignedTo: { not: null } },
            { q2AssignedTo: { not: null } },
            { q3AssignedTo: { not: null } },
            { q4AssignedTo: { not: null } },
          ],
        },
        select: {
          projectId: true,
          q1AssignedTo: true, q1Status: true,
          q2AssignedTo: true, q2Status: true,
          q3AssignedTo: true, q3Status: true,
          q4AssignedTo: true, q4Status: true,
        },
      }),
    ])

    // Collect all unique worker IDs from AMC rows
    const amcWorkerIds = new Set<string>()
    for (const amc of amcRows) {
      for (const q of ["q1", "q2", "q3", "q4"] as const) {
        const id = (amc as any)[`${q}AssignedTo`]
        if (id) amcWorkerIds.add(id)
      }
    }

    // Bulk-fetch AMC worker names
    const amcWorkers = amcWorkerIds.size > 0
      ? await prisma.user.findMany({
          where: { id: { in: Array.from(amcWorkerIds) } },
          select: { id: true, firstName: true, lastName: true },
        })
      : []
    const workerById = new Map(amcWorkers.map(w => [w.id, w]))

    // Build per-project AMC worker map
    const amcByProject = new Map<string, { workerId: string; status: string }[]>()
    for (const amc of amcRows) {
      if (!amc.projectId) continue
      const list = amcByProject.get(amc.projectId) ?? []
      for (const q of ["q1", "q2", "q3", "q4"] as const) {
        const id = (amc as any)[`${q}AssignedTo`]
        const status = (amc as any)[`${q}Status`] ?? "pending"
        if (id) list.push({ workerId: id, status })
      }
      amcByProject.set(amc.projectId, list)
    }

    const sites = projects.map((p) => {
      // Collect all statuses per worker across all sources, then resolve final status
      const workerInfo = new Map<string, { id: string; name: string; role: string; statuses: string[] }>()

      const ensureWorker = (id: string, name: string, role: string) => {
        if (!workerInfo.has(id)) workerInfo.set(id, { id, name, role, statuses: [] })
      }

      // Maintenance workers
      for (const mr of p.maintenanceRecords) {
        if (!mr.assignedUser) continue
        const { id, firstName, lastName } = mr.assignedUser
        ensureWorker(id, `${firstName} ${lastName}`.trim(), "Maintenance")
        workerInfo.get(id)!.statuses.push(mr.status)
      }

      // AMC workers
      for (const entry of amcByProject.get(p.id) ?? []) {
        const w = workerById.get(entry.workerId)
        if (!w) continue
        ensureWorker(w.id, `${w.firstName} ${w.lastName}`.trim(), "AMC")
        workerInfo.get(w.id)!.statuses.push(entry.status)
      }

      // Workflow stage assignees
      for (const stage of p.workflowStages ?? []) {
        for (const assignment of stage.assignments ?? []) {
          const u = assignment.user
          if (!u) continue
          ensureWorker(u.id, `${u.firstName} ${u.lastName}`.trim(), assignment.role || "Associate")
          // Stage assignments don't carry individual status; mark as active
          workerInfo.get(u.id)!.statuses.push("active")
        }
        // Workflow task assignees
        for (const task of stage.tasks ?? []) {
          const u = task.assignedUser
          if (!u) continue
          ensureWorker(u.id, `${u.firstName} ${u.lastName}`.trim(), "Associate")
          workerInfo.get(u.id)!.statuses.push(task.status)
        }
      }

      // Resolve final status: if any task is non-completed/non-cancelled → "pending"
      const INACTIVE = new Set(["completed", "cancelled"])
      const workerMap = new Map(
        Array.from(workerInfo.values()).map(({ statuses, ...rest }) => {
          const hasPending = statuses.some((s) => !INACTIVE.has(s))
          return [rest.id, { ...rest, status: hasPending ? "pending" : "completed" }]
        })
      )

      const workers = Array.from(workerMap.values())
      const pendingCount = p.maintenanceRecords.filter(
        (mr) => mr.status !== "completed" && mr.status !== "cancelled"
      ).length

      return {
        id: p.id,
        name: p.name,
        clientName: p.clientName,
        status: p.status,
        address: [p.locationAddress, p.locationCity, p.locationState].filter(Boolean).join(", ") || "No address",
        latitude: Number(p.latitude),
        longitude: Number(p.longitude),
        radius: p.locationRadius ?? 100,
        workers,
        pendingCount,
        totalMaintenance: p.maintenanceRecords.length,
      }
    })

    sites.sort((a, b) => b.pendingCount - a.pendingCount || a.name.localeCompare(b.name))

    return NextResponse.json({ success: true, data: sites })
  } catch (error) {
    console.error("Admin associate-sites error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

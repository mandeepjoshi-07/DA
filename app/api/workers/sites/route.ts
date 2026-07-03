import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedWorker } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })

    // Fetch all three assignment sources in parallel
    const [maintenanceRecords, amcItems, serviceAssignments] = await Promise.all([
      // 1. Maintenance records assigned to this worker
      prisma.maintenanceRecord.findMany({
        where: { companyId: user.companyId!, assignedTo: user.id },
        select: {
          status: true,
          completedDate: true,
          project: {
            select: {
              id: true, name: true, clientName: true, status: true,
              locationAddress: true, locationCity: true, locationState: true,
              latitude: true, longitude: true, locationRadius: true,
            },
          },
        },
      }),

      // 2. AMC quarters assigned to this worker
      prisma.amc.findMany({
        where: {
          companyId: user.companyId!,
          OR: [
            { q1AssignedTo: user.id },
            { q2AssignedTo: user.id },
            { q3AssignedTo: user.id },
            { q4AssignedTo: user.id },
          ],
        },
        select: {
          q1AssignedTo: true, q1Status: true,
          q2AssignedTo: true, q2Status: true,
          q3AssignedTo: true, q3Status: true,
          q4AssignedTo: true, q4Status: true,
          project: {
            select: {
              id: true, name: true, clientName: true, status: true,
              locationAddress: true, locationCity: true, locationState: true,
              latitude: true, longitude: true, locationRadius: true,
            },
          },
        },
      }),

      // 3. Machine service assignments
      prisma.machineAssignment.findMany({
        where: { companyId: user.companyId!, technicianId: user.id },
        select: {
          status: true,
          completedAt: true,
          machineContract: {
            select: {
              id: true, machineName: true, clientName: true, location: true,
              projectName: true,
            },
          },
        },
      }),
    ])

    // Build deduplicated site map keyed by projectId
    const siteMap = new Map<string, {
      id: string; name: string; clientName: string; projectStatus: string
      address: string; latitude: number | null; longitude: number | null; radius: number
      pendingCount: number; totalCount: number; sources: Set<string>
    }>()

    // Helper: add/update a project-based site
    const addProjectSite = (
      project: { id: string; name: string; clientName: string; status: string;
        locationAddress: string | null; locationCity: string | null; locationState: string | null;
        latitude: any; longitude: any; locationRadius: number | null },
      source: string,
      isPending: boolean
    ) => {
      const existing = siteMap.get(project.id)
      const address = [project.locationAddress, project.locationCity, project.locationState].filter(Boolean).join(", ") || "No address"
      if (existing) {
        existing.sources.add(source)
        existing.totalCount++
        if (isPending) existing.pendingCount++
      } else {
        siteMap.set(project.id, {
          id: project.id,
          name: project.name,
          clientName: project.clientName,
          projectStatus: project.status,
          address,
          latitude: project.latitude ? Number(project.latitude) : null,
          longitude: project.longitude ? Number(project.longitude) : null,
          radius: project.locationRadius ?? 100,
          pendingCount: isPending ? 1 : 0,
          totalCount: 1,
          sources: new Set([source]),
        })
      }
    }

    // Process maintenance records
    for (const r of maintenanceRecords) {
      if (!r.project) continue
      addProjectSite(r.project, "maintenance", r.status !== "completed" && r.status !== "cancelled")
    }

    // Process AMC quarters
    const QUARTERS = ["q1", "q2", "q3", "q4"] as const
    for (const amc of amcItems) {
      if (!amc.project) continue
      for (const q of QUARTERS) {
        if ((amc as any)[`${q}AssignedTo`] === user.id) {
          const status = (amc as any)[`${q}Status`] ?? "pending"
          addProjectSite(amc.project, "amc", status !== "done")
        }
      }
    }

    // Process machine assignments (no GPS — include as non-map sites)
    const machineSites: {
      id: string; name: string; clientName: string; address: string
      latitude: null; longitude: null; radius: number
      pendingCount: number; totalCount: number; sources: string[]
    }[] = []
    const machineMap = new Map<string, typeof machineSites[0]>()
    for (const a of serviceAssignments) {
      if (!a.machineContract) continue
      const key = `machine_${a.machineContract.id}`
      const existing = machineMap.get(key)
      const isPending = a.status !== "done"
      if (existing) {
        existing.totalCount++
        if (isPending) existing.pendingCount++
      } else {
        machineMap.set(key, {
          id: key,
          name: a.machineContract.machineName || a.machineContract.projectName || "Machine",
          clientName: a.machineContract.clientName,
          address: a.machineContract.location || a.machineContract.projectName || "No address",
          latitude: null,
          longitude: null,
          radius: 100,
          pendingCount: isPending ? 1 : 0,
          totalCount: 1,
          sources: ["service"],
        })
      }
    }
    machineMap.forEach(v => machineSites.push(v))

    // Convert site map to array
    const projectSites = Array.from(siteMap.values()).map(s => ({
      ...s,
      sources: Array.from(s.sources),
    }))

    // Separate sites with GPS (map-able) from text-only
    const withGps = projectSites.filter(s => s.latitude !== null && s.longitude !== null)
    const withoutGps = [...projectSites.filter(s => s.latitude === null), ...machineSites]

    // Sort: pending first, then alphabetically
    const sort = (arr: any[]) => arr.sort((a, b) => b.pendingCount - a.pendingCount || a.name.localeCompare(b.name))

    return NextResponse.json({
      success: true,
      data: {
        mapSites: sort(withGps),
        listOnlySites: sort(withoutGps),
        total: projectSites.length + machineSites.length,
      },
    })
  } catch (error) {
    console.error("Worker sites error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

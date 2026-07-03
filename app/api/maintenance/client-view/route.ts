import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireAuth } from "@/lib/auth"
import { getMaintenanceDerivedStatus, sortMaintenanceByUrgency } from "@/lib/utils/maintenance-status"

// GET /api/maintenance/client-view
// Mode 1 (no params)       → all clients summary  (used by ClientGroupedMaintenance widget)
// Mode 2 (?clientId=xxx)   → projects for a client with installed-item counts
// Mode 3 (?projectId=xxx)  → installed items (StockOutItems) with maintenance records for a project

export async function GET(request: NextRequest) {
  try {
    const user: any = await requireAuth(request)
    if (!user || user instanceof Response) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    if (!user.companyId) {
      return NextResponse.json({ success: false, error: "User company not found" }, { status: 404 })
    }

    const { searchParams } = new URL(request.url)
    const clientId  = searchParams.get("clientId")
    const projectId = searchParams.get("projectId")

    if (projectId) return getInstalledItems(user.companyId, projectId)
    if (clientId)  return getProjectsForClient(user.companyId, clientId)
    return getAllClientsSummary(user.companyId)
  } catch (error) {
    console.error("[maintenance/client-view] Error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch maintenance data", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}

// ─── Mode 1: All clients summary ────────────────────────────────────────────

async function getAllClientsSummary(companyId: string) {
  // Fetch maintenance records (backward-compat shape used by ClientGroupedMaintenance)
  const records = await prisma.maintenanceRecord.findMany({
    where: { companyId, projectId: { not: null }, inventoryItemId: { not: null } },
    select: {
      id: true,
      title: true,
      equipmentName: true,
      status: true,
      priority: true,
      scheduledDate: true,
      notificationSentAt: true,
      stockOutItemId: true,
      inventoryItemId: true,
      projectId: true,
      createdAt: true,
      inventoryItem: { select: { id: true, name: true, category: true, unit: true } },
      project: {
        select: {
          id: true, name: true, clientName: true, clientEmail: true,
          clientPhone: true, clientId: true, status: true,
        },
      },
      maintenanceTemplate: {
        select: { id: true, name: true, frequency: true, frequencyDays: true, priority: true, serviceType: true, servicePrice: true },
      },
    },
    orderBy: { scheduledDate: "asc" },
  } as any)

  const clientMap = new Map<string, any>()

  for (const record of records as any[]) {
    if (!record.project) continue
    const clientKey = record.project.clientId || `name:${record.project.clientName || "Unknown Client"}`

    if (!clientMap.has(clientKey)) {
      clientMap.set(clientKey, {
        clientName:  record.project.clientName  || "Unknown Client",
        clientEmail: record.project.clientEmail || null,
        clientPhone: record.project.clientPhone || null,
        clientId:    record.project.clientId    || null,
        projects: new Map(),
      })
    }

    const client = clientMap.get(clientKey)!
    const projId = record.project.id
    if (!client.projects.has(projId)) {
      client.projects.set(projId, { projectId: projId, projectName: record.project.name, projectStatus: record.project.status, items: [] })
    }

    const derived = getMaintenanceDerivedStatus(record)
    client.projects.get(projId)!.items.push({
      maintenanceId:       record.id,
      title:               record.title,
      equipmentName:       record.equipmentName,
      status:              record.status,
      derivedStatus:       derived.derivedStatus,
      isOverdue:           derived.isOverdue,
      daysOverdue:         derived.daysOverdue,
      priority:            record.priority,
      scheduledDate:       record.scheduledDate,
      notificationSentAt:  record.notificationSentAt,
      stockOutItemId:      record.stockOutItemId,
      inventoryItem:       record.inventoryItem,
      maintenanceTemplate: record.maintenanceTemplate,
      createdAt:           record.createdAt,
    })
  }

  const clients = Array.from(clientMap.values()).map((c) => {
    const projects = Array.from(c.projects.values())
    const allItems = projects.flatMap((p: any) => p.items)
    return {
      clientName:              c.clientName,
      clientEmail:             c.clientEmail,
      clientPhone:             c.clientPhone,
      clientId:                c.clientId,
      totalProjects:           projects.length,
      pendingMaintenanceCount: allItems.filter((i: any) => i.status !== "completed" && i.status !== "cancelled").length,
      overdueCount:            allItems.filter((i: any) => getMaintenanceDerivedStatus(i).isOverdue).length,
      projects,
    }
  })

  return NextResponse.json({ success: true, data: clients })
}

// ─── Mode 2: Projects for a client ──────────────────────────────────────────

async function getProjectsForClient(companyId: string, clientId: string) {
  const today = new Date()

  // Find projects for this client — either via clientId FK or by matching clientName on a client record
  const client = await prisma.client.findFirst({
    where: { id: clientId, companyId },
    select: { id: true, name: true, email: true, phone: true },
  })

  const projects = await prisma.project.findMany({
    where: { companyId, clientId },
    select: {
      id: true,
      name: true,
      status: true,
      stockOuts: {
        select: { items: { select: { id: true } } },
      },
      maintenanceRecords: {
        where: { status: { notIn: ["completed", "cancelled"] } },
        select: { id: true, status: true, scheduledDate: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  const result = projects.map((p) => {
    const installedItemsCount = p.stockOuts.reduce((s, so) => s + so.items.length, 0)
    const dueServices = p.maintenanceRecords.filter((m) =>
      getMaintenanceDerivedStatus(m, today).isOverdue || (m.scheduledDate && new Date(m.scheduledDate) <= today)
    )
    const overdueServices = p.maintenanceRecords.filter((m) => getMaintenanceDerivedStatus(m, today).isOverdue)
    return {
      projectId:           p.id,
      projectName:         p.name,
      projectStatus:       p.status,
      installedItemsCount,
      dueServicesCount:    dueServices.length,
      overdueServicesCount: overdueServices.length,
      totalPendingCount:   p.maintenanceRecords.length,
    }
  })

  return NextResponse.json({
    success: true,
    data: {
      clientId,
      clientName:  client?.name  || "Unknown Client",
      clientEmail: client?.email || null,
      clientPhone: client?.phone || null,
      projects:    result,
    },
  })
}

// ─── Mode 3: Installed items for a project ──────────────────────────────────

async function getInstalledItems(companyId: string, projectId: string) {
  const today = new Date()
  const soonThreshold = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000) // 7 days

  // Get project info
  const project = await prisma.project.findFirst({
    where: { id: projectId, companyId },
    select: { id: true, name: true, status: true, clientId: true, clientName: true },
  })

  if (!project) {
    return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
  }

  // Get all StockOutItems for this project
  const stockOutItems = await (prisma.stockOutItem as any).findMany({
    where: { companyId, stockOut: { projectId } },
    include: {
      stockOut: { select: { id: true, issuedAt: true } },
      inventory: {
        include: {
          inventoryItem: {
            include: {
              maintenanceTemplate: {
                select: { id: true, name: true, frequency: true, frequencyDays: true, serviceType: true, servicePrice: true, priority: true, type: true },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  })

  if (!stockOutItems.length) {
    return NextResponse.json({ success: true, data: { project, installedItems: [] } })
  }

  const stockOutItemIds = stockOutItems.map((i: any) => i.id)

  // Fetch all maintenance records linked to these stock-out items
  const maintenanceRecords = await prisma.maintenanceRecord.findMany({
    where: { companyId, stockOutItemId: { in: stockOutItemIds } },
    select: {
      id: true,
      stockOutItemId: true,
      title: true,
      scheduledDate: true,
      status: true,
      type: true,
      priority: true,
      completedDate: true,
      notes: true,
      cost: true,
      assignedTo: true,
      maintenanceTemplate: { select: { serviceType: true, servicePrice: true } },
      assignedUser: { select: { firstName: true, lastName: true } },
    },
    orderBy: { scheduledDate: "asc" },
  } as any)

  // Build a map: stockOutItemId → sorted maintenance records
  const recordMap = new Map<string, any[]>()
  for (const r of maintenanceRecords) {
    const list = recordMap.get((r as any).stockOutItemId) || []
    list.push(r)
    recordMap.set((r as any).stockOutItemId, list)
  }

  // Build installed items array
  const installedItems = stockOutItems.map((item: any) => {
    const invItem    = item.inventory?.inventoryItem
    const template   = invItem?.maintenanceTemplate
    const records    = recordMap.get(item.id) || []
    const installDate = item.installationDate ?? item.stockOut?.issuedAt ?? null

    // Calculate overall status
    const recordsWithDerivedStatus = sortMaintenanceByUrgency(records).map((r) => ({
      ...r,
      ...getMaintenanceDerivedStatus(r, today),
    }))
    const pendingRecords   = recordsWithDerivedStatus.filter((r) => r.status !== "completed" && r.status !== "cancelled")
    const overdueRecords   = recordsWithDerivedStatus.filter((r) => r.isOverdue)
    const upcomingRecords  = pendingRecords.filter((r) => r.scheduledDate && new Date(r.scheduledDate) >= today)

    const nextRecord = upcomingRecords[0] || null
    const nextServiceDate = nextRecord?.scheduledDate || null

    let overallStatus: string
    if (!template) {
      overallStatus = "no_template"
    } else if (overdueRecords.length > 0) {
      overallStatus = "overdue"
    } else if (nextServiceDate && new Date(nextServiceDate) <= soonThreshold) {
      overallStatus = "due_soon"
    } else if (nextServiceDate) {
      overallStatus = "ok"
    } else if (records.length > 0 && pendingRecords.length === 0) {
      overallStatus = "all_done"
    } else {
      overallStatus = "ok"
    }

    return {
      stockOutItemId:   item.id,
      stockOutId:       item.stockOutId,
      inventoryItemId:  invItem?.id || null,
      itemName:         invItem?.name || "Unknown Item",
      itemCategory:     invItem?.category || null,
      quantity:         item.quantity,
      serialNumbers:    item.serialNumber ? item.serialNumber.split(",").map((s: string) => s.trim()).filter(Boolean) : [],
      installationDate: installDate,
      templateId:       template?.id || null,
      templateName:     template?.name || null,
      templateFrequency: template?.frequency || null,
      serviceType:      template?.serviceType || null,
      servicePrice:     template?.servicePrice ? Number(template.servicePrice) : null,
      nextServiceDate,
      overallStatus,
      totalRecords:     records.length,
      completedCount:   records.filter((r) => r.status === "completed").length,
      overdueCount:     overdueRecords.length,
      maintenanceRecords: recordsWithDerivedStatus.map((r) => ({
        id:            r.id,
        title:         r.title,
        scheduledDate: r.scheduledDate,
        completedDate: r.completedDate,
        status:        r.status,
        derivedStatus: r.derivedStatus,
        isOverdue:     r.isOverdue,
        daysOverdue:   r.daysOverdue,
        type:          r.type,
        priority:      r.priority,
        notes:         r.notes,
        cost:          r.cost ? Number(r.cost) : null,
        serviceType:   r.maintenanceTemplate?.serviceType || template?.serviceType || null,
        assignedTo:    (r as any).assignedUser
          ? [`${(r as any).assignedUser.firstName || ""}`, `${(r as any).assignedUser.lastName || ""}`].filter(Boolean).join(" ") || null
          : null,
      })),
    }
  })

  return NextResponse.json({
    success: true,
    data: {
      project: {
        projectId:   project.id,
        projectName: project.name,
        clientId:    project.clientId,
        clientName:  project.clientName,
      },
      installedItems,
    },
  })
}

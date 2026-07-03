import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import ExcelJS from "exceljs"
import {
  BULK_COLUMNS,
  parseAndValidateBulkRow,
  type BulkRowError,
  type ParsedBulkRow,
} from "@/lib/project-bulk"
import { NotificationHelper } from "@/lib/utils/notification-helper"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { getFilteredStages } from "@/lib/constants/work-stages"

const MAX_ROWS = 150
const MAX_FILE_SIZE_KB = 500

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file uploaded. Please select an Excel file." },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE_KB * 1024) {
      return NextResponse.json(
        { success: false, error: `File must be under ${MAX_FILE_SIZE_KB} KB. Use fewer rows or split the file.` },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const workbook = new ExcelJS.Workbook()
    const buffer = Buffer.from(new Uint8Array(arrayBuffer))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any)
    const sheet = workbook.worksheets[0]
    if (!sheet) {
      return NextResponse.json(
        { success: false, error: "Excel file has no sheets" },
        { status: 400 }
      )
    }

    // Fetch company settings, managers, and active clients in parallel
    const [company, managers, clients] = await Promise.all([
      prisma.company.findUnique({
        where: { id: user.companyId! },
        select: {
          unitSystem: true,
          workStagesEnabled: true,
          workStagePermissionEnabled: true,
          allowedWorkStages: true,
        },
      }),
      prisma.user.findMany({
        where: {
          companyId: user.companyId!,
          isActive: true,
          role: { in: ["owner", "admin", "manager"] },
        },
        select: { id: true, firstName: true, lastName: true, role: true },
      }),
      prisma.client.findMany({
        where: { companyId: user.companyId!, deletedAt: null, isActive: true },
        select: { id: true, name: true, email: true, phone: true },
      }),
    ])
    const companyUnitSystem = (company?.unitSystem as string) || "Imperial"

    // Determine which stages to create for every project in this batch
    const stagesToCreate = getFilteredStages(
      company?.workStagesEnabled ?? true,
      company?.workStagePermissionEnabled ?? false,
      Array.isArray(company?.allowedWorkStages) ? (company.allowedWorkStages as string[]) : null
    )

    // Build lookup: "first last - role" (lowercased) → user id
    const managerByLabel = new Map<string, string>()
    managers.forEach((m) => {
      const label = `${m.firstName} ${m.lastName} - ${m.role}`.toLowerCase()
      managerByLabel.set(label, m.id)
      managerByLabel.set(`${m.firstName} ${m.lastName}`.toLowerCase(), m.id)
    })

    // Build lookup: client name (lowercased) → client record
    const clientByName = new Map<string, { id: string; name: string; email: string | null; phone: string | null }>()
    clients.forEach((c) => {
      clientByName.set(c.name.toLowerCase().trim(), c)
    })

    // Row 1 = headers, row 2 = hints, row 3+ = data
    const rows: ParsedBulkRow[] = []
    const allErrors: BulkRowError[] = []

    const dataStartRow = 3
    const maxRow = dataStartRow + MAX_ROWS
    let emptyRowCount = 0
    const STOP_AFTER_EMPTY = 3

    for (let r = dataStartRow; r < maxRow; r++) {
      if (rows.length >= MAX_ROWS) break
      const row = sheet.getRow(r)
      const raw: Record<string, unknown> = {}
      BULK_COLUMNS.forEach((key, i) => {
        const cell = row.getCell(i + 1)
        let val: unknown = cell?.value
        // Date picker / formatted date cell → Date object
        if (val instanceof Date) {
          val = val.toISOString().split("T")[0]
        } else if (val !== null && val !== undefined && typeof val === "object") {
          if ("result" in (val as object)) {
            // Formula cell with cached result — use result
            const r2 = (val as any).result
            val = r2 instanceof Date ? r2.toISOString().split("T")[0] : (r2 ?? null)
          } else if ("formula" in (val as object)) {
            // Formula cell with no cached result (e.g. VLOOKUP on empty row) — treat as empty
            val = null
          } else if ("text" in (val as object)) {
            // Excel hyperlink object { text, hyperlink }
            val = (val as any).text
          }
        }
        raw[key] = val
      })

      const hasAny = BULK_COLUMNS.some((k) => raw[k] != null && String(raw[k]).trim() !== "")
      if (!hasAny) {
        emptyRowCount++
        if (emptyRowCount >= STOP_AFTER_EMPTY) break
        continue
      }
      emptyRowCount = 0

      // Skip hint row
      const firstVal = String(raw.name || "").trim()
      if (firstVal === "Required" || firstVal === "Optional") continue

      const { data, errors } = parseAndValidateBulkRow(raw, r)
      if (errors.length > 0) {
        allErrors.push(...errors)
        continue
      }

      // Resolve client by name to check if they exist in DB
      const clientNameKey = (data.clientName || "").toLowerCase().trim()
      const matchedClient = clientByName.get(clientNameKey)

      // For new clients, require phone, company, and address
      if (!matchedClient) {
        if (!data.clientPhone) {
          allErrors.push({ row: r, field: "clientPhone", message: `Client "${data.clientName}" not found. Please provide clientPhone for new clients.` })
          continue
        }
        if (!data.clientCompany) {
          allErrors.push({ row: r, field: "clientCompany", message: `Client "${data.clientName}" not found. Please provide clientCompany for new clients.` })
          continue
        }
        if (!data.clientAddress) {
          allErrors.push({ row: r, field: "clientAddress", message: `Client "${data.clientName}" not found. Please provide clientAddress for new clients.` })
          continue
        }
      }

      rows.push(data)
    }

    if (allErrors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed. Fix the errors and re-upload.",
          errors: allErrors,
        },
        { status: 400 }
      )
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid data rows found. Ensure row 1 is headers, row 2 is hints, and data starts from row 3." },
        { status: 400 }
      )
    }

    const companyId = user.companyId as string
    let created = 0

    // Create projects one at a time (each needs a transaction for workflow stages)
    for (const row of rows) {
      // projectType is already resolved to internal value by parseAndValidateBulkRow
      const resolvedProjectType: string | null = row.projectType ?? null

      // Resolve project manager: "First Last - role" → user ID
      let resolvedManagerId: string | null = null
      if (row.projectManager) {
        resolvedManagerId = managerByLabel.get(row.projectManager.toLowerCase()) ?? null
      }

      // Resolve client: name → clientId, auto-fill email/phone if blank
      let resolvedClientId: string | null = null
      let resolvedClientEmail = row.clientEmail
      let resolvedClientPhone = row.clientPhone ?? null
      if (row.clientName) {
        const matchedClient = clientByName.get(row.clientName.toLowerCase().trim())
        if (matchedClient) {
          // Existing client — link and auto-fill contact details if not in row
          resolvedClientId = matchedClient.id
          if (!resolvedClientEmail && matchedClient.email) {
            resolvedClientEmail = matchedClient.email
          }
          if (!resolvedClientPhone && matchedClient.phone) {
            resolvedClientPhone = matchedClient.phone
          }
        } else {
          // New client — create a Client record so it appears in /clients
          // Add to lookup map so duplicate names in the same batch reuse the same record
          const newClient = await prisma.client.create({
            data: {
              companyId,
              createdByUserId: user.id,
              name: row.clientName,
              email: resolvedClientEmail || null,
              phone: resolvedClientPhone || null,
              companyName: row.clientCompany || null,
              address: row.clientAddress || null,
              isActive: true,
            },
          })
          resolvedClientId = newClient.id
          clientByName.set(row.clientName.toLowerCase().trim(), {
            id: newClient.id,
            name: newClient.name,
            email: newClient.email,
            phone: newClient.phone,
          })
        }
      }

      // clientEmail guaranteed to be present (validated in parse loop above)

      const result = await prisma.$transaction(async (tx) => {
        const project = await tx.project.create({
          data: {
            companyId,
            createdById: user.id,
            name: row.name,
            description: row.description ?? null,
            projectType: resolvedProjectType,
            priority: row.priority as any,
            clientName: row.clientName,
            clientId: resolvedClientId,
            clientEmail: resolvedClientEmail,
            clientPhone: resolvedClientPhone,
            locationAddress: row.locationAddress,
            locationCity: row.locationCity,
            locationState: row.locationState ?? null,
            locationZip: row.locationZip ?? null,
            landmark: row.landmark ?? null,
            startDate: row.startDate ? new Date(row.startDate) : null,
            endDate: row.endDate ? new Date(row.endDate) : null,
            estimatedDuration: row.estimatedDuration ?? null,
            budget: row.budget ?? null,
            projectManagerId: resolvedManagerId,
            requiresPermit: row.requiresPermit,
            hasExistingSystem: row.hasExistingSystem,
            notes: row.notes ?? null,
            unitSystem: row.unitSystem || companyUnitSystem,
            status: "Pending",
          } as any,
        })

        // Create workflow stages — filtered by company work-stage permissions
        const workflowStagesData = stagesToCreate.map((stageData) => ({
          projectId: project.id,
          companyId,
          title: stageData.title,
          name: stageData.name,
          description: stageData.description,
          order: stageData.order,
          status: "pending" as const,
          estimatedDuration: stageData.estimatedDuration,
          deliverables: JSON.stringify(stageData.deliverables),
          createdById: user.id,
        }))

        if (workflowStagesData.length > 0) {
          await tx.workflowStage.createMany({ data: workflowStagesData })
        }

        const createdStages = await tx.workflowStage.findMany({
          where: { projectId: project.id },
          orderBy: { order: "asc" },
        })

        const allTasksData = createdStages.flatMap((stage, stageIndex) => {
          const stageData = stagesToCreate[stageIndex]
          return [
            { stageId: stage.id, companyId, title: `${stageData.name} - Planning`, name: `${stageData.name} - Planning`, description: `Plan and prepare for ${stageData.name.toLowerCase()}`, priority: "medium" as const, status: "pending" as const, order: 1, createdById: user.id },
            { stageId: stage.id, companyId, title: `${stageData.name} - Execution`, name: `${stageData.name} - Execution`, description: `Execute ${stageData.name.toLowerCase()} activities`, priority: "high" as const, status: "pending" as const, order: 2, createdById: user.id },
            { stageId: stage.id, companyId, title: `${stageData.name} - Review`, name: `${stageData.name} - Review`, description: `Review and validate ${stageData.name.toLowerCase()} completion`, priority: "medium" as const, status: "pending" as const, order: 12, createdById: user.id },
          ]
        })

        if (allTasksData.length > 0) {
          await tx.workflowTask.createMany({ data: allTasksData })
        }

        // Create activity log for project creation (same as /api/projects POST)
        await tx.activityLog.create({
          data: {
            projectId: project.id,
            companyId,
            userId: user.id,
            action: "project_created",
            description: `Project "${project.name}" was created with ${createdStages.length} workflow stages`,
            metadata: JSON.stringify({
              projectName: project.name,
              stagesCreated: createdStages.length,
              clientName: project.clientName,
            }),
          },
        })

        return { project, stagesCount: createdStages.length }
      }, { timeout: 30000 })

      // Send notifications (same as /api/projects POST)
      try {
        await NotificationHelper.notifyProjectAction(
          { companyId, userId: user.id, userRole: user.role },
          result.project.id,
          result.project.name,
          "created",
          false
        )

        if (resolvedManagerId && resolvedManagerId !== user.id) {
          await NotificationHelper.notifyUser(
            companyId,
            resolvedManagerId,
            "Project Assignment",
            `You have been assigned as project manager for "${result.project.name}"`,
            "info",
            `/projects/${result.project.id}`,
            { projectId: result.project.id, action: "assigned", projectName: result.project.name }
          )
        }
      } catch (notificationError) {
        console.error("Error sending project creation notifications:", notificationError)
      }

      // Log activity (same as /api/projects POST)
      try {
        const { ipAddress, userAgent } = ActivityLogService.extractRequestContext(request as unknown as Request)
        await ActivityLogService.logUserActivity({
          userId: user.id,
          action: "project_created",
          description: `Created project "${result.project.name}"`,
          ipAddress,
          userAgent,
          metadata: {
            projectId: result.project.id,
            projectName: result.project.name,
            clientName: result.project.clientName,
            projectType: result.project.projectType,
            stagesCreated: result.stagesCount,
            assignedManager: resolvedManagerId ? "Yes" : "No",
            budget: result.project.budget,
            location: result.project.locationAddress,
          },
        })

        await ActivityLogService.logActivity({
          userId: user.id,
          companyId,
          action: "project_created",
          description: `Project "${result.project.name}" created by ${user.firstName} ${user.lastName}`,
          entityType: "project",
          entityId: result.project.id,
          metadata: {
            projectName: result.project.name,
            projectId: result.project.id,
            clientName: result.project.clientName,
            projectType: result.project.projectType,
            priority: result.project.priority,
            budget: result.project.budget,
            projectManagerId: resolvedManagerId,
            stagesCreated: result.stagesCount,
            ipAddress,
            userAgent,
          },
        })
      } catch (e) {
        console.error("Failed to log project creation activity:", e)
      }

      created++
    }

    return NextResponse.json({
      success: true,
      data: { created },
      message: `Bulk upload complete: ${created} project${created === 1 ? "" : "s"} created.`,
    })
  } catch (error: any) {
    console.error("Projects bulk upload error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Bulk upload failed" },
      { status: 500 }
    )
  }
}

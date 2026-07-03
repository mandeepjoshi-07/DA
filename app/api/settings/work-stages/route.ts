import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { ALL_STAGE_NAMES } from "@/lib/constants/work-stages"

// GET /api/settings/work-stages
// Returns current work-stage settings + which stages are locked (in use in existing projects)
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Read company work-stage columns via raw SQL — the Prisma client may
    // not yet have these columns in its types (same pattern as the HVAC
    // factors). Raw SQL works against the actual MySQL columns and is
    // resilient to a stale client.
    let workStagesEnabled = true
    let workStagePermissionEnabled = false
    let allowedWorkStages: string[] = []
    try {
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT workStagesEnabled, workStagePermissionEnabled, allowedWorkStages
           FROM \`companies\` WHERE \`id\` = ? LIMIT 1`,
        user.companyId
      )
      const row = rows[0]
      if (!row) {
        return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
      }
      // MySQL TINYINT(1) → 0/1; cast safely.
      workStagesEnabled = row.workStagesEnabled === null || row.workStagesEnabled === undefined
        ? true
        : Boolean(Number(row.workStagesEnabled))
      workStagePermissionEnabled = row.workStagePermissionEnabled === null || row.workStagePermissionEnabled === undefined
        ? false
        : Boolean(Number(row.workStagePermissionEnabled))
      // JSON column may come back as a string or already-parsed array.
      const raw = row.allowedWorkStages
      if (Array.isArray(raw)) {
        allowedWorkStages = raw as string[]
      } else if (typeof raw === "string" && raw.length > 0) {
        try {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) allowedWorkStages = parsed
        } catch {
          /* ignore — keep empty */
        }
      }
    } catch (e) {
      // Most likely: the column doesn't exist on this DB (older migration).
      // Fall back to safe defaults so the UI still renders.
      console.error("work-stages: company columns read failed; using defaults:", e)
    }

    const [projectCount, usedStageRows] = await Promise.all([
      prisma.project.count({ where: { companyId: user.companyId } }),
      // Fetch distinct stage names already created under this company
      prisma.workflowStage.findMany({
        where: { companyId: user.companyId },
        select: { name: true },
        distinct: ["name"],
      }),
    ])

    const usedStages: string[] = usedStageRows.map((r) => r.name)

    return NextResponse.json({
      success: true,
      data: {
        workStagesEnabled,
        workStagePermissionEnabled,
        allowedWorkStages,
        // Stages that exist in at least one project — these are locked in the UI
        usedStages,
        // Can only flip workStagesEnabled when there are zero projects
        canToggleWorkStages: projectCount === 0,
        projectCount,
        // All available stage names so the UI can render checkboxes
        allStageNames: ALL_STAGE_NAMES,
      },
    })
  } catch (error: any) {
    console.error("GET work-stages settings error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : error?.message || "Internal server error",
      },
      { status: 500 }
    )
  }
}

// POST /api/settings/work-stages
// Updates work-stage settings with safety guards
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { workStagesEnabled, workStagePermissionEnabled, allowedWorkStages } = body

    // Read current company state via raw SQL — same defensive pattern as
    // the GET handler, so a stale Prisma client doesn't block saves.
    let currentEnabled = true
    try {
      const rows = await prisma.$queryRawUnsafe<any[]>(
        `SELECT workStagesEnabled FROM \`companies\` WHERE \`id\` = ? LIMIT 1`,
        user.companyId
      )
      const r = rows[0]
      if (!r) {
        return NextResponse.json({ success: false, error: "Company not found" }, { status: 404 })
      }
      currentEnabled = r.workStagesEnabled === null || r.workStagesEnabled === undefined
        ? true
        : Boolean(Number(r.workStagesEnabled))
    } catch (e) {
      console.error("work-stages POST: read failed:", e)
    }

    const [projectCount, usedStageRows] = await Promise.all([
      prisma.project.count({ where: { companyId: user.companyId } }),
      prisma.workflowStage.findMany({
        where: { companyId: user.companyId },
        select: { name: true },
        distinct: ["name"],
      }),
    ])

    const usedStages: string[] = usedStageRows.map((r) => r.name)

    // Guard 1: workStagesEnabled can only change when company has zero projects
    if (
      workStagesEnabled !== undefined &&
      workStagesEnabled !== currentEnabled &&
      projectCount > 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Cannot change 'Enable Work Stages' after projects have been created.",
        },
        { status: 403 }
      )
    }

    // Guard 2: Cannot remove a stage that is already in use in existing projects
    if (Array.isArray(allowedWorkStages)) {
      const removedUsedStages = usedStages.filter(
        (s) => !allowedWorkStages.includes(s)
      )
      if (removedUsedStages.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Cannot remove stages that are already used in existing projects: ${removedUsedStages.join(", ")}`,
          },
          { status: 403 }
        )
      }

      // Guard 3: any *newly added* stage must be in the predefined list.
      // Stages that are already used in existing projects (usedStages) may
      // pre-date the current predefined list — accept them as-is so saves
      // don't break for older companies.
      const invalidStages = allowedWorkStages.filter(
        (s: string) => !ALL_STAGE_NAMES.includes(s) && !usedStages.includes(s)
      )
      if (invalidStages.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Unknown stage names: ${invalidStages.join(", ")}`,
          },
          { status: 400 }
        )
      }
    }

    // Build raw SQL update — bypasses the typed Prisma client (which may
    // not yet know about these columns).
    const setClauses: string[] = []
    const values: any[] = []
    if (workStagesEnabled !== undefined) {
      setClauses.push("`workStagesEnabled` = ?")
      values.push(Boolean(workStagesEnabled) ? 1 : 0)
    }
    if (workStagePermissionEnabled !== undefined) {
      setClauses.push("`workStagePermissionEnabled` = ?")
      values.push(Boolean(workStagePermissionEnabled) ? 1 : 0)
    }
    if (Array.isArray(allowedWorkStages)) {
      setClauses.push("`allowedWorkStages` = ?")
      values.push(JSON.stringify(allowedWorkStages))
    }

    if (setClauses.length > 0) {
      values.push(user.companyId)
      await prisma.$executeRawUnsafe(
        `UPDATE \`companies\` SET ${setClauses.join(", ")}, \`updatedAt\` = NOW(3) WHERE \`id\` = ?`,
        ...values
      )
    }

    return NextResponse.json({
      success: true,
      message: "Work stage settings saved successfully",
    })
  } catch (error: any) {
    console.error("POST work-stages settings error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Internal server error"
            : error?.message || "Internal server error",
      },
      { status: 500 }
    )
  }
}

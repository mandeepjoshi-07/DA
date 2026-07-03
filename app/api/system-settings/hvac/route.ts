import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// HVAC factor saver — uses raw SQL exclusively. Never goes through the
// Prisma typed `company.update`, so a stale generated client (where these
// columns aren't yet in the type) can't break us.
const bodySchema = z.object({
  hvacGlassFactor: z.number().min(0).max(1).optional(),
  hvacWallFactor: z.number().min(0).optional(),
  hvacRoofFactor: z.number().min(0).optional(),
  hvacPartitionFactor: z.number().min(0).optional(),
  hvacGlassPartitionFactor: z.number().min(0).optional(),
  hvacAdpSelected: z.number().optional(),
  hvacAdpIndicated: z.number().optional(),
})

const COLUMNS = [
  "hvacGlassFactor",
  "hvacWallFactor",
  "hvacRoofFactor",
  "hvacPartitionFactor",
  "hvacGlassPartitionFactor",
  "hvacAdpSelected",
  "hvacAdpIndicated",
] as const

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const data = bodySchema.parse(body)

    const setClauses: string[] = []
    const params: any[] = []
    for (const col of COLUMNS) {
      const v = (data as any)[col]
      if (typeof v === "number" && Number.isFinite(v)) {
        setClauses.push(`\`${col}\` = ?`)
        params.push(v)
      }
    }
    if (setClauses.length === 0) {
      return NextResponse.json({ success: true, data: {} })
    }
    params.push(user.companyId)

    const sql = `UPDATE \`companies\` SET ${setClauses.join(", ")}, \`updatedAt\` = NOW(3) WHERE \`id\` = ?`
    await prisma.$executeRawUnsafe(sql, ...params)

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT ${COLUMNS.map((c) => `\`${c}\``).join(", ")}
         FROM \`companies\` WHERE \`id\` = ? LIMIT 1`,
      user.companyId
    )
    const row = rows[0] || {}
    const out: Record<string, number | null> = {}
    for (const col of COLUMNS) {
      const v = row[col]
      out[col] = v == null ? null : Number(v)
    }

    return NextResponse.json({ success: true, data: out })
  } catch (error: any) {
    console.error("system-settings/hvac error:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.message },
        { status: 400 }
      )
    }
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to save HVAC factors"
            : error?.message || "Failed to save HVAC factors",
      },
      { status: 500 }
    )
  }
}

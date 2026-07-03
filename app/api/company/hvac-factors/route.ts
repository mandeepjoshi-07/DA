import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Dedicated endpoint that updates ONLY the HVAC calculator factor columns
// on companies, so System Settings can save without going through the
// big /api/company/update validation (which requires name, email, website).
const bodySchema = z.object({
  hvacGlassFactor: z.number().min(0).max(1).optional(),
  hvacWallFactor: z.number().min(0).optional(),
  hvacRoofFactor: z.number().min(0).optional(),
  hvacPartitionFactor: z.number().min(0).optional(),
  hvacGlassPartitionFactor: z.number().min(0).optional(),
  hvacAdpSelected: z.number().optional(),
  hvacAdpIndicated: z.number().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const data = bodySchema.parse(body)

    // Only include the keys the user actually sent so we don't overwrite
    // existing values with undefined.
    const fields: Array<keyof typeof data> = [
      "hvacGlassFactor",
      "hvacWallFactor",
      "hvacRoofFactor",
      "hvacPartitionFactor",
      "hvacGlassPartitionFactor",
      "hvacAdpSelected",
      "hvacAdpIndicated",
    ]
    const setKeys: string[] = []
    const setValues: number[] = []
    for (const k of fields) {
      const v = data[k]
      if (v !== undefined) {
        setKeys.push(`\`${k}\` = ?`)
        setValues.push(v as number)
      }
    }

    if (setKeys.length === 0) {
      return NextResponse.json({ success: true, data: {} })
    }

    // Use raw SQL — the generated Prisma client may not yet include these
    // columns even though the schema does (npm run db:generate fixes it).
    // Raw SQL works against the actual MySQL columns regardless.
    const sql = `UPDATE \`companies\` SET ${setKeys.join(", ")}, \`updatedAt\` = NOW(3) WHERE \`id\` = ?`
    await prisma.$executeRawUnsafe(sql, ...setValues, user.companyId)

    // Read back the saved row.
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT hvacGlassFactor, hvacWallFactor, hvacRoofFactor, hvacPartitionFactor,
              hvacGlassPartitionFactor, hvacAdpSelected, hvacAdpIndicated
       FROM \`companies\`
       WHERE \`id\` = ? LIMIT 1`,
      user.companyId
    )
    const saved = rows[0] || {}
    // MySQL returns DECIMAL columns as strings — coerce to numbers.
    const numeric: Record<string, number | null> = {}
    for (const k of fields) {
      const v = saved[k]
      numeric[k] = v == null ? null : Number(v)
    }

    return NextResponse.json({ success: true, data: numeric })
  } catch (error: any) {
    console.error("Update HVAC factors error:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Validation error", details: error.message },
        { status: 400 }
      )
    }
    const message = error?.message || "Failed to save HVAC factors"
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to save HVAC factors"
            : message,
      },
      { status: 500 }
    )
  }
}

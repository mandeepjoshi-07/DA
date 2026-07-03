import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

// Per-user theme preference, persisted in system_settings under
// `user:<userId>:theme`. Uses raw SQL so a stale Prisma client (where
// SystemSetting may not be recognized) can never block saves.

const ALLOWED = new Set(["light", "dark"])
const cacheKey = (userId: string) => `user:${userId}:theme`

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    const key = cacheKey(user.id)
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT \`value\` FROM \`system_settings\` WHERE \`key\` = ? LIMIT 1`,
      key
    )
    const value: string | undefined = rows[0]?.value
    const theme = value && ALLOWED.has(value) ? value : null
    if (process.env.NODE_ENV !== "production") {
      console.log(`[theme GET] user=${user.id} key=${key} → ${theme ?? "(none)"}`)
    }
    return NextResponse.json({ success: true, data: { theme } })
  } catch (error: any) {
    console.error("GET /api/user/theme error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to load theme"
            : error?.message || "Failed to load theme",
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    const body = await request.json()
    const theme = String(body?.theme || "").trim().toLowerCase()
    if (!ALLOWED.has(theme)) {
      return NextResponse.json(
        { success: false, error: "Theme must be 'light' or 'dark'" },
        { status: 400 }
      )
    }
    const key = cacheKey(user.id)

    // Generate a stable id deterministically derived from the key so we
    // don't need cuid().
    const newId = `theme-${user.id}`.slice(0, 191)
    const description = "Per-user theme preference"
    const category = "user_preferences"
    const now = new Date()

    // Upsert via raw SQL — INSERT ... ON DUPLICATE KEY UPDATE on the unique
    // `key` column keeps a single row per user.
    const affected = await prisma.$executeRawUnsafe(
      `INSERT INTO \`system_settings\` (\`id\`, \`key\`, \`value\`, \`description\`, \`category\`, \`isEditable\`, \`createdAt\`, \`updatedAt\`)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)
       ON DUPLICATE KEY UPDATE \`value\` = VALUES(\`value\`), \`updatedAt\` = VALUES(\`updatedAt\`)`,
      newId,
      key,
      theme,
      description,
      category,
      now,
      now
    )

    // Verify by reading back — if the row didn't actually persist, fail loudly.
    const verifyRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT \`value\` FROM \`system_settings\` WHERE \`key\` = ? LIMIT 1`,
      key
    )
    const persistedValue = verifyRows[0]?.value
    if (persistedValue !== theme) {
      console.error(
        `[theme POST] verification failed for user=${user.id}: wrote "${theme}" but read back "${persistedValue ?? "(missing)"}"  affected=${affected}`
      )
      return NextResponse.json(
        {
          success: false,
          error: `Save did not persist. Wrote "${theme}", read back "${persistedValue ?? "(missing)"}".`,
        },
        { status: 500 }
      )
    }

    if (process.env.NODE_ENV !== "production") {
      console.log(`[theme POST] saved + verified user=${user.id} → ${theme}`)
    }
    return NextResponse.json({ success: true, data: { theme } })
  } catch (error: any) {
    console.error("POST /api/user/theme error:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to save theme"
            : error?.message || "Failed to save theme",
      },
      { status: 500 }
    )
  }
}

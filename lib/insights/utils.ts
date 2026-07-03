import type { PrismaClient } from "@prisma/client"

// Helper: maximum updatedAt for a table — used to build a cheap data signature.
export async function maxUpdatedAt(
  prisma: PrismaClient,
  table: string,
  companyId: string
): Promise<string> {
  try {
    const rows = await prisma.$queryRawUnsafe<{ m: Date | null }[]>(
      `SELECT MAX(updatedAt) AS m FROM \`${table}\` WHERE companyId = ?`,
      companyId
    )
    const m = rows[0]?.m
    return m ? new Date(m).toISOString() : "0"
  } catch {
    return "0"
  }
}

export async function rowCount(
  prisma: PrismaClient,
  table: string,
  companyId: string
): Promise<number> {
  try {
    const rows = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
      `SELECT COUNT(*) AS c FROM \`${table}\` WHERE companyId = ?`,
      companyId
    )
    return Number(rows[0]?.c || 0)
  } catch {
    return 0
  }
}

export function pickRandom<T>(arr: T[], n: number): T[] {
  const copy = [...arr]
  const out: T[] = []
  while (out.length < n && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length)
    out.push(copy.splice(idx, 1)[0])
  }
  return out
}

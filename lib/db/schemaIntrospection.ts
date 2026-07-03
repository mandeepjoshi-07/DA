import type { PrismaClient } from "@prisma/client"

interface TableColumnInfo {
  table: string
  column: string
  dataType: string
}

export async function buildSchemaSummary(prisma: PrismaClient): Promise<string> {
  // Fetch basic table/column info from INFORMATION_SCHEMA for current DB
  const rows = await prisma.$queryRawUnsafe<any[]>(
    `SELECT TABLE_NAME as tableName, COLUMN_NAME as columnName, DATA_TYPE as dataType
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME, ORDINAL_POSITION`
  )

  const byTable: Record<string, Array<{ column: string; dataType: string }>> = {}
  for (const r of rows) {
    const t = r.tableName as string
    const c = r.columnName as string
    const d = r.dataType as string
    if (!byTable[t]) byTable[t] = []
    byTable[t].push({ column: c, dataType: d })
  }

  // Produce compact, prompt-friendly schema summary
  const parts: string[] = []
  for (const table of Object.keys(byTable)) {
    const cols = byTable[table]
      .map((c) => `${c.column}:${c.dataType}`)
      .join(", ")
    parts.push(`${table}(${cols})`)
  }
  return parts.join("\n")
}



import type { PrismaClient } from "@prisma/client"

export interface InsightCtx {
  companyId: string
  prisma: PrismaClient
}

export interface InsightGenerator {
  /** Build a list of short, friendly insight messages. */
  compute(ctx: InsightCtx): Promise<string[]>
  /** Fingerprint of the data the insights are derived from. When it changes,
   * the cached insights are regenerated. */
  signature(ctx: InsightCtx): Promise<string>
}

export interface CachedInsights {
  generatedAt: string
  signature: string
  messages: string[]
}

import { prisma } from "@/lib/db"
import { v4 as uuidv4 } from "uuid"

export type AmcHistoryEvent =
  | "created"
  | "updated"
  | "deleted"
  | "status_changed"
  | "assigned"
  | "quarter_done"
  | "renewed"

export interface LogAmcHistoryParams {
  amcId: string
  companyId: string
  event: AmcHistoryEvent
  quarter?: string          // "q1" | "q2" | "q3" | "q4"
  fromStatus?: string
  toStatus?: string
  performedById?: string
  performedByName?: string
  metadata?: Record<string, unknown>
  note?: string
}

export async function logAmcHistory(params: LogAmcHistoryParams) {
  try {
    return await prisma.amcHistory.create({
      data: {
        id:              uuidv4(),
        amcId:           params.amcId,
        companyId:       params.companyId,
        event:           params.event,
        quarter:         params.quarter         ?? null,
        fromStatus:      params.fromStatus      ?? null,
        toStatus:        params.toStatus        ?? null,
        performedById:   params.performedById   ?? null,
        performedByName: params.performedByName ?? null,
        metadata:        params.metadata        ?? null,
        note:            params.note            ?? null,
      },
    })
  } catch (err) {
    // Never fail the parent request
    console.error("[AmcHistory] Failed to log event:", err)
    return null
  }
}

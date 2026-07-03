import { prisma } from "@/lib/db"
import { v4 as uuidv4 } from "uuid"

export type MaintenanceHistoryEvent =
  | "created"
  | "status_changed"
  | "assigned"
  | "renewed"
  | "expired"
  | "cancelled"
  | "completed"
  | "scheduled"
  | "notes_updated"

export interface LogHistoryParams {
  maintenanceRecordId?: string
  machineContractId?: string
  companyId: string
  event: MaintenanceHistoryEvent
  fromStatus?: string
  toStatus?: string
  performedById?: string
  performedByName?: string
  metadata?: Record<string, unknown>
  note?: string
}

export async function logMaintenanceHistory(params: LogHistoryParams) {
  try {
    return await prisma.maintenanceHistory.create({
      data: {
        id: uuidv4(),
        maintenanceRecordId: params.maintenanceRecordId ?? null,
        machineContractId: params.machineContractId ?? null,
        companyId: params.companyId,
        event: params.event,
        fromStatus: params.fromStatus ?? null,
        toStatus: params.toStatus ?? null,
        performedById: params.performedById ?? null,
        performedByName: params.performedByName ?? null,
        metadata: params.metadata ?? null,
        note: params.note ?? null,
      },
    })
  } catch (err) {
    // Never fail the parent request because of history logging
    console.error("[MaintenanceHistory] Failed to log event:", err)
    return null
  }
}

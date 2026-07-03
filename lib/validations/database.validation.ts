import { z } from "zod"

export const backupTypeSchema = z.object({
  type: z.enum(["full", "incremental"]),
})

export const backupScheduleSchema = z.object({
  dailyBackupTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format"),
  retentionPeriod: z.number().min(1).max(365),
  enabled: z.boolean(),
})

export const maintenanceOperationSchema = z.object({
  operation: z.enum(["optimize", "clean-temp", "rebuild-indexes"]),
  options: z.record(z.any()).optional(),
})

export const exportOptionsSchema = z.object({
  tables: z.array(z.string()).optional(),
  format: z.enum(["sql", "csv"]).default("sql"),
  includeData: z.boolean().default(true),
  includeSchema: z.boolean().default(true),
})

export const databaseConfigSchema = z.object({
  maxConnections: z.number().min(1).max(1000).optional(),
  queryTimeout: z.number().min(1000).max(300000).optional(),
  maintenanceWindow: z.string().optional(),
  autoVacuum: z.boolean().optional(),
  logSlowQueries: z.boolean().optional(),
  slowQueryThreshold: z.number().min(100).max(10000).optional(),
})

export const connectionFilterSchema = z.object({
  database: z.string().optional(),
  user: z.string().optional(),
  state: z.enum(["active", "idle", "waiting"]).optional(),
})

export type BackupType = z.infer<typeof backupTypeSchema>
export type BackupSchedule = z.infer<typeof backupScheduleSchema>
export type MaintenanceOperation = z.infer<typeof maintenanceOperationSchema>
export type ExportOptions = z.infer<typeof exportOptionsSchema>
export type DatabaseConfig = z.infer<typeof databaseConfigSchema>
export type ConnectionFilter = z.infer<typeof connectionFilterSchema>

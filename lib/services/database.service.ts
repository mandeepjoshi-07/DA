import { BaseService, type ApiResponse } from "./base.service"
import api from "@/lib/axios"

export interface DatabaseStats {
  totalSize: string
  totalTables: number
  totalRecords: number
  activeConnections: number
  avgQueryTime: string
  uptime: string
  lastBackup: string
  storageUsed: number
  memoryUsage: number
  cpuUsage: number
  dbVersion?: string
}

export interface TableStats {
  name: string
  records: number
  size: string
  lastUpdated: string
}

export interface BackupRecord {
  id: number
  date: string
  size: string
  type: "Automated" | "Manual"
  status: "Completed" | "Failed" | "Running"
  duration: string
}

export interface SlowQuery {
  query: string
  duration: string
  executions: number
  table: string
}

export interface MaintenanceLog {
  id: number
  operation: string
  date: string
  status: "Success" | "Failed"
  duration?: string
}

export interface BackupSchedule {
  dailyBackupTime: string
  retentionPeriod: number
  enabled: boolean
}

export class DatabaseService extends BaseService {
  constructor() {
    super("/api/super-admin/database")
  }

  // Get database overview stats
  async getDatabaseStats(): Promise<ApiResponse<DatabaseStats>> {
    return this.handleRequest<DatabaseStats>(api.get(`${this.baseUrl}`))
  }

  // Get table statistics
  async getTableStats(): Promise<ApiResponse<TableStats[]>> {
    return this.handleRequest<TableStats[]>(api.get(`${this.baseUrl}/tables`))
  }

  // Backup operations
  async createBackup(type: "full" | "incremental"): Promise<ApiResponse<{ message: string; backupId: string }>> {
    return this.handleRequest<{ message: string; backupId: string }>(api.post(`${this.baseUrl}/backup`, { type }))
  }

  async getBackupHistory(): Promise<ApiResponse<BackupRecord[]>> {
    return this.handleRequest<BackupRecord[]>(api.get(`${this.baseUrl}/backup`))
  }

  async downloadBackup(backupId: string): Promise<ApiResponse<{ downloadUrl: string }>> {
    return this.handleRequest<{ downloadUrl: string }>(api.get(`${this.baseUrl}/backup/${backupId}/download`))
  }

  async deleteBackup(backupId: string): Promise<ApiResponse<{ message: string }>> {
    return this.handleRequest<{ message: string }>(api.post(`${this.baseUrl}/backup/${backupId}/delete`))
  }

  // Backup schedule
  async getBackupSchedule(): Promise<ApiResponse<BackupSchedule>> {
    return this.handleRequest<BackupSchedule>(api.get(`${this.baseUrl}/backup/schedule`))
  }

  async updateBackupSchedule(schedule: Partial<BackupSchedule>): Promise<ApiResponse<BackupSchedule>> {
    return this.handleRequest<BackupSchedule>(api.post(`${this.baseUrl}/backup/schedule/update`, schedule))
  }

  // Performance monitoring
  async getSlowQueries(): Promise<ApiResponse<SlowQuery[]>> {
    return this.handleRequest<SlowQuery[]>(api.get(`${this.baseUrl}/performance?type=slow-queries`))
  }

  async getQueryPerformance(timeRange?: string): Promise<ApiResponse<any>> {
    const params = timeRange ? `?timeRange=${timeRange}` : ""
    return this.handleRequest<any>(api.get(`${this.baseUrl}/performance/queries${params}`))
  }

  // Maintenance operations
  async optimizeDatabase(): Promise<ApiResponse<{ message: string; duration: string }>> {
    return this.handleRequest<{ message: string; duration: string }>(
      api.post(`${this.baseUrl}/maintenance`, { operation: "optimize" }),
    )
  }

  async cleanTemporaryData(): Promise<ApiResponse<{ message: string; cleanedSize: string }>> {
    return this.handleRequest<{ message: string; cleanedSize: string }>(
      api.post(`${this.baseUrl}/maintenance`, { operation: "clean-temp" }),
    )
  }

  async rebuildIndexes(): Promise<ApiResponse<{ message: string; duration: string }>> {
    return this.handleRequest<{ message: string; duration: string }>(
      api.post(`${this.baseUrl}/maintenance`, { operation: "rebuild-indexes" }),
    )
  }

  async getMaintenanceLogs(): Promise<ApiResponse<MaintenanceLog[]>> {
    return this.handleRequest<MaintenanceLog[]>(api.get(`${this.baseUrl}/maintenance`))
  }

  // Database health check
  async performHealthCheck(): Promise<ApiResponse<{ status: string; issues: string[] }>> {
    return this.handleRequest<{ status: string; issues: string[] }>(api.get(`${this.baseUrl}/health`))
  }

  // Connection management
  async getActiveConnections(): Promise<ApiResponse<any[]>> {
    return this.handleRequest<any[]>(api.get(`${this.baseUrl}/connections`))
  }

  async killConnection(connectionId: string): Promise<ApiResponse<{ message: string }>> {
    return this.handleRequest<{ message: string }>(api.post(`${this.baseUrl}/connections/${connectionId}/delete`))
  }

  // Database configuration
  async getDatabaseConfig(): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.get(`${this.baseUrl}/config`))
  }

  async updateDatabaseConfig(config: any): Promise<ApiResponse<any>> {
    return this.handleRequest<any>(api.post(`${this.baseUrl}/config/update`, config))
  }

  // Export/Import operations
  async exportDatabase(options: { tables?: string[]; format?: "sql" | "csv" }): Promise<
    ApiResponse<{ exportId: string }>
  > {
    return this.handleRequest<{ exportId: string }>(api.post(`${this.baseUrl}/export`, options))
  }

  async getExportStatus(exportId: string): Promise<ApiResponse<{ status: string; downloadUrl?: string }>> {
    return this.handleRequest<{ status: string; downloadUrl?: string }>(api.get(`${this.baseUrl}/export/${exportId}`))
  }
}

export const databaseService = new DatabaseService()

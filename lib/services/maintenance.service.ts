import api from "../axios"


export interface MaintenanceRecord {
  id: string
  title: string
  description?: string
  equipmentName: string
  equipmentLocation?: string
  type: "preventive" | "corrective" | "emergency" | "inspection"
  status: "pending" | "scheduled" | "in_progress" | "completed" | "cancelled" | "overdue"
  derivedStatus?: "pending" | "scheduled" | "in_progress" | "completed" | "cancelled" | "overdue"
  isOverdue?: boolean
  daysOverdue?: number
  priority: "low" | "medium" | "high" | "critical"
  scheduledDate: string | null
  startDate?: string
  completedDate?: string
  estimatedDuration?: number
  actualDuration?: number
  notes?: string
  completionNotes?: string
  cost?: number
  createdAt: string
  updatedAt: string
  companyId: string
  projectId?: string
  assignedTo?: string
  createdBy: string
  project?: {
    id: string
    name: string
    clientName: string
    locationAddress?: string | null
    locationCity?: string | null
    locationState?: string | null
    locationZip?: string | null
    latitude?: number | string | null
    longitude?: number | string | null
    locationRadius?: number | null
  }
  serviceLocation?: {
    source: string
    address: string
    latitude: number | null
    longitude: number | null
    radius: number
  } | null
  assignedUser?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  creator?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface CreateMaintenanceData {
  title: string
  description?: string
  equipmentName: string
  equipmentLocation?: string
  scheduledDate?: string | null
  priority?: "low" | "medium" | "high" | "critical"
  type?: "preventive" | "corrective" | "emergency" | "inspection"
  projectId?: string
  assignedTo?: string
  estimatedDuration?: number
  notes?: string
  cost?: number
}

export interface UpdateMaintenanceData extends Partial<CreateMaintenanceData> {
  startDate?: string
  completedDate?: string
  status?: "scheduled" | "in_progress" | "completed" | "cancelled" | "overdue"
  actualDuration?: number
  completionNotes?: string
}

export interface MaintenanceListParams {
  page?: number
  limit?: number
  status?: string
  priority?: string
  search?: string
  type?: string
  assignedTo?: string
  projectId?: string
}

export interface MaintenanceStats {
  overview: {
    scheduledThisMonth: number
    completedThisMonth: number
    overdue: number
    totalEquipment: number
    highPriorityCount: number
  }
  recentMaintenance: MaintenanceRecord[]
  upcomingMaintenance: MaintenanceRecord[]
  equipmentStatus: {
    operational: number
    needsAttention: number
    critical: number
  }
  analytics: {
    maintenanceByType: Array<{ type: string; _count: { type: number } }>
    maintenanceByPriority: Array<{ priority: string; _count: { priority: number } }>
    equipmentStatus: Array<{ status: string; _count: { status: number } }>
    costAnalytics: {
      totalCost: number
      averageCost: number
      recordsWithCost: number
    }
  }
}

export interface PaginatedMaintenanceResponse {
  maintenanceRecords: MaintenanceRecord[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

class MaintenanceService {
  private baseURL = "/api/maintenance"

  async getMaintenanceRecords(params: MaintenanceListParams = {}): Promise<PaginatedMaintenanceResponse> {
    const searchParams = new URLSearchParams()
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, value.toString())
      }
    })

    const response = await api.get(`${this.baseURL}?${searchParams.toString()}`)
    return response.data.data
  }

  async getMaintenanceRecord(id: string): Promise<MaintenanceRecord> {
    const response = await api.get(`${this.baseURL}/${id}`)
    return response.data.data
  }

  async createMaintenanceRecord(data: CreateMaintenanceData): Promise<MaintenanceRecord> {
    const response = await api.post(this.baseURL, data)
    return response.data.data
  }

  async updateMaintenanceRecord(id: string, data: UpdateMaintenanceData): Promise<MaintenanceRecord> {
    const response = await api.post(`${this.baseURL}/${id}/update`, data)
    return response.data.data
  }

  async deleteMaintenanceRecord(id: string): Promise<void> {
    await api.post(`${this.baseURL}/${id}/delete`)
  }

  async getMaintenanceStats(): Promise<MaintenanceStats> {
    const response = await api.get(`${this.baseURL}/stats`)
    return response.data.data
  }

  async getMaintenanceWidgetStats(): Promise<{
    scheduledThisMonth: number
    completedThisMonth: number
    overdue: number
    totalEquipment: number
    highPriorityCount: number
  }> {
    const response = await api.get(`${this.baseURL}/widget-stats`)
    return response.data.data
  }

  async markMaintenanceComplete(id: string, completionData: {
    completionNotes?: string
    actualDuration?: number
    cost?: number
    partsUsed?: { name: string; qty: number; unitPrice: number }[]
  }): Promise<MaintenanceRecord> {
    return this.updateMaintenanceRecord(id, {
      ...completionData,
      status: "completed",
      completedDate: new Date().toISOString(),
    })
  }

  async startMaintenance(id: string): Promise<MaintenanceRecord> {
    return this.updateMaintenanceRecord(id, {
      status: "in_progress",
      startDate: new Date().toISOString(),
    })
  }

  async cancelMaintenance(id: string, reason?: string): Promise<MaintenanceRecord> {
    return this.updateMaintenanceRecord(id, {
      status: "cancelled",
      completionNotes: reason,
    })
  }

  // Helper methods for filtering
  getStatusColor(status: string): string {
    switch (status) {
      case "completed":
        return "success"
      case "in_progress":
        return "warning"
      case "scheduled":
        return "info"
      case "overdue":
        return "destructive"
      case "cancelled":
        return "secondary"
      default:
        return "outline"
    }
  }

  getPriorityColor(priority: string): string {
    switch (priority) {
      case "critical":
        return "destructive"
      case "high":
        return "destructive"
      case "medium":
        return "warning"
      case "low":
        return "secondary"
      default:
        return "outline"
    }
  }

  getTypeLabel(type: string): string {
    switch (type) {
      case "preventive":
        return "Preventive Maintenance"
      case "corrective":
        return "Corrective Maintenance"
      case "emergency":
        return "Emergency Repair"
      case "inspection":
        return "Inspection"
      default:
        return type
    }
  }

  isOverdue(scheduledDate: string | null, status: string): boolean {
    if (status === "completed" || status === "cancelled" || status === "pending") {
      return false
    }
    if (!scheduledDate) return false
    return new Date(scheduledDate) < new Date()
  }

  formatDuration(hours?: number): string {
    if (!hours) return "Not specified"
    if (hours < 1) return `${Math.round(hours * 60)} minutes`
    if (hours === 1) return "1 hour"
    return `${hours} hours`
  }

  calculateEfficiency(estimated?: number, actual?: number): number | null {
    if (!estimated || !actual) return null
    return Math.round(((estimated / actual) * 100))
  }
}

export const maintenanceService = new MaintenanceService()

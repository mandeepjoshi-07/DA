import { useState, useEffect } from "react"
import { toast } from "sonner"
import { 
  maintenanceService,
  type MaintenanceRecord,
  type CreateMaintenanceData,
  type UpdateMaintenanceData,
  type MaintenanceListParams,
  type MaintenanceStats,
  type PaginatedMaintenanceResponse
} from "@/lib/services/maintenance.service"

export function useMaintenance(params: MaintenanceListParams = {}) {
  const [data, setData] = useState<PaginatedMaintenanceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchMaintenance = async () => {
    try {
      setLoading(true)
      setError(null)
      const result:any = await maintenanceService.getMaintenanceRecords(params)
    
      // result should already be PaginatedMaintenanceResponse with maintenanceRecords and pagination
      setData(result)
    } catch (err: any) {
      setError(err.message || "Failed to fetch maintenance records")
      toast.error("Failed to fetch maintenance records")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMaintenance()
  }, [JSON.stringify(params)])

  const refresh = () => {
    fetchMaintenance()
  }

  return {
    data,
    loading,
    error,
    refresh,
    maintenanceRecords: data?.maintenanceRecords || [],
    pagination: data?.pagination,
  }
}

export function useMaintenanceStats() {
  const [stats, setStats] = useState<MaintenanceStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await maintenanceService.getMaintenanceStats()
      setStats(result)
    } catch (err: any) {
      setError(err.message || "Failed to fetch maintenance statistics")
      toast.error("Failed to fetch maintenance statistics")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  const refresh = () => {
    fetchStats()
  }

  return {
    stats,
    loading,
    error,
    refresh,
  }
}

export function useMaintenanceWidgetStats() {
  const [widgetStats, setWidgetStats] = useState<{
    scheduledThisMonth: number
    completedThisMonth: number
    overdue: number
    totalEquipment: number
    highPriorityCount: number
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchWidgetStats = async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await maintenanceService.getMaintenanceWidgetStats()
      setWidgetStats(result)
    } catch (err: any) {
      setError(err.message || "Failed to fetch maintenance widget statistics")
      // Don't show toast for widget stats errors
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWidgetStats()
  }, [])

  const refresh = () => {
    fetchWidgetStats()
  }

  return {
    widgetStats,
    loading,
    error,
    refresh,
  }
}

export function useMaintenanceRecord(id: string | null) {
  const [record, setRecord] = useState<MaintenanceRecord | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchRecord = async (recordId: string) => {
    try {
      setLoading(true)
      setError(null)
      const result = await maintenanceService.getMaintenanceRecord(recordId)
      setRecord(result)
    } catch (err: any) {
      setError(err.message || "Failed to fetch maintenance record")
      toast.error("Failed to fetch maintenance record")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (id) {
      fetchRecord(id)
    }
  }, [id])

  const refresh = () => {
    if (id) {
      fetchRecord(id)
    }
  }

  return {
    record,
    loading,
    error,
    refresh,
  }
}

export function useMaintenanceActions() {
  const [startingLoading, setStartingLoading] = useState(false)
  const [completingLoading, setCompletingLoading] = useState(false)
  const [cancellingLoading, setCancellingLoading] = useState(false)
  const [creatingLoading, setCreatingLoading] = useState(false)
  const [updatingLoading, setUpdatingLoading] = useState(false)
  const [deletingLoading, setDeletingLoading] = useState(false)

  // Calculate if any action is loading
  const loading = startingLoading || completingLoading || cancellingLoading || creatingLoading || updatingLoading || deletingLoading

  const createMaintenance = async (data: CreateMaintenanceData): Promise<MaintenanceRecord | null> => {
    try {
      setCreatingLoading(true)
      const result = await maintenanceService.createMaintenanceRecord(data)
      toast.success("Maintenance record created successfully")
      return result
    } catch (err: any) {
      toast.error(err.message || "Failed to create maintenance record")
      return null
    } finally {
      setCreatingLoading(false)
    }
  }

  const updateMaintenance = async (id: string, data: UpdateMaintenanceData): Promise<MaintenanceRecord | null> => {
    try {
      setUpdatingLoading(true)
      const result = await maintenanceService.updateMaintenanceRecord(id, data)
      toast.success("Maintenance record updated successfully")
      return result
    } catch (err: any) {
      toast.error(err.message || "Failed to update maintenance record")
      return null
    } finally {
      setUpdatingLoading(false)
    }
  }

  const deleteMaintenance = async (id: string): Promise<boolean> => {
    try {
      setDeletingLoading(true)
      await maintenanceService.deleteMaintenanceRecord(id)
      toast.success("Maintenance record deleted successfully")
      return true
    } catch (err: any) {
      toast.error(err.message || "Failed to delete maintenance record")
      return false
    } finally {
      setDeletingLoading(false)
    }
  }

  const startMaintenance = async (id: string): Promise<MaintenanceRecord | null> => {
    try {
      setStartingLoading(true)
      const result = await maintenanceService.startMaintenance(id)
      toast.success("Maintenance started successfully")
      return result
    } catch (err: any) {
      toast.error(err.message || "Failed to start maintenance")
      return null
    } finally {
      setStartingLoading(false)
    }
  }

  const completeMaintenance = async (id: string, completionData: {
    completionNotes?: string
    actualDuration?: number
    cost?: number
    partsUsed?: { name: string; qty: number; unitPrice: number }[]
  }): Promise<MaintenanceRecord | null> => {
    try {
      setCompletingLoading(true)
      const result = await maintenanceService.markMaintenanceComplete(id, completionData)
      toast.success("Maintenance completed successfully")
      return result
    } catch (err: any) {
      toast.error(err.message || "Failed to complete maintenance")
      return null
    } finally {
      setCompletingLoading(false)
    }
  }

  const cancelMaintenance = async (id: string, reason?: string): Promise<MaintenanceRecord | null> => {
    try {
      setCancellingLoading(true)
      const result = await maintenanceService.cancelMaintenance(id, reason)
      toast.success("Maintenance cancelled successfully")
      return result
    } catch (err: any) {
      toast.error(err.message || "Failed to cancel maintenance")
      return null
    } finally {
      setCancellingLoading(false)
    }
  }

  return {
    loading,
    startingLoading,
    completingLoading,
    cancellingLoading,
    creatingLoading,
    updatingLoading,
    deletingLoading,
    createMaintenance,
    updateMaintenance,
    deleteMaintenance,
    startMaintenance,
    completeMaintenance,
    cancelMaintenance,
  }
}

import { useState, useEffect, useCallback } from 'react'
import { dashboardService, type DashboardData, type DashboardStats } from '@/lib/services/dashboard.service'
import { toast } from 'sonner'

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response:any = await dashboardService.getDashboardData()
      
      if (response.success && response.data) {
        setData(response.data.data)
      } else {
        const errorMsg = response.message || 'Failed to fetch dashboard data'
        console.error('useDashboard: API error:', errorMsg)
        setError(errorMsg)
        toast.error(errorMsg)
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred'
      console.error('useDashboard: Exception occurred:', err)
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }, [])

  const refreshData = useCallback(async () => {
    try {
      setRefreshing(true)
      setError(null)
      
      const response:any = await dashboardService.refreshDashboardData()
      
      if (response.success && response.data) {
        setData(response.data.data)
        toast.success("Dashboard data refreshed successfully")
      } else {
        const errorMsg = response.message || 'Failed to refresh dashboard data'
        console.error('useDashboard: Refresh API error:', errorMsg)
        setError(errorMsg)
        toast.error(errorMsg)
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred'
      console.error('useDashboard: Refresh exception occurred:', err)
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setRefreshing(false)
    }
  }, [])

  const getStats = useCallback(() => {
    if (loading || !data) return null
    return data.stats
  }, [data, loading])

  const getRecentProjects = useCallback(() => {
    if (loading || !data) return []
    return data.recentProjects
  }, [data, loading])

  const getLowStockItems = useCallback(() => {
    if (loading || !data) return []
    return data.lowStockItems
  }, [data, loading])

  const getUpcomingDeadlines = useCallback(() => {
    if (loading || !data) return []
    return data.upcomingDeadlines
  }, [data, loading])

  const getRecentActivities = useCallback(() => {
    if (loading || !data) return []
    return data.recentActivities
  }, [data, loading])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  return {
    data,
    loading,
    error,
    refreshing,
    refreshData,
    getStats,
    getRecentProjects,
    getLowStockItems,
    getUpcomingDeadlines,
    getRecentActivities,
    refetch: fetchDashboardData
  }
}

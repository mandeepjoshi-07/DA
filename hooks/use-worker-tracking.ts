import { useState, useEffect, useCallback } from 'react'
import api from '@/lib/axios'

interface Worker {
  id: string
  name: string
  email: string
  phone: string
  avatar: string | null
  status: 'on_site' | 'en_route' | 'offline' | 'on_break'
  currentProject: string | null
  location: string
  lastUpdate: string | null
  coordinates: { lat: number; lng: number } | null
  checkInTime: string | null
  lastLoginAt: string | null
}

interface Project {
  id: string
  name: string
  address: string
  coordinates: { lat: number; lng: number } | null
  activeWorkers: number
  workers: Array<{
    workerId: string
    status: string
    coordinates: { lat: number; lng: number }
    lastUpdate: string
  }>
  geofence: {
    radius: number
  }
}

interface LocationLog {
  id: string
  workerId: string
  workerName: string
  workerEmail: string
  workSessionId: string
  projectId: string
  projectName: string
  latitude: number
  longitude: number
  accuracy: number | null
  altitude: number | null
  speed: number | null
  heading: number | null
  timestamp: string
  createdAt: string
}

export interface ActivityLog {
  id: string
  action: string
  description: string
  timestamp: string
  userId: string
  userName: string
  userEmail: string
  projectId: string
  projectName: string
  metadata: {
    [key: string]: any
  }
}

interface ProjectWithWorkers {
  id: string
  name: string
  address: string
  coordinates: { lat: number; lng: number } | null
  activeWorkerCount: number
  activeWorkSessions: Array<{
    workerId: string
    workerName: string
    workerEmail: string
    status: string
    checkInTime: string
    checkOutTime: string | null
    workType: string
    lastLocation: {
      latitude: number
      longitude: number
      timestamp: string
    } | null
  }>
  geofence: {
    radius: number
  }
  status: string
}

interface TrackingStats {
  totalWorkers: number
  onSiteWorkers: number
  enRouteWorkers: number
  activeProjects: number
  violations: number
  avgResponseTime: number
}

export function useWorkerTracking() {
  const [workers, setWorkers] = useState<Worker[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsWithWorkers, setProjectsWithWorkers] = useState<ProjectWithWorkers[]>([])
  const [locationLogs, setLocationLogs] = useState<LocationLog[]>([])
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [stats, setStats] = useState<TrackingStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [showTrails, setShowTrails] = useState(false)

  const fetchWorkers = useCallback(async () => {
    try {
      const response = await api.get('/api/dashboard/tracking/workers')
      if (response.data.success) {
        setWorkers(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching Associate:', err)
      setError('Failed to fetch Associate data')
    }
  }, [])

  const fetchProjects = useCallback(async () => {
    try {
      const response = await api.get('/api/dashboard/tracking/projects')
      if (response.data.success) {
        setProjects(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching projects:', err)
      setError('Failed to fetch projects data')
    }
  }, [])

  const fetchProjectsWithWorkers = useCallback(async () => {
    try {
      const response = await api.get('/api/dashboard/tracking/projects-with-workers')
      if (response.data.success) {
        setProjectsWithWorkers(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching projects with Associates:', err)
      setError('Failed to fetch projects with Associates data')
    }
  }, [])

  const fetchLocationLogs = useCallback(async (projectId?: string, workerId?: string, from?: string, to?: string) => {
    try {
      const params = new URLSearchParams()
      if (projectId) params.append('projectId', projectId)
      if (workerId) params.append('workerId', workerId)
      if (from) params.append('from', from)
      if (to) params.append('to', to)
      
      const response = await api.get(`/api/dashboard/tracking/location-logs?${params.toString()}`)
      if (response.data.success) {
        setLocationLogs(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching location logs:', err)
      setError('Failed to fetch location logs')
    }
  }, [])

  const fetchActivityLogs = useCallback(async (projectId?: string, workerId?: string, from?: string, to?: string) => {
    try {
      const params = new URLSearchParams()
      if (projectId) params.append('projectId', projectId)
      if (workerId) params.append('workerId', workerId)
      if (from) params.append('from', from)
      if (to) params.append('to', to)
      
      const response = await api.get(`/api/dashboard/tracking/activity-logs?${params.toString()}`)
      if (response.data.success) {
        setActivityLogs(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching activity logs:', err)
      setError('Failed to fetch activity logs')
    }
  }, [])

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get('/api/dashboard/tracking/stats')
      if (response.data.success) {
        setStats(response.data.data)
      }
    } catch (err) {
      console.error('Error fetching stats:', err)
      setError('Failed to fetch tracking stats')
    }
  }, [])

  const fetchAllData = useCallback(async () => {
    setLoading(true)
    setError(null)
    
    try {
      await Promise.all([
        fetchWorkers(),
        fetchProjects(),
        fetchProjectsWithWorkers(),
        fetchStats()
      ])
      
      // Fetch location logs and activity logs if a project is selected
      if (selectedProjectId) {
        // Default to last 30 days
        const today = new Date()
        const thirtyDaysAgo = new Date(today)
        thirtyDaysAgo.setDate(today.getDate() - 30)
        
        await Promise.all([
          fetchLocationLogs(
            selectedProjectId,
            undefined,
            thirtyDaysAgo.toISOString(),
            today.toISOString()
          ),
          fetchActivityLogs(
            selectedProjectId,
            undefined,
            thirtyDaysAgo.toISOString(),
            today.toISOString()
          )
        ])
      }
    } catch (err) {
      console.error('Error fetching tracking data:', err)
      setError('Failed to fetch tracking data')
    } finally {
      setLoading(false)
    }
  }, [fetchWorkers, fetchProjects, fetchProjectsWithWorkers, fetchStats, selectedProjectId, fetchLocationLogs])

  const refreshData = useCallback(() => {
    fetchAllData()
  }, [fetchAllData])

  // Initial data fetch on mount
  useEffect(() => {
    fetchAllData()
  }, [fetchAllData])

  const getWorkerById = useCallback((workerId: string) => {
    return workers.find(worker => worker.id === workerId)
  }, [workers])

  const getWorkersByStatus = useCallback((status: string) => {
    return workers.filter(worker => worker.status === status)
  }, [workers])

  const getWorkersByProject = useCallback((projectId: string) => {
    return workers.filter(worker => 
      projects.find(p => p.id === projectId)?.workers.some(w => w.workerId === worker.id)
    )
  }, [workers, projects])

  // Determine if a worker has an active work session (optionally within a project)
  const isWorkerOnSite = useCallback((workerId: string, projectId?: string | null) => {
    if (!projectsWithWorkers || projectsWithWorkers.length === 0) return false

    if (projectId) {
      const project = projectsWithWorkers.find(p => p.id === projectId)
      if (!project) return false
      return project.activeWorkSessions.some(session => session.workerId === workerId && !session.checkOutTime)
    }

    // Any project
    return projectsWithWorkers.some(project =>
      project.activeWorkSessions.some(session => session.workerId === workerId && !session.checkOutTime)
    )
  }, [projectsWithWorkers])

  const getFilteredWorkers = useCallback(() => {
    const mapWithDerivedStatus = (list: Worker[], scopeProjectId?: string | null) => {
      return list.map(worker => {
        const onSite = isWorkerOnSite(worker.id, scopeProjectId)
        return onSite && worker.status !== 'on_site' 
          ? { ...worker, status: 'on_site' as const }
          : worker
      })
    }

    if (!selectedProjectId) {
      // No project selected: show all workers, elevate status to on_site if any active session exists
      return mapWithDerivedStatus(workers, null)
    }

    // Filter workers by selected project using projectsWithWorkers data
    const selectedProject = projectsWithWorkers.find(p => p.id === selectedProjectId)
    if (!selectedProject) {
      return []
    }

    const workerIds = selectedProject.activeWorkSessions.map(session => session.workerId)
    const inProject = workers.filter(worker => workerIds.includes(worker.id))
    return mapWithDerivedStatus(inProject, selectedProjectId)
  }, [workers, selectedProjectId, projectsWithWorkers, isWorkerOnSite])

  const getLocationLogsByWorker = useCallback((workerId: string) => {
    return locationLogs.filter(log => log.workerId === workerId)
  }, [locationLogs])

  const getLatestLocationByWorker = useCallback((workerId: string) => {
    const workerLogs = getLocationLogsByWorker(workerId)
    return workerLogs.length > 0 ? workerLogs[0] : null
  }, [getLocationLogsByWorker])

  return {
    workers,
    projects,
    projectsWithWorkers,
    locationLogs,
    activityLogs,
    stats,
    loading,
    error,
    selectedProjectId,
    setSelectedProjectId,
    showTrails,
    setShowTrails,
    refreshData,
    fetchLocationLogs,
    fetchActivityLogs,
    getWorkerById,
    getWorkersByStatus,
    getWorkersByProject,
    getFilteredWorkers,
    isWorkerOnSite,
    getLocationLogsByWorker,
    getLatestLocationByWorker
  }
}

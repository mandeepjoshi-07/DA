import { useState, useEffect } from "react"
import api from "@/lib/axios"

export interface RecentProject {
  id: string
  name: string
  url: string
  status: string
  clientName: string
  projectType: string | null
  priority: string
  createdAt: string
  updatedAt: string
}

export function useRecentProjects(limit: number = 5) {
  const [projects, setProjects] = useState<RecentProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchRecentProjects = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await api.get(`/api/projects/recent?limit=${limit}`)
      const data = response.data

      if (data.success) {
        setProjects(data.data)
      } else {
        setError(data.error || "Failed to fetch recent projects")
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || "Failed to fetch recent projects"
      setError(errorMessage)
      console.error("Error fetching recent projects:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRecentProjects()
  }, [limit])

  return {
    projects,
    loading,
    error,
    refetch: fetchRecentProjects,
  }
}

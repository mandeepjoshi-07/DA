"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Search, Wrench, Calendar, User, AlertTriangle, CheckCircle, Clock, Building2 } from "lucide-react"
import Link from "next/link"
import React, { useState, useEffect, useMemo, useImperativeHandle, forwardRef, useCallback } from "react"
import api from "@/lib/axios"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { ChevronDown, ChevronRight, Eye, Edit, Loader2, Trash2, UserPlus } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { formatStatusText } from "@/lib/utils"
import { showErrorToast, showSuccessToast } from "@/lib/utils/toast"

interface ItemMaintenance {
  id: string
  name: string
  startDate: string
  endDate: string | null
  noEndDate: boolean
  tasks: any
  status: string
  priority: string | null
  notes: string | null
}

interface MaintenanceRecord {
  id: string
  title: string
  description: string | null
  equipmentName: string
  equipmentLocation: string | null
  type: string
  status: string
  priority: string
  scheduledDate: string | null
  startDate: string | null
  completedDate: string | null
  estimatedDuration: number | null
  notes: string | null
  inventoryItemId: string | null
  tasks: any
  itemMaintenances?: ItemMaintenance[]
  project: {
    id: string
    name: string
    clientName: string | null
    status: string
  } | null
  assignedUser: {
    id: string
    firstName: string
    lastName: string
  } | null
  inventoryItem: {
    id: string
    name: string
    category: string | null
  } | null
}

interface ProjectGroup {
  project: {
    id: string
    name: string
    clientName: string | null
    status: string
  } | null
  maintenanceRecords: MaintenanceRecord[]
}

interface ProjectGroupedMaintenanceProps {
  filters?: {
    search?: string
    status?: string
    priority?: string
    type?: string
  }
  showOnlyProject?: boolean // If true, show only project-linked records
  showOnlyIndividual?: boolean // If true, show only individual records
  onViewMaintenance?: (id: string) => void
  onEditMaintenance?: (id: string, expandedState?: {
    expandedProjects: Set<string>
    expandedItems: Set<string>
    expandedMaintenanceRecords: Set<string>
    expandedItemMaintenances: Set<string>
  }) => void
  onAssignWorker?: (id: string) => void
  onViewItemMaintenance?: (maintenanceId: string, itemMaintenanceId: string) => void
}

export interface ProjectGroupedMaintenanceRef {
  refresh: () => void
  refreshItemMaintenances: (maintenanceId: string) => void
  getExpandedState: () => {
    expandedProjects: Set<string>
    expandedItems: Set<string>
    expandedMaintenanceRecords: Set<string>
    expandedItemMaintenances: Set<string>
  }
  restoreExpandedState: (state: {
    expandedProjects: Set<string>
    expandedItems: Set<string>
    expandedMaintenanceRecords: Set<string>
    expandedItemMaintenances: Set<string>
  }) => void
}

export const ProjectGroupedMaintenance = forwardRef<ProjectGroupedMaintenanceRef, ProjectGroupedMaintenanceProps>(({
  filters = {},
  showOnlyProject = false,
  showOnlyIndividual = false,
  onViewMaintenance,
  onEditMaintenance,
  onAssignWorker,
  onViewItemMaintenance,
}, ref) => {
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([])
  const [individualRecords, setIndividualRecords] = useState<MaintenanceRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set())
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())
  const [expandedMaintenanceRecords, setExpandedMaintenanceRecords] = useState<Set<string>>(new Set())
  const [expandedItemMaintenances, setExpandedItemMaintenances] = useState<Set<string>>(new Set())
  const [itemMaintenancesMap, setItemMaintenancesMap] = useState<Map<string, ItemMaintenance[]>>(new Map())
  const [loadingItemMaintenances, setLoadingItemMaintenances] = useState<Set<string>>(new Set())
  const [assigningTask, setAssigningTask] = useState<{ maintenanceId: string; itemMaintenanceId?: string; taskIndex: number } | null>(null)
  const [updatingTaskStatus, setUpdatingTaskStatus] = useState<{ maintenanceId: string; itemMaintenanceId?: string; taskIndex: number } | null>(null)
  const [workers, setWorkers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string; role: string }>>([])
  const [assignTaskDialogOpen, setAssignTaskDialogOpen] = useState(false)
  const [selectedTaskInfo, setSelectedTaskInfo] = useState<{ maintenanceId: string; itemMaintenanceId: string; taskIndex: number } | null>(null)
  const [editItemMaintenanceDialogOpen, setEditItemMaintenanceDialogOpen] = useState(false)
  const [selectedItemMaintenance, setSelectedItemMaintenance] = useState<{ maintenanceId: string; itemMaintenance: ItemMaintenance } | null>(null)
  const [deleteItemMaintenanceConfirm, setDeleteItemMaintenanceConfirm] = useState<{ maintenanceId: string; itemMaintenanceId: string } | null>(null)
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("")
  const { formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()

  const fetchItemMaintenances = useCallback(async (maintenanceId: string, forceRefresh: boolean = false) => {
    if (!forceRefresh && (itemMaintenancesMap.has(maintenanceId) || loadingItemMaintenances.has(maintenanceId))) {
      return // Already loaded or loading
    }

    try {
      setLoadingItemMaintenances(prev => new Set(prev).add(maintenanceId))
      const response = await api.get(`/api/maintenance/${maintenanceId}/item-maintenances`)
      if (response.data?.success) {
        const itemMaintenances = response.data.data || []
        setItemMaintenancesMap(prev => {
          const newMap = new Map(prev)
          newMap.set(maintenanceId, itemMaintenances)
          return newMap
        })
      }
    } catch (error) {
      console.error(`Error fetching item maintenances for ${maintenanceId}:`, error)
    } finally {
      setLoadingItemMaintenances(prev => {
        const newSet = new Set(prev)
        newSet.delete(maintenanceId)
        return newSet
      })
    }
  }, [itemMaintenancesMap, loadingItemMaintenances])

  const fetchMaintenance = useCallback(async () => {
    try {
      setIsLoading(true)
      const params = new URLSearchParams()
      params.append("groupBy", "project")

      if (filters.status && filters.status !== "all") {
        params.append("status", filters.status)
      }
      if (filters.priority && filters.priority !== "all") {
        params.append("priority", filters.priority)
      }
      if (filters.type && filters.type !== "all") {
        params.append("type", filters.type)
      }
      if (filters.search) {
        params.append("search", filters.search)
      }

      const response = await api.get(`/api/maintenance?${params.toString()}`)

      if (response.data.success) {
        setProjectGroups(response.data.data.projectGroups || [])
        setIndividualRecords(response.data.data.individualRecords || [])
        // Don't clear itemMaintenances map - preserve it to maintain expanded state
        // The restoreExpandedState will handle re-fetching if needed
      }
    } catch (error) {
      console.error("Error fetching maintenance records:", error)
    } finally {
      setIsLoading(false)
    }
  }, [filters.status, filters.priority, filters.type, filters.search])

  useImperativeHandle(ref, () => ({
    refresh: fetchMaintenance,
    refreshItemMaintenances: (maintenanceId: string) => {
      fetchItemMaintenances(maintenanceId, true) // Force refresh to get latest data
    },
    getExpandedState: () => ({
      expandedProjects,
      expandedItems,
      expandedMaintenanceRecords,
      expandedItemMaintenances,
    }),
    restoreExpandedState: (state) => {
      setExpandedProjects(state.expandedProjects)
      setExpandedItems(state.expandedItems)
      setExpandedMaintenanceRecords(state.expandedMaintenanceRecords)
      setExpandedItemMaintenances(state.expandedItemMaintenances)

      // Fetch item maintenances for all expanded maintenance records
      state.expandedMaintenanceRecords.forEach((maintenanceId) => {
        fetchItemMaintenances(maintenanceId, true) // Force refresh to get latest data
      })
    }
  }), [fetchMaintenance, expandedProjects, expandedItems, expandedMaintenanceRecords, expandedItemMaintenances, fetchItemMaintenances])

  useEffect(() => {
    fetchMaintenance()
    fetchWorkers()
  }, [filters.status, filters.priority, filters.type, filters.search])

  const fetchWorkers = async () => {
    try {
      const response = await api.get("/api/users?role=worker,technician,user")
      if (response.data.success) {
        setWorkers(response.data.data || [])
      }
    } catch (error) {
      console.error("Error fetching workers:", error)
    }
  }

  const toggleCategory = (itemKey: string) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(itemKey)) {
      newExpanded.delete(itemKey)
    } else {
      newExpanded.add(itemKey)
    }
    setExpandedItems(newExpanded)
  }

  const toggleMaintenanceRecord = (maintenanceId: string) => {
    const newExpanded = new Set(expandedMaintenanceRecords)
    if (newExpanded.has(maintenanceId)) {
      newExpanded.delete(maintenanceId)
    } else {
      newExpanded.add(maintenanceId)
      // Fetch item maintenances when expanding
      fetchItemMaintenances(maintenanceId)
    }
    setExpandedMaintenanceRecords(newExpanded)
  }

  const toggleItemMaintenance = (itemMaintenanceId: string) => {
    const newExpanded = new Set(expandedItemMaintenances)
    if (newExpanded.has(itemMaintenanceId)) {
      newExpanded.delete(itemMaintenanceId)
    } else {
      newExpanded.add(itemMaintenanceId)
    }
    setExpandedItemMaintenances(newExpanded)
  }

  // Helper function to parse tasks from description
  const parseTasksFromDescription = (description: string | null | undefined, record: MaintenanceRecord): any[] => {
    if (!description) return []

    const tasks: any[] = []
    const lines = description.split('\n')
    let inTasksSection = false

    // Get category from inventory item or use "General" as fallback
    const category = record.inventoryItem?.category || "General"

    for (const line of lines) {
      const trimmedLine = line.trim()

      // Check if we're entering the tasks section
      if (trimmedLine.toLowerCase().includes('tasks:') || trimmedLine.toLowerCase().startsWith('tasks')) {
        inTasksSection = true
        continue
      }

      // If we're in tasks section, parse numbered tasks
      if (inTasksSection && trimmedLine) {
        // Match patterns like "1. Task name" or "- Task name" or "* Task name"
        const taskMatch = trimmedLine.match(/^(\d+\.|-|\*)\s*(.+)$/)
        if (taskMatch) {
          const taskName = taskMatch[2].trim()
          if (taskName) {
            tasks.push({
              name: taskName,
              category: category,
              assignedTo: undefined,
              startDate: undefined,
              endDate: undefined,
              noEndDate: false,
            })
          }
        } else if (trimmedLine && !trimmedLine.toLowerCase().includes('description') && trimmedLine.length > 0) {
          // If it's not a numbered list but still looks like a task (non-empty line after "Tasks:")
          tasks.push({
            name: trimmedLine,
            category: category,
            assignedTo: undefined,
            startDate: undefined,
            endDate: undefined,
            noEndDate: false,
          })
        }
      }
    }

    return tasks
  }

  const handleAssignTask = (maintenanceId: string, taskIndex: number, itemMaintenanceId?: string) => {
    setSelectedTaskInfo({ maintenanceId, itemMaintenanceId: itemMaintenanceId || "", taskIndex })
    setSelectedWorkerId("")
    setAssignTaskDialogOpen(true)
  }

  const handleEditItemMaintenance = (maintenanceId: string, itemMaintenance: ItemMaintenance) => {
    setSelectedItemMaintenance({ maintenanceId, itemMaintenance })
    setEditItemMaintenanceDialogOpen(true)
  }

  const handleDeleteItemMaintenance = (maintenanceId: string, itemMaintenanceId: string) => {
    setDeleteItemMaintenanceConfirm({ maintenanceId, itemMaintenanceId })
  }

  const handleConfirmDeleteItemMaintenance = async () => {
    if (!deleteItemMaintenanceConfirm) return

    try {
      const response = await api.delete(
        `/api/maintenance/${deleteItemMaintenanceConfirm.maintenanceId}/item-maintenances/${deleteItemMaintenanceConfirm.itemMaintenanceId}`
      )
      if (response.data?.success) {
        showSuccessToast("Maintenance schedule deleted successfully")
        // Remove from local state
        const itemMaintenances = itemMaintenancesMap.get(deleteItemMaintenanceConfirm.maintenanceId) || []
        const updated = itemMaintenances.filter(im => im.id !== deleteItemMaintenanceConfirm.itemMaintenanceId)
        setItemMaintenancesMap(prev => {
          const newMap = new Map(prev)
          newMap.set(deleteItemMaintenanceConfirm.maintenanceId, updated)
          return newMap
        })
        setDeleteItemMaintenanceConfirm(null)
        fetchMaintenance() // Refresh the list
      } else {
        showErrorToast(response.data?.error || "Failed to delete maintenance schedule")
      }
    } catch (error: any) {
      console.error("Error deleting item maintenance:", error)
      showErrorToast(error.response?.data?.error || "Failed to delete maintenance schedule")
    }
  }

  const handleConfirmAssignTask = async () => {
    if (!selectedTaskInfo || !selectedWorkerId) return

    try {
      setAssigningTask(selectedTaskInfo)
      const { maintenanceId, itemMaintenanceId, taskIndex } = selectedTaskInfo

      // If itemMaintenanceId is provided, it's a task within an ItemMaintenance
      if (itemMaintenanceId) {
        const itemMaintenances = itemMaintenancesMap.get(maintenanceId) || []
        const itemMaintenance = itemMaintenances.find(im => im.id === itemMaintenanceId)

        if (!itemMaintenance) {
          showErrorToast("Maintenance schedule not found")
          setAssigningTask(null)
          return
        }

        const tasks = Array.isArray(itemMaintenance.tasks)
          ? [...itemMaintenance.tasks]
          : (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])

        if (taskIndex >= 0 && taskIndex < tasks.length) {
          tasks[taskIndex] = { ...tasks[taskIndex], assignedTo: selectedWorkerId }

          // Prepare update data with proper date formatting
          const updateData: any = {
            tasks: tasks, // Send as array, not JSON string
          }

          // Convert dates to ISO strings if they are Date objects
          if (itemMaintenance.startDate) {
            const startDate = itemMaintenance.startDate as any
            updateData.startDate = startDate instanceof Date
              ? startDate.toISOString()
              : typeof startDate === 'string'
                ? startDate
                : new Date(startDate).toISOString()
          }
          if (itemMaintenance.endDate !== undefined && itemMaintenance.endDate !== null) {
            const endDate = itemMaintenance.endDate as any
            updateData.endDate = endDate instanceof Date
              ? endDate.toISOString()
              : typeof endDate === 'string'
                ? endDate
                : new Date(endDate).toISOString()
          }

          const response = await api.post(
            `/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenanceId}`,
            updateData
          )

          if (response.data?.success) {
            showSuccessToast("Task assigned successfully")
            // Update local state immediately without refetching to preserve expanded state
            const tasksJson = JSON.stringify(tasks)
            const updated = itemMaintenances.map(im =>
              im.id === itemMaintenanceId
                ? { ...im, tasks: tasksJson }
                : im
            )
            setItemMaintenancesMap(prev => {
              const newMap = new Map(prev)
              newMap.set(maintenanceId, updated)
              return newMap
            })
            setAssignTaskDialogOpen(false)
            setSelectedTaskInfo(null)
            setSelectedWorkerId("")
            // Refresh only the specific maintenance record's item maintenances to sync with server
            // This preserves expanded states while updating data
            fetchItemMaintenances(maintenanceId, true) // Force refresh to get latest data
          } else {
            showErrorToast(response.data?.error || "Failed to assign task")
          }
        } else {
          showErrorToast("Invalid task index")
        }
      } else {
        // Legacy task assignment (from description)
        const response = await api.post(
          `/api/maintenance/${maintenanceId}/tasks/${taskIndex}/assign`,
          {
            assignedTo: selectedWorkerId,
          }
        )

        if (response.data?.success) {
          setAssignTaskDialogOpen(false)
          setSelectedTaskInfo(null)
          setSelectedWorkerId("")
          showSuccessToast("Task assigned successfully")
          // Refresh only the specific maintenance record's item maintenances to sync with server
          // This preserves expanded states while updating data
          fetchItemMaintenances(maintenanceId, true) // Force refresh to get latest data
        } else {
          showErrorToast(response.data?.error || "Failed to assign task")
        }
      }
    } catch (error: any) {
      console.error("Error assigning task:", error)
      const errorMessage = error.response?.data?.error || error.response?.data?.details?.[0]?.message || error.message || "Failed to assign task"
      showErrorToast(errorMessage)
    } finally {
      setAssigningTask(null)
    }
  }

  const handleUpdateTaskStatus = async (
    maintenanceId: string,
    taskIndex: number,
    newStatus: "pending" | "in_progress" | "completed",
    itemMaintenanceId?: string
  ) => {
    // Set loading state
    setUpdatingTaskStatus({ maintenanceId, itemMaintenanceId, taskIndex })

    try {
      // If itemMaintenanceId is provided, it's a task within an ItemMaintenance
      if (itemMaintenanceId) {
        const itemMaintenances = itemMaintenancesMap.get(maintenanceId) || []
        const itemMaintenance = itemMaintenances.find(im => im.id === itemMaintenanceId)

        if (!itemMaintenance) {
          showErrorToast("Maintenance schedule not found")
          return
        }

        const tasks = Array.isArray(itemMaintenance.tasks)
          ? [...itemMaintenance.tasks]
          : (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])

        if (taskIndex >= 0 && taskIndex < tasks.length) {
          tasks[taskIndex] = { ...tasks[taskIndex], status: newStatus }

          // Prepare update data with proper date formatting
          const updateData: any = {
            tasks: tasks,
          }

          // Convert dates to ISO strings if they are Date objects
          if (itemMaintenance.startDate) {
            const startDate = itemMaintenance.startDate as any
            updateData.startDate = startDate instanceof Date
              ? startDate.toISOString()
              : typeof startDate === 'string'
                ? startDate
                : new Date(startDate).toISOString()
          }
          if (itemMaintenance.endDate !== undefined && itemMaintenance.endDate !== null) {
            const endDate = itemMaintenance.endDate as any
            updateData.endDate = endDate instanceof Date
              ? endDate.toISOString()
              : typeof endDate === 'string'
                ? endDate
                : new Date(endDate).toISOString()
          }
          if (itemMaintenance.noEndDate !== undefined) {
            updateData.noEndDate = itemMaintenance.noEndDate
          }

          const response = await api.post(
            `/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenanceId}`,
            updateData
          )

          if (response.data?.success) {
            showSuccessToast("Task status updated successfully")
            // Update local state immediately
            const tasksJson = JSON.stringify(tasks)
            const updated = itemMaintenances.map(im =>
              im.id === itemMaintenanceId
                ? { ...im, tasks: tasksJson }
                : im
            )
            setItemMaintenancesMap(prev => {
              const newMap = new Map(prev)
              newMap.set(maintenanceId, updated)
              return newMap
            })
            // Refresh to sync with server
            fetchItemMaintenances(maintenanceId, true)
          } else {
            showErrorToast(response.data?.error || "Failed to update task status")
          }
        } else {
          showErrorToast("Invalid task index")
        }
      } else {
        // Legacy task status update (from description)
        // Fetch current tasks first
        const maintenanceResponse = await api.get(`/api/maintenance/${maintenanceId}`)
        if (!maintenanceResponse.data?.success) {
          showErrorToast("Failed to fetch maintenance record")
          return
        }

        const maintenance = maintenanceResponse.data.data
        let tasks: any[] = []

        if (maintenance.tasks) {
          try {
            tasks = Array.isArray(maintenance.tasks) ? maintenance.tasks : JSON.parse(maintenance.tasks as string)
          } catch (e) {
            tasks = []
          }
        }

        if (taskIndex >= 0 && taskIndex < tasks.length) {
          tasks[taskIndex] = { ...tasks[taskIndex], status: newStatus }

          const response = await api.post(
            `/api/maintenance/${maintenanceId}/update`,
            {
              tasks: tasks,
            }
          )

          if (response.data?.success) {
            showSuccessToast("Task status updated successfully")
            fetchMaintenance() // Refresh the list
          } else {
            showErrorToast(response.data?.error || "Failed to update task status")
          }
        } else {
          showErrorToast("Invalid task index")
        }
      }
    } catch (error: any) {
      console.error("Error updating task status:", error)
      showErrorToast(error.response?.data?.error || "Failed to update task status")
    } finally {
      // Clear loading state
      setUpdatingTaskStatus(null)
    }
  }

  const handleSaveItemMaintenance = async (updatedItemMaintenance: ItemMaintenance) => {
    if (!selectedItemMaintenance) return

    try {
      const { maintenanceId } = selectedItemMaintenance

      // Prepare update data with proper formatting
      const updateData: any = {}

      if (updatedItemMaintenance.name) updateData.name = updatedItemMaintenance.name

      // Convert dates to ISO strings
      if (updatedItemMaintenance.startDate) {
        const startDate = updatedItemMaintenance.startDate as any
        updateData.startDate = startDate instanceof Date
          ? startDate.toISOString()
          : typeof startDate === 'string'
            ? startDate
            : new Date(startDate).toISOString()
      }

      if (updatedItemMaintenance.endDate !== undefined) {
        const endDate = updatedItemMaintenance.endDate as any
        updateData.endDate = endDate === null
          ? null
          : endDate instanceof Date
            ? endDate.toISOString()
            : typeof endDate === 'string'
              ? endDate
              : new Date(endDate).toISOString()
      }

      if (updatedItemMaintenance.noEndDate !== undefined) {
        updateData.noEndDate = updatedItemMaintenance.noEndDate
      }

      // Send tasks as array, not JSON string
      if (updatedItemMaintenance.tasks !== undefined) {
        updateData.tasks = Array.isArray(updatedItemMaintenance.tasks)
          ? updatedItemMaintenance.tasks
          : updatedItemMaintenance.tasks
            ? JSON.parse(updatedItemMaintenance.tasks as string)
            : null
      }

      if (updatedItemMaintenance.status) updateData.status = updatedItemMaintenance.status
      if (updatedItemMaintenance.priority !== undefined) updateData.priority = updatedItemMaintenance.priority || null
      if (updatedItemMaintenance.notes !== undefined) updateData.notes = updatedItemMaintenance.notes || null

      const response = await api.post(
        `/api/maintenance/${maintenanceId}/item-maintenances/${updatedItemMaintenance.id}`,
        updateData
      )

      if (response.data?.success) {
        showSuccessToast("Maintenance schedule updated successfully")
        // Update local state
        const itemMaintenances = itemMaintenancesMap.get(maintenanceId) || []
        const tasksForState = updateData.tasks ? JSON.stringify(updateData.tasks) : null
        const updated = itemMaintenances.map(im =>
          im.id === updatedItemMaintenance.id
            ? { ...updatedItemMaintenance, tasks: tasksForState }
            : im
        )
        setItemMaintenancesMap(prev => {
          const newMap = new Map(prev)
          newMap.set(maintenanceId, updated)
          return newMap
        })
        setEditItemMaintenanceDialogOpen(false)
        setSelectedItemMaintenance(null)
        fetchMaintenance() // Refresh the list
      } else {
        showErrorToast(response.data?.error || "Failed to update maintenance schedule")
      }
    } catch (error: any) {
      console.error("Error updating item maintenance:", error)
      showErrorToast(error.response?.data?.error || "Failed to update maintenance schedule")
    }
  }

  const filteredProjectGroups = useMemo(() => {
    let filtered = projectGroups

    // Apply search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase().trim()
      if (searchLower) {
        filtered = filtered.filter((group) => {
          const matchesProjectName = group.project?.name.toLowerCase().includes(searchLower)
          const matchesClientName = group.project?.clientName?.toLowerCase().includes(searchLower)
          const matchesEquipment = group.maintenanceRecords.some(
            (record) => record.equipmentName.toLowerCase().includes(searchLower) ||
              record.title.toLowerCase().includes(searchLower)
          )
          return matchesProjectName || matchesClientName || matchesEquipment
        }).map((group) => ({
          ...group,
          maintenanceRecords: group.maintenanceRecords.filter((record) => {
            const searchLower = filters.search?.toLowerCase().trim() || ""
            return record.equipmentName.toLowerCase().includes(searchLower) ||
              record.title.toLowerCase().includes(searchLower) ||
              group.project?.name.toLowerCase().includes(searchLower) ||
              group.project?.clientName?.toLowerCase().includes(searchLower)
          })
        })).filter((group) => group.maintenanceRecords.length > 0)
      }
    }

    // Filter based on showOnlyProject/showOnlyIndividual flags
    if (showOnlyIndividual) {
      // Don't show project groups when showing only individual
      return []
    }

    return filtered
  }, [projectGroups, filters.search, showOnlyProject, showOnlyIndividual])

  // Group maintenance records by project, then by inventory item
  const groupedByProjectAndItem = useMemo(() => {
    const grouped: Map<string, Map<string, MaintenanceRecord[]>> = new Map()

    filteredProjectGroups.forEach((group) => {
      if (!group.project) return

      const projectId = group.project.id
      const itemMap = new Map<string, MaintenanceRecord[]>()

      group.maintenanceRecords.forEach((record) => {
        // Group by inventory item ID (or equipment name if no inventory item)
        const itemKey = record.inventoryItemId || record.equipmentName

        if (!itemMap.has(itemKey)) {
          itemMap.set(itemKey, [])
        }
        itemMap.get(itemKey)!.push(record)
      })

      grouped.set(projectId, itemMap)
    })

    return grouped
  }, [filteredProjectGroups])

  const toggleProject = (projectId: string) => {
    const newExpanded = new Set(expandedProjects)
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId)
    } else {
      newExpanded.add(projectId)
    }
    setExpandedProjects(newExpanded)
  }

  const getStatusVariant = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
        return "default"
      case "in_progress":
      case "in progress":
        return "secondary"
      case "scheduled":
        return "outline"
      case "overdue":
        return "destructive"
      default:
        return "outline"
    }
  }

  const getPriorityVariant = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "critical":
        return "destructive"
      case "high":
        return "default"
      case "medium":
        return "secondary"
      case "low":
        return "outline"
      default:
        return "outline"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "in_progress":
      case "in progress":
        return <Clock className="h-4 w-4 text-blue-600" />
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      default:
        return <Calendar className="h-4 w-4 text-gray-600" />
    }
  }

  const filteredIndividualRecords = useMemo(() => {
    let filtered = individualRecords

    // Apply search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase().trim()
      if (searchLower) {
        filtered = filtered.filter((record) => {
          return record.equipmentName.toLowerCase().includes(searchLower) ||
            record.title.toLowerCase().includes(searchLower)
        })
      }
    }

    // Filter based on showOnlyProject/showOnlyIndividual flags
    if (showOnlyProject) {
      // Don't show individual records when showing only projects
      return []
    }

    return filtered
  }, [individualRecords, filters.search, showOnlyProject, showOnlyIndividual])

  if (isLoading) {
    return (
      <Card className="h-full flex flex-col">
        <CardHeader className="flex-shrink-0">
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const totalRecords = Array.from(groupedByProjectAndItem.values()).reduce((sum, itemMap) => {
    return sum + Array.from(itemMap.values()).reduce((itemSum, records) => itemSum + records.length, 0)
  }, 0) + filteredIndividualRecords.length

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex-shrink-0">
        <div className="flex flex-col gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-blue-500" />
              Maintenance Records
            </CardTitle>
            <CardDescription>
              {showOnlyProject
                ? `Project maintenance with ${totalRecords} total record${totalRecords !== 1 ? 's' : ''}`
                : showOnlyIndividual
                  ? `Individual maintenance with ${totalRecords} total record${totalRecords !== 1 ? 's' : ''}`
                  : `Maintenance grouped by project with ${totalRecords} total record${totalRecords !== 1 ? 's' : ''}`
              }
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        {totalRecords === 0 ? (
          <div className="text-center py-8 text-muted-foreground h-full flex items-center justify-center">
            <div>
              <Wrench className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="font-medium">No maintenance records</p>
              <p className="text-sm">Maintenance records will appear here when created</p>
            </div>
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[600px] pr-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Project / Equipment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Scheduled Date</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Project-based maintenance - Hierarchical: Project → Inventory Item → Tasks */}
                {Array.from(groupedByProjectAndItem.entries()).map(([projectId, itemMap]: [string, Map<string, MaintenanceRecord[]>]) => {
                  const project = projectGroups.find(g => g.project?.id === projectId)?.project
                  const isExpanded = expandedProjects.has(projectId)

                  return (
                    <React.Fragment key={projectId}>
                      {/* Project Row */}
                      <TableRow className="hover:bg-muted/50 bg-blue-50/50">
                        <TableCell>
                          <Collapsible
                            open={isExpanded}
                            onOpenChange={() => toggleProject(projectId)}
                          >
                            <CollapsibleTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </Button>
                            </CollapsibleTrigger>
                          </Collapsible>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-blue-600" />
                            <div>
                              <Link href={`/projects/${projectId}`}>
                                <span className="font-medium text-sm hover:text-blue-600 cursor-pointer">
                                  {project?.name || "Unknown Project"}
                                </span>
                              </Link>
                              {project?.clientName && (
                                <p className="text-xs text-muted-foreground">
                                  {project.clientName}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {formatStatusText(project?.status || "") || "N/A"}
                          </Badge>
                        </TableCell>
                        <TableCell colSpan={4}></TableCell>
                      </TableRow>

                      {/* Inventory Item and Tasks Rows */}
                      {isExpanded && Array.from(itemMap.entries()).map(([itemKey, records]: [string, MaintenanceRecord[]]) => {
                        const itemKeyExpanded = `${projectId}-${itemKey}`
                        const isItemExpanded = expandedItems.has(itemKeyExpanded)
                        const firstRecord = records[0]
                        const itemName = firstRecord?.inventoryItem?.name || firstRecord?.equipmentName || itemKey

                        return (
                          <React.Fragment key={itemKeyExpanded}>
                            {/* Inventory Item Row */}
                            <TableRow className="hover:bg-muted/50 bg-gray-50/50">
                              <TableCell>
                                <Collapsible
                                  open={isItemExpanded}
                                  onOpenChange={() => toggleCategory(itemKeyExpanded)}
                                >
                                  <CollapsibleTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0"
                                    >
                                      {isItemExpanded ? (
                                        <ChevronDown className="h-4 w-4" />
                                      ) : (
                                        <ChevronRight className="h-4 w-4" />
                                      )}
                                    </Button>
                                  </CollapsibleTrigger>
                                </Collapsible>
                              </TableCell>
                              <TableCell className="pl-8">
                                <div className="flex items-center gap-2">
                                  <div className="font-medium text-sm">{itemName}</div>
                                  <span className="text-xs text-muted-foreground">
                                    ({records.length} maintenance record{records.length !== 1 ? 's' : ''})
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell colSpan={5}></TableCell>
                            </TableRow>

                            {/* Maintenance Records Rows (under inventory item) */}
                            {isItemExpanded && records.map((record: MaintenanceRecord) => {
                              // First try to get tasks from the tasks field
                              let tasks = Array.isArray(record.tasks) ? record.tasks :
                                (record.tasks ? JSON.parse(record.tasks as string) : [])

                              // If no tasks in the tasks field, try to parse from description
                              if (tasks.length === 0 && record.description) {
                                tasks = parseTasksFromDescription(record.description, record)
                              }

                              const isRecordExpanded = expandedMaintenanceRecords.has(record.id)
                              const hasTasks = tasks.length > 0
                              const itemMaintenances = itemMaintenancesMap.get(record.id) || []
                              const hasItemMaintenances = itemMaintenances.length > 0
                              const hasExpandableContent = hasTasks || hasItemMaintenances

                              return (
                                <React.Fragment key={record.id}>
                                  {/* Maintenance Record Row (always shown) */}
                                  <TableRow className="hover:bg-muted/50">
                                    <TableCell>
                                      {hasExpandableContent && (
                                        <Collapsible
                                          open={isRecordExpanded}
                                          onOpenChange={() => toggleMaintenanceRecord(record.id)}
                                        >
                                          <CollapsibleTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              className="h-6 w-6 p-0"
                                            >
                                              {isRecordExpanded ? (
                                                <ChevronDown className="h-4 w-4" />
                                              ) : (
                                                <ChevronRight className="h-4 w-4" />
                                              )}
                                            </Button>
                                          </CollapsibleTrigger>
                                        </Collapsible>
                                      )}
                                    </TableCell>
                                    <TableCell className="pl-16">
                                      <div>
                                        <div className="font-medium text-sm">{record.equipmentName}</div>
                                        {record.equipmentLocation && (
                                          <p className="text-xs text-muted-foreground">
                                            {record.equipmentLocation}
                                            {hasItemMaintenances && (
                                              <span className="ml-1">
                                                ({itemMaintenances.length} schedule{itemMaintenances.length !== 1 ? 's' : ''})
                                              </span>
                                            )}
                                            {!hasItemMaintenances && hasTasks && (
                                              <span className="ml-1">
                                                ({tasks.length} task{tasks.length !== 1 ? 's' : ''})
                                              </span>
                                            )}
                                          </p>
                                        )}
                                        {record.assignedUser && (
                                          <p className="text-xs text-muted-foreground">
                                            {record.assignedUser.firstName} {record.assignedUser.lastName}
                                            {!record.equipmentLocation && hasItemMaintenances && (
                                              <span className="ml-1">
                                                ({itemMaintenances.length} schedule{itemMaintenances.length !== 1 ? 's' : ''})
                                              </span>
                                            )}
                                            {!record.equipmentLocation && !hasItemMaintenances && hasTasks && (
                                              <span className="ml-1">
                                                ({tasks.length} task{tasks.length !== 1 ? 's' : ''})
                                              </span>
                                            )}
                                          </p>
                                        )}
                                        {!record.assignedUser && !record.equipmentLocation && hasItemMaintenances && (
                                          <p className="text-xs text-muted-foreground">
                                            ({itemMaintenances.length} schedule{itemMaintenances.length !== 1 ? 's' : ''})
                                          </p>
                                        )}
                                        {!record.assignedUser && !record.equipmentLocation && !hasItemMaintenances && hasTasks && (
                                          <p className="text-xs text-muted-foreground">
                                            ({tasks.length} task{tasks.length !== 1 ? 's' : ''})
                                          </p>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell>
                                      <div className="flex items-center gap-2">
                                        {getStatusIcon(record.status)}
                                        <Badge variant={getStatusVariant(record.status)} className="text-xs">
                                          {formatStatusText(record.status)}
                                        </Badge>
                                      </div>
                                    </TableCell>
                                    <TableCell>
                                      <Badge variant={getPriorityVariant(record.priority)} className="text-xs">
                                        {record.priority}
                                      </Badge>
                                    </TableCell>
                                    <TableCell>
                                      <div className="text-sm">
                                        {record.scheduledDate ? formatDate(new Date(record.scheduledDate)) : "-"}
                                      </div>
                                    </TableCell>
                                    <TableCell>
                                      <span className="text-xs text-muted-foreground">-</span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <div className="flex items-center justify-end gap-2">
                                        {onViewMaintenance && (
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => onViewMaintenance(record.id)}
                                          >
                                            <Eye className="h-4 w-4" />
                                          </Button>
                                        )}
                                        {onEditMaintenance && (
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                              // Pass expanded state when editing
                                              const expandedState = {
                                                expandedProjects,
                                                expandedItems,
                                                expandedMaintenanceRecords,
                                                expandedItemMaintenances,
                                              }
                                              onEditMaintenance(record.id, expandedState)
                                            }}
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                        )}
                                      </div>
                                    </TableCell>
                                  </TableRow>

                                  {/* Loading indicator for ItemMaintenances */}
                                  {isRecordExpanded && loadingItemMaintenances.has(record.id) && (
                                    <TableRow>
                                      <TableCell colSpan={7} className="text-center py-8">
                                        <div className="flex items-center justify-center gap-2">
                                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                          <span className="text-sm text-muted-foreground">Loading maintenance schedules...</span>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                  )}

                                  {/* ItemMaintenance Schedules (shown below maintenance record when expanded) */}
                                  {hasItemMaintenances && isRecordExpanded && !loadingItemMaintenances.has(record.id) && itemMaintenances.map((itemMaintenance: ItemMaintenance) => {
                                    const isItemMaintenanceExpanded = expandedItemMaintenances.has(itemMaintenance.id)
                                    const itemTasks = Array.isArray(itemMaintenance.tasks) ? itemMaintenance.tasks :
                                      (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])
                                    const hasItemTasks = itemTasks.length > 0

                                    return (
                                      <React.Fragment key={itemMaintenance.id}>
                                        {/* ItemMaintenance Schedule Row */}
                                        <TableRow className="hover:bg-muted/50 bg-blue-50/30">
                                          <TableCell>
                                            {hasItemTasks && (
                                              <Collapsible
                                                open={isItemMaintenanceExpanded}
                                                onOpenChange={() => toggleItemMaintenance(itemMaintenance.id)}
                                              >
                                                <CollapsibleTrigger asChild>
                                                  <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-6 w-6 p-0"
                                                  >
                                                    {isItemMaintenanceExpanded ? (
                                                      <ChevronDown className="h-4 w-4" />
                                                    ) : (
                                                      <ChevronRight className="h-4 w-4" />
                                                    )}
                                                  </Button>
                                                </CollapsibleTrigger>
                                              </Collapsible>
                                            )}
                                          </TableCell>
                                          <TableCell className="pl-24">
                                            <div className="flex items-center gap-2">
                                              <span className="text-sm font-medium">{itemMaintenance.name}</span>
                                              {hasItemTasks && (
                                                <span className="text-xs text-muted-foreground">
                                                  ({itemTasks.length} task{itemTasks.length !== 1 ? 's' : ''})
                                                </span>
                                              )}
                                            </div>
                                          </TableCell>
                                          <TableCell>
                                            <div className="flex items-center gap-2">
                                              {getStatusIcon(itemMaintenance.status)}
                                              <Badge variant={getStatusVariant(itemMaintenance.status)} className="text-xs">
                                                {formatStatusText(itemMaintenance.status)}
                                              </Badge>
                                            </div>
                                          </TableCell>
                                          <TableCell>
                                            <Badge variant={getPriorityVariant(itemMaintenance.priority || record.priority)} className="text-xs">
                                              {itemMaintenance.priority || record.priority}
                                            </Badge>
                                          </TableCell>
                                          <TableCell>
                                            <div className="text-sm">
                                              {itemMaintenance.startDate ? formatDate(new Date(itemMaintenance.startDate)) : "-"}
                                              {itemMaintenance.endDate && (
                                                <span className="text-xs text-muted-foreground ml-1">
                                                  - {formatDate(new Date(itemMaintenance.endDate))}
                                                </span>
                                              )}
                                            </div>
                                          </TableCell>
                                          <TableCell>
                                            <span className="text-xs text-muted-foreground">-</span>
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                              {onViewItemMaintenance && (
                                                <Button
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={(e) => {
                                                    e.stopPropagation()
                                                    onViewItemMaintenance(record.id, itemMaintenance.id)
                                                  }}
                                                  title="View maintenance schedule"
                                                  className="h-7 w-7 p-0"
                                                >
                                                  <Eye className="h-4 w-4" />
                                                </Button>
                                              )}
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={(e) => {
                                                  e.stopPropagation()
                                                  handleEditItemMaintenance(record.id, itemMaintenance)
                                                }}
                                                title="Edit maintenance schedule"
                                                className="h-7 w-7 p-0"
                                              >
                                                <Edit className="h-4 w-4" />
                                              </Button>
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={(e) => {
                                                  e.stopPropagation()
                                                  handleDeleteItemMaintenance(record.id, itemMaintenance.id)
                                                }}
                                                title="Delete maintenance schedule"
                                                className="h-7 w-7 p-0 hover:bg-red-50"
                                              >
                                                <Trash2 className="h-4 w-4 text-red-600" />
                                              </Button>
                                            </div>
                                          </TableCell>
                                        </TableRow>

                                        {/* ItemMaintenance Tasks (shown when ItemMaintenance is expanded) */}
                                        {hasItemTasks && isItemMaintenanceExpanded && itemTasks.map((task: any, taskIndex: number) => {
                                          const assignedWorker = workers.find(w => w.id === task.assignedTo)
                                          return (
                                            <TableRow key={`${itemMaintenance.id}-task-${taskIndex}`} className="hover:bg-muted/50">
                                              <TableCell></TableCell>
                                              <TableCell className="pl-32">
                                                <div className="flex items-center gap-2">
                                                  <span className="text-sm">{task.name}</span>
                                                </div>
                                              </TableCell>
                                              <TableCell>
                                                {(() => {
                                                  const status = task.status || "pending"
                                                  switch (status) {
                                                    case "completed":
                                                      return (
                                                        <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                                                          Completed
                                                        </Badge>
                                                      )
                                                    case "in_progress":
                                                      return (
                                                        <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                                                          In Progress
                                                        </Badge>
                                                      )
                                                    default:
                                                      return (
                                                        <Badge variant="outline" className="bg-gray-100 text-gray-800 text-xs">
                                                          Pending
                                                        </Badge>
                                                      )
                                                  }
                                                })()}
                                              </TableCell>
                                              <TableCell>
                                                <Badge variant="outline" className="text-xs">
                                                  {itemMaintenance.priority || record.priority}
                                                </Badge>
                                              </TableCell>
                                              <TableCell>
                                                {task.startDate ? (
                                                  <div className="text-sm">
                                                    {formatDate(new Date(task.startDate))}
                                                  </div>
                                                ) : (
                                                  <span className="text-xs text-muted-foreground">-</span>
                                                )}
                                              </TableCell>
                                              <TableCell>
                                                {assignedWorker ? (
                                                  <div className="flex items-center gap-1">
                                                    <User className="h-3 w-3 text-muted-foreground" />
                                                    <span className="text-xs">
                                                      {assignedWorker.firstName} {assignedWorker.lastName}
                                                    </span>
                                                  </div>
                                                ) : (
                                                  <span className="text-xs text-muted-foreground">Unassigned</span>
                                                )}
                                              </TableCell>
                                              <TableCell className="text-right">
                                                <div className="flex justify-end gap-2 items-center">
                                                  {(() => {
                                                    const isUpdating = updatingTaskStatus?.maintenanceId === record.id &&
                                                      updatingTaskStatus?.itemMaintenanceId === itemMaintenance.id &&
                                                      updatingTaskStatus?.taskIndex === taskIndex

                                                    return (
                                                      <Select
                                                        value={task.status || "pending"}
                                                        onValueChange={(value: "pending" | "in_progress" | "completed") => {
                                                          handleUpdateTaskStatus(record.id, taskIndex, value, itemMaintenance.id)
                                                        }}
                                                        disabled={isUpdating}
                                                      >
                                                        <SelectTrigger className="h-7 w-[120px]">
                                                          <SelectValue>
                                                            {isUpdating ? (
                                                              <div className="flex items-center gap-2">
                                                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                                                <span className="text-xs text-muted-foreground">Updating...</span>
                                                              </div>
                                                            ) : (

                                                              // <Badge 
                                                              //   variant={task.status === "completed" ? "default" : task.status === "in_progress" ? "secondary" : "outline"}
                                                              //   className={
                                                              //     task.status === "completed" 
                                                              //       ? "bg-green-100 text-green-800"
                                                              //       : task.status === "in_progress"
                                                              //       ? "bg-blue-100 text-blue-800"
                                                              //       : "bg-gray-100 text-gray-800"
                                                              //   }
                                                              // >
                                                              <div>
                                                                {task.status === "in_progress" ? "In Progress" : task.status === "completed" ? "Completed" : "Pending"}
                                                              </div>
                                                              // </Badge>

                                                            )}
                                                          </SelectValue>
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                          <SelectItem value="pending">Pending</SelectItem>
                                                          <SelectItem value="in_progress">In Progress</SelectItem>
                                                          <SelectItem value="completed">Completed</SelectItem>
                                                        </SelectContent>
                                                      </Select>
                                                    )
                                                  })()}
                                                  <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                      e.stopPropagation()
                                                      handleAssignTask(record.id, taskIndex, itemMaintenance.id)
                                                    }}
                                                    title="Assign task"
                                                    className="h-7 w-7 p-0"
                                                  >
                                                    <UserPlus className="h-4 w-4" />
                                                  </Button>
                                                </div>
                                              </TableCell>
                                            </TableRow>
                                          )
                                        })}
                                      </React.Fragment>
                                    )
                                  })}

                                  {/* Legacy Task Rows (shown below maintenance record when expanded, only if no ItemMaintenances) */}

                                  {/* {!hasItemMaintenances && hasTasks && isRecordExpanded && tasks.map((task: any, taskIndex: number) => {
                                    const assignedWorker = workers.find(w => w.id === task.assignedTo)
                                    return (
                                      <TableRow key={`${record.id}-task-${taskIndex}`} className="hover:bg-muted/50">
                                        <TableCell></TableCell>
                                        <TableCell className="pl-24">
                                          <div className="flex items-center gap-2">
                                            <span className="text-sm">{task.name}</span>
                                          </div>
                                        </TableCell>
                                        <TableCell>
                                          {(() => {
                                            const status = task.status || "pending"
                                            switch (status) {
                                              case "completed":
                                                return (
                                                  <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                                                    Completed
                                                  </Badge>
                                                )
                                              case "in_progress":
                                                return (
                                                  <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                                                    In Progress
                                                  </Badge>
                                                )
                                              default:
                                                return (
                                                  <Badge variant="outline" className="bg-gray-100 text-gray-800 text-xs">
                                                    Pending
                                                  </Badge>
                                                )
                                            }
                                          })()}
                                        </TableCell>
                                        <TableCell>
                                          <Badge variant="outline" className="text-xs">
                                            {record.priority}
                                          </Badge>
                                        </TableCell>
                                        <TableCell>
                                          {task.startDate ? (
                                            <div className="text-sm">
                                              {formatDate(new Date(task.startDate))}
                                            </div>
                                          ) : (
                                            <span className="text-xs text-muted-foreground">-</span>
                                          )}
                                        </TableCell>
                                        <TableCell>
                                          {assignedWorker ? (
                                            <div className="flex items-center gap-1">
                                              <User className="h-3 w-3 text-muted-foreground" />
                                              <span className="text-xs">
                                                {assignedWorker.firstName} {assignedWorker.lastName}
                                              </span>
                                            </div>
                                          ) : (
                                            <span className="text-xs text-muted-foreground">Unassigned</span>
                                          )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                          {!task.assignedTo && (
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              onClick={() => handleAssignTask(record.id, taskIndex)}
                                              disabled={assigningTask?.maintenanceId === record.id && assigningTask?.taskIndex === taskIndex}
                                            >
                                              {assigningTask?.maintenanceId === record.id && assigningTask?.taskIndex === taskIndex ? (
                                                "Assigning..."
                                              ) : (
                                                "Assign"
                                              )}
                                            </Button>
                                          )}
                                        </TableCell>
                                      </TableRow>
                                    )
                                  })} */}
                                </React.Fragment>
                              )
                            })}
                          </React.Fragment>
                        )
                      })}
                    </React.Fragment>
                  )
                })}

                {/* Individual (non-project) maintenance */}
                {filteredIndividualRecords.length > 0 && (
                  <>
                    <TableRow className="hover:bg-muted/50 bg-gray-50/50">
                      <TableCell colSpan={7} className="font-medium text-sm py-3">
                        Individual Maintenance (Not Linked to Project)
                      </TableCell>
                    </TableRow>
                    {filteredIndividualRecords.map((record) => (
                      <TableRow key={record.id} className="hover:bg-muted/50">
                        <TableCell></TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium text-sm">{record.equipmentName}</div>
                            {record.equipmentLocation && (
                              <p className="text-xs text-muted-foreground">
                                {record.equipmentLocation}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(record.status)}
                            <Badge variant={getStatusVariant(record.status)} className="text-xs">
                              {formatStatusText(record.status)}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getPriorityVariant(record.priority)} className="text-xs">
                            {record.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {record.scheduledDate ? formatDate(new Date(record.scheduledDate)) : "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          {record.assignedUser ? (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3 text-muted-foreground" />
                              <span className="text-xs">
                                {record.assignedUser.firstName} {record.assignedUser.lastName}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {onViewMaintenance && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onViewMaintenance(record.id)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            {onEditMaintenance && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  // Pass expanded state when editing
                                  const expandedState = {
                                    expandedProjects,
                                    expandedItems,
                                    expandedMaintenanceRecords,
                                    expandedItemMaintenances,
                                  }
                                  onEditMaintenance(record.id, expandedState)
                                }}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            )}
                            {onAssignWorker && !record.assignedUser && !record.inventoryItemId && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onAssignWorker(record.id)}
                              >
                                Assign
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {/* Assign Task Dialog */}
      <Dialog open={assignTaskDialogOpen} onOpenChange={setAssignTaskDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Task</DialogTitle>
            <DialogDescription>
              Select an associate to assign to this task.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="worker">Associate</Label>
              <select
                id="worker"
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                disabled={assigningTask !== null}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>
                  Select an associate
                </option>
                {workers.map((worker) => (
                  <option key={worker.id} value={worker.id}>
                    {worker.firstName} {worker.lastName} ({worker.email}) - {worker.role}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAssignTaskDialogOpen(false)
                setSelectedTaskInfo(null)
                setSelectedWorkerId("")
              }}
              disabled={assigningTask !== null}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmAssignTask}
              disabled={!selectedWorkerId || assigningTask !== null}
            >
              {assigningTask !== null ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                "Assign"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit ItemMaintenance Dialog */}
      <Dialog open={editItemMaintenanceDialogOpen} onOpenChange={setEditItemMaintenanceDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Maintenance Schedule</DialogTitle>
            <DialogDescription>
              Update the maintenance schedule details.
            </DialogDescription>
          </DialogHeader>
          {selectedItemMaintenance && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="item-maintenance-name">Schedule Name</Label>
                <Input
                  id="item-maintenance-name"
                  value={selectedItemMaintenance.itemMaintenance.name}
                  disabled={true}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="item-maintenance-start-date">Start Date</Label>
                  <DatePicker
                    value={selectedItemMaintenance.itemMaintenance.startDate ? new Date(selectedItemMaintenance.itemMaintenance.startDate) : undefined}
                    onChange={() => {}}
                    disabled={true}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="item-maintenance-end-date">End Date</Label>
                  <DatePicker
                    value={selectedItemMaintenance.itemMaintenance.endDate ? new Date(selectedItemMaintenance.itemMaintenance.endDate) : undefined}
                    onChange={() => {}}
                    disabled={true}
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="item-maintenance-no-end-date"
                  checked={selectedItemMaintenance.itemMaintenance.noEndDate}
                  onChange={(e) => {
                    setSelectedItemMaintenance({
                      ...selectedItemMaintenance,
                      itemMaintenance: {
                        ...selectedItemMaintenance.itemMaintenance,
                        noEndDate: e.target.checked,
                        endDate: e.target.checked ? null : selectedItemMaintenance.itemMaintenance.endDate,
                      },
                    })
                  }}
                  className="h-4 w-4"
                  disabled={true}
                />
                <Label htmlFor="item-maintenance-no-end-date">No End Date</Label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="item-maintenance-status">Status</Label>
                  <select
                    id="item-maintenance-status"
                    value={selectedItemMaintenance.itemMaintenance.status}
                    onChange={(e) => {
                      setSelectedItemMaintenance({
                        ...selectedItemMaintenance,
                        itemMaintenance: {
                          ...selectedItemMaintenance.itemMaintenance,
                          status: e.target.value,
                        },
                      })
                    }}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="pending">Pending</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="item-maintenance-priority">Priority</Label>
                  <select
                    id="item-maintenance-priority"
                    value={selectedItemMaintenance.itemMaintenance.priority || ''}
                    onChange={(e) => {
                      setSelectedItemMaintenance({
                        ...selectedItemMaintenance,
                        itemMaintenance: {
                          ...selectedItemMaintenance.itemMaintenance,
                          priority: e.target.value || null,
                        },
                      })
                    }}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="item-maintenance-notes">Notes</Label>
                <Textarea
                  id="item-maintenance-notes"
                  value={selectedItemMaintenance.itemMaintenance.notes || ''}
                  onChange={(e) => {
                    setSelectedItemMaintenance({
                      ...selectedItemMaintenance,
                      itemMaintenance: {
                        ...selectedItemMaintenance.itemMaintenance,
                        notes: e.target.value || null,
                      },
                    })
                  }}
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditItemMaintenanceDialogOpen(false)
                setSelectedItemMaintenance(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedItemMaintenance) {
                  handleSaveItemMaintenance(selectedItemMaintenance.itemMaintenance)
                }
              }}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete ItemMaintenance Confirmation Dialog */}
      <Dialog open={!!deleteItemMaintenanceConfirm} onOpenChange={(open) => !open && setDeleteItemMaintenanceConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Maintenance Schedule</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this maintenance schedule? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteItemMaintenanceConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDeleteItemMaintenance}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
})


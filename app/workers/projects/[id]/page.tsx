"use client"

import { useState, useEffect } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useParams, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import WorkerNav from "@/app/workers/components/worker-nav"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  ArrowLeft,
  Calendar,
  MapPin,
  User,
  Clock,
  CheckCircle,
  Circle,
  AlertCircle,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Edit,
  Trash2,
  FileText,
  Download,
  Upload,
  Eye,
  EyeOff,
  Users,
  Settings,
  BarChart3,
  Activity,
  ChevronRight,
  ChevronDown,
  Filter,
  Search,
  MoreHorizontal,
  Loader2,
  Phone,
  Mail,
  DollarSign,
  Camera
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import api from "@/lib/axios"
import { DiagramViewer } from "@/components/projects/DiagramViewer"
import { DiagramFileUpload } from "@/components/projects/DiagramFileUpload"
import { InventoryManagement } from "@/components/projects/InventoryManagement"
import ProjectFileUpload from "@/components/projects/ProjectFileUpload"
import { formatStatusText } from "@/lib/utils"

// Types (same as admin project detail page)
interface Project {
  id: string
  name: string
  description?: string
  status: string
  priority: string
  projectType?: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
  locationAddress?: string
  locationCity?: string
  locationState?: string
  locationZip?: string
  budget?: number
  startDate?: string
  endDate?: string
  estimatedDuration?: number
  requiresPermit: boolean
  hasExistingSystem: boolean
  notes?: string
  createdAt: string
  updatedAt: string
  creator: {
    id: string
    firstName: string
    lastName: string
  }
  projectManager?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
  workflowStages: WorkflowStage[]
  tasks: Task[]
}

interface WorkflowStage {
  id: string
  name: string
  title: string
  description: string
  status: string
  progress: number
  order: number
  startDate?: string
  endDate?: string
  deliverables?: string[]
  tasks: WorkflowTask[]
  assignments?: WorkflowStageAssignment[]
}

interface WorkflowTask {
  id: string
  title: string
  description: string
  status: string
  priority: string
  dueDate?: string
  completedDate?: string
  startTime?: string
  endTime?: string
  totalDuration?: number
  notes?: string
  workCompleted?: string
  assignedUser?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
}

interface WorkflowStageAssignment {
  id: string
  stageId: string
  userId: string
  role: string
  notes?: string
  createdAt: string
  updatedAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
}

interface Task {
  id: string
  title: string
  description: string
  status: string
  priority: string
  dueDate?: string
  completedDate?: string
  assignedTo?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
}

interface ActivityLog {
  id: string
  action: string
  description: string
  metadata?: any
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
  }
}

// Status color mapping
const getStatusColor = (status: string) => {
  switch (status) {
    case "completed": return "bg-green-100 text-green-800"
    case "in_progress": return "bg-blue-100 text-blue-800"
    case "pending": return "bg-yellow-100 text-yellow-800"
    case "on_hold": return "bg-orange-100 text-orange-800"
    case "cancelled": return "bg-red-100 text-red-800"
    default: return "bg-gray-100 text-gray-800"
  }
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case "low": return "bg-green-100 text-green-800"
    case "medium": return "bg-yellow-100 text-yellow-800"
    case "high": return "bg-orange-100 text-orange-800"
    case "critical": return "bg-red-100 text-red-800"
    default: return "bg-gray-100 text-gray-800"
  }
}

const StatusIcon = ({ status, isLocked = false }: { status: string; isLocked?: boolean }) => {
  if (isLocked) {
    return <AlertCircle className="h-4 w-4 text-gray-400" />
  }

  switch (status) {
    case "completed":
      return <CheckCircle className="h-4 w-4 text-green-600" />
    case "in_progress":
      return <Play className="h-4 w-4 text-blue-600" />
    case "pending":
      return <Clock className="h-4 w-4 text-yellow-600" />
    case "on_hold":
      return <Pause className="h-4 w-4 text-orange-600" />
    case "cancelled":
      return <AlertCircle className="h-4 w-4 text-red-600" />
    default:
      return <Circle className="h-4 w-4 text-gray-400" />
  }
}

export default function WorkerProjectDetailPage() {
  const params = useParams()
  const projectId = params.id as string
  const router = useRouter()
  const { formatDate, formatDateTime } = useFormatting()
  const [user, setUser] = useState<any>(null)




  const handleLogout = () => {
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  useEffect(() => {
    const token = localStorage.getItem("workerToken")
    if (!token) {
      router.push("/workers/login")
      return
    }

    fetchUserData()
  }, [router])

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem("workerToken")

      const response = await fetch("/api/workers/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        localStorage.removeItem("workerToken")
        router.push("/workers/login")
        return
      }

      const userData = await response.json()
      setUser(userData.data.user)
    } catch (error) {
      console.error("Error fetching user data:", error)
      toast.error("Failed to load user data")
    }
  }

  const [project, setProject] = useState<Project | null>(null) as any;
  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [activeStage, setActiveStage] = useState<string>("")
  const [activeTab, setActiveTab] = useState("overview")
  const [projectFiles, setProjectFiles] = useState<any[]>([])
  const [stageActionLoading, setStageActionLoading] = useState<{
    start: boolean
    complete: boolean
    pause: boolean
    reopen: boolean
  }>({
    start: false,
    complete: false,
    pause: false,
    reopen: false
  })

  // Task management state
  const [selectedTask, setSelectedTask] = useState<any>(null)
  const [taskUpdateLoading, setTaskUpdateLoading] = useState(false)
  const [taskNotes, setTaskNotes] = useState("")
  const [workCompleted, setWorkCompleted] = useState("")
  const [taskFiles, setTaskFiles] = useState<any[]>([])
  const [fileUploadLoading, setFileUploadLoading] = useState(false)
  const [showTaskDialog, setShowTaskDialog] = useState(false)
  
  // Time tracking state
  const [taskTimeTracking, setTaskTimeTracking] = useState<{[taskId: string]: {
    startTime: Date | null
    totalTime: number // in minutes
    isRunning: boolean
    dbStartTime?: string
    dbEndTime?: string
    dbTotalDuration?: number
  }}>({})

  // Debounced notes saving
  const [notesDebounceTimers, setNotesDebounceTimers] = useState<{[taskId: string]: NodeJS.Timeout}>({})
  const [notesSaving, setNotesSaving] = useState<{[taskId: string]: boolean}>({})
  const [notesTyping, setNotesTyping] = useState<{[taskId: string]: boolean}>({})
  const [notesTypingTimers, setNotesTypingTimers] = useState<{[taskId: string]: NodeJS.Timeout}>({})
  
  // Task action loading states
  const [taskActionLoading, setTaskActionLoading] = useState<{[taskId: string]: boolean}>({})
  
  // Force re-render for real-time timer updates
  const [timerUpdateTrigger, setTimerUpdateTrigger] = useState(0)

  // Maintenance tasks state
  const [maintenanceTasks, setMaintenanceTasks] = useState<any[]>([])
  const [loadingMaintenanceTasks, setLoadingMaintenanceTasks] = useState(false)
  const [maintenanceTaskActionLoading, setMaintenanceTaskActionLoading] = useState<{[taskId: string]: boolean}>({})
  const [maintenanceTaskStatus, setMaintenanceTaskStatus] = useState<{[taskId: string]: string}>({})





  const isUserAssignedToProject = () => {
    if (!user?.id || !project) return false

    // Check if user is assigned to any stage in the project
    return project?.project?.workflowStages?.some((stage: any) =>
      stage.assignments?.some((assignment: any) => assignment.userId === user.id)
    ) || false
  }

  const canUserAccessStage = (stage: WorkflowStage) => {
    // Workers can always access all stages in a project they have access to
    return true
  }

  console.log("Project data:", project?.project)

  // Filter stages based on user assignments

  const getFilteredStages = () => {
    // For workers, show all stages if they have access to the project
    if (!project?.project?.workflowStages || !user?.id) return []

    // Always show all stages for workers - they can view all project stages
    return project?.project?.workflowStages
  }

  // Fetch project data
  const fetchProject = async () => {
    try {
      setLoading(true)
      console.log("Fetching project:", projectId)
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/projects/${projectId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        // Parse deliverables from JSON string to array
        const projectData = {
          ...data.data,
          project: {
            ...data.data.project,
            workflowStages: data.data.project?.workflowStages?.map((stage: any) => ({
              ...stage,
              deliverables: stage.deliverables ? (() => {
                try {
                  // If it's already an array, return it
                  if (Array.isArray(stage.deliverables)) {
                    return stage.deliverables
                  }
                  // If it's a string, try to parse it as JSON
                  if (typeof stage.deliverables === 'string') {
                    return JSON.parse(stage.deliverables)
                  }
                  // If it's not a string or array, return empty array
                  return []
                } catch (error) {
                  console.warn('Failed to parse deliverables:', stage.deliverables, error)
                  // If JSON parsing fails, treat it as a single item array
                  return [stage.deliverables]
                }
              })() : []
            })) || []
          }
        }
        setProject(projectData)
        
        // Initialize time tracking for all tasks
        const allTasks = projectData?.project?.workflowStages?.flatMap((stage: any) => stage.tasks || []) || []
        console.log('All tasks from API:', allTasks)
        console.log('Sample task with time data:', allTasks[0])
        initializeTimeTracking(allTasks)
        
        // Check if user has access to this project
        // if (!isUserAssignedToProject()) {
        //   toast.error("You don't have access to this project")
        //   router.push("/workers/projects")
        //   return
        // }
      } else {
        console.error("Project fetch failed:", data.error)
        toast.error(data.error || "Failed to fetch project")
        // router.push("/workers/projects")
      }
    } catch (error: any) {
      console.error("Error fetching project:", {
        message: error?.message || 'Unknown error',
        status: error?.response?.status,
        data: error?.response?.data,
        url: error?.config?.url,
        method: error?.config?.method,
        errorType: error?.errorType,
        userMessage: error?.userMessage,
        originalError: error,
        stack: error?.stack
      })
      toast.error(error?.message || "Failed to fetch project")
      // router.push("/workers/projects")
    } finally {
      setLoading(false)
    }
  }

  // Fetch activities
  const fetchActivities = async () => {
    try {
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/projects/${projectId}/activities`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()

      if (data.success) {
        setActivities(data.data || [])
      }
    } catch (error: any) {
      console.error("Error fetching activities:", {
        message: error?.message || 'Unknown error',
        status: error?.response?.status,
        data: error?.response?.data,
        url: error?.config?.url,
        method: error?.config?.method,
        errorType: error?.errorType,
        userMessage: error?.userMessage,
        originalError: error
      })

      // Don't show toast for activities as it's not critical
      // The error will be logged for debugging
    }
  }

  // Fetch maintenance tasks
  const fetchMaintenanceTasks = async () => {
    try {
      setLoadingMaintenanceTasks(true)
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/projects/${projectId}/maintenance-tasks`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        setMaintenanceTasks(data.data || [])
      }
    } catch (error: any) {
      console.error("Error fetching maintenance tasks:", error)
      toast.error("Failed to fetch maintenance tasks")
    } finally {
      setLoadingMaintenanceTasks(false)
    }
  }

  // Fetch project files
  const fetchProjectFiles = async (stageId?: string) => {
    try {
      const token = localStorage.getItem("workerToken")
      const url = stageId 
        ? `/api/projects/${projectId}/files?stageId=${stageId}`
        : `/api/projects/${projectId}/files`
      
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()

      if (data.success) {
        setProjectFiles(data.data || [])
      }
    } catch (error: any) {
      console.error("Error fetching project files:", error)
      // Don't show toast for files as it's not critical
    }
  }

  // Get active stage data
  const getActiveStageData = () => {
    if (!activeStage || !project) return null
    return project?.project?.workflowStages?.find((stage: any) => stage.id === activeStage)
  }

  // Set active stage with persistence
  const setActiveStagePersist = (stageId: string) => {
    setActiveStage(stageId)
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`activeStage:${projectId}`, stageId)
      }
    } catch { }
  }

  // Load active stage from session storage or select first available stage
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && project && user) {
        const savedStage = sessionStorage.getItem(`activeStage:${projectId}`)
        if (savedStage) {
          setActiveStage(savedStage)
        } else if (project?.project?.workflowStages && project?.project?.workflowStages.length > 0 && !activeStage) {
          // Auto-select first stage if none is selected
          const stages = getFilteredStages()
          if (stages.length > 0) {
            setActiveStage(stages[0].id)
          }
        }
      }
    } catch { }
  }, [projectId, project, user, activeStage])

  // Initialize time tracking from database data
  const initializeTimeTracking = (tasks: any[]) => {
    console.log('Initializing time tracking for tasks:', tasks)
    const newTracking: any = {}
    tasks.forEach(task => {
      console.log(`Task ${task.id} time data:`, {
        startTime: task.startTime,
        endTime: task.endTime,
        totalDuration: task.totalDuration
      })
      // Initialize tracking for all tasks, not just those with existing time data
      newTracking[task.id] = {
        startTime: null,
        totalTime: task.totalDuration || 0,
        isRunning: false,
        dbStartTime: task.startTime,
        dbEndTime: task.endTime,
        dbTotalDuration: task.totalDuration || 0
      }
    })
    console.log('Final tracking object:', newTracking)
    setTaskTimeTracking(prev => ({ ...prev, ...newTracking }))
  }

  // Fetch data on mount
  useEffect(() => {
    console.log("Component mounted, fetching data for project:", projectId)
    fetchProject()
    fetchActivities()
  }, [projectId])

  // Fetch files when active stage changes
  useEffect(() => {
    if (activeStage && project) {
      fetchProjectFiles(activeStage)
    }
  }, [activeStage, project])

  // Fetch maintenance tasks when switching to maintenance tab
  useEffect(() => {
    if (activeTab === "maintenance" && projectId) {
      fetchMaintenanceTasks()
    }
  }, [activeTab, projectId])

  // Handle maintenance task actions
  const handleMaintenanceTaskAction = async (task: any, action: 'start' | 'resume' | 'pause' | 'complete') => {
    setMaintenanceTaskActionLoading(prev => ({ ...prev, [task.id]: true }))
    
    try {
      const token = localStorage.getItem("workerToken")
      let updateData: any = {}
      
      if (action === 'start' || action === 'resume') {
        updateData.status = 'in_progress'
      } else if (action === 'pause') {
        updateData.status = 'paused'
      } else if (action === 'complete') {
        updateData.status = 'completed'
      }

      // Update the task in the maintenance record or item maintenance
      if (task.itemMaintenanceId) {
        // Use worker-specific endpoint for updating maintenance tasks
        const response = await fetch(
          `/api/workers/maintenance/${task.maintenanceRecord.id}/item-maintenances/${task.itemMaintenanceId}/tasks/${task.taskIndex}/update`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              status: updateData.status,
            }),
          }
        )

        if (response.ok) {
          const data = await response.json()
          if (data.success) {
            setMaintenanceTaskStatus(prev => ({ ...prev, [task.id]: updateData.status }))
            toast.success(`Task ${action === 'complete' ? 'completed' : action === 'start' ? 'started' : action === 'pause' ? 'paused' : 'resumed'} successfully`)
            fetchMaintenanceTasks() // Refresh tasks
          } else {
            toast.error(data.error || "Failed to update task")
          }
        } else {
          const errorData = await response.json().catch(() => ({ error: "Failed to update task" }))
          toast.error(errorData.error || "Failed to update task")
        }
      } else {
        // Update legacy task (from MaintenanceRecord.tasks)
        // For now, just update local state - API endpoint would need to be created
        setMaintenanceTaskStatus(prev => ({ ...prev, [task.id]: updateData.status }))
        toast.success(`Task ${action === 'complete' ? 'completed' : action === 'start' ? 'started' : action === 'pause' ? 'paused' : 'resumed'} successfully`)
      }
    } catch (error: any) {
      console.error("Error updating maintenance task:", error)
      toast.error("Failed to update task")
    } finally {
      setMaintenanceTaskActionLoading(prev => ({ ...prev, [task.id]: false }))
    }
  }

  // Real-time timer update for running tasks
  useEffect(() => {
    const interval = setInterval(() => {
      // Check if any tasks are running
      const hasRunningTasks = Object.values(taskTimeTracking).some(tracking => 
        tracking.isRunning && tracking.startTime
      )
      
      if (hasRunningTasks) {
        // Force re-render by updating the trigger
        setTimerUpdateTrigger(prev => prev + 1)
      }
    }, 1000) // Update every second

    return () => clearInterval(interval)
  }, [taskTimeTracking])

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      Object.values(notesDebounceTimers).forEach(timer => {
        if (timer) clearTimeout(timer)
      })
      Object.values(notesTypingTimers).forEach(timer => {
        if (timer) clearTimeout(timer)
      })
    }
  }, [notesDebounceTimers, notesTypingTimers])

  // Task management functions
  const handleTaskClick = async (task: any) => {
    setSelectedTask(task)
    setTaskNotes(task.notes || "")
    setWorkCompleted(task.workCompleted || "")
    setShowTaskDialog(true)
    
    // Fetch task files
    await fetchTaskFiles(task.id)
  }

  const fetchTaskFiles = async (taskId: string) => {
    try {
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/tasks/${taskId}/files`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setTaskFiles(data.data.files || [])
      }
    } catch (error) {
      console.error("Error fetching task files:", error)
    }
  }

  const handleTaskStatusUpdate = async (status: string) => {
    if (!selectedTask) return

    setTaskUpdateLoading(true)
    try {
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/tasks/${selectedTask.id}/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          notes: taskNotes,
          workCompleted: workCompleted
        }),
      })

      const data = await response.json()

      if (data.success) {
        const statusMessages = {
          'pending': 'Task set to pending',
          'in_progress': 'Task started',
          'paused': 'Task paused',
          'completed': 'Task completed',
          'blocked': 'Task blocked'
        }
        toast.success(statusMessages[status as keyof typeof statusMessages] || `Task status updated to ${formatStatusText(status)}`)
        // Update the task in the UI
        setSelectedTask(data.data.task)
        // Refresh project data
        await fetchProject()
        setShowTaskDialog(false)
      } else {
        toast.error(data.error || "Failed to update task")
      }
    } catch (error) {
      console.error("Error updating task:", error)
      toast.error("Failed to update task")
    } finally {
      setTaskUpdateLoading(false)
    }
  }

  const handleFileUpload = async (file: File, description?: string) => {
    if (!selectedTask) return

    setFileUploadLoading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      if (description) {
        formData.append("description", description)
      }

      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/tasks/${selectedTask.id}/files`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      const data = await response.json()

      if (data.success) {
        toast.success("File uploaded successfully")
        // Refresh task files
        await fetchTaskFiles(selectedTask.id)
      } else {
        toast.error(data.error || "Failed to upload file")
      }
    } catch (error) {
      console.error("Error uploading file:", error)
      toast.error("Failed to upload file")
    } finally {
      setFileUploadLoading(false)
    }
  }

  // Time tracking functions
  const startTaskTimer = (taskId: string) => {
    const now = new Date()
    setTaskTimeTracking(prev => ({
      ...prev,
      [taskId]: {
        startTime: now,
        totalTime: prev[taskId]?.totalTime || 0,
        isRunning: true,
        dbStartTime: now.toISOString(),
        dbEndTime: prev[taskId]?.dbEndTime,
        dbTotalDuration: prev[taskId]?.dbTotalDuration || 0
      }
    }))
  }

  const stopTaskTimer = (taskId: string) => {
    setTaskTimeTracking(prev => {
      const current = prev[taskId]
      if (!current || !current.startTime) return prev

      const now = new Date()
      const elapsed = Math.floor((now.getTime() - current.startTime.getTime()) / 1000) // in seconds
      const elapsedMinutes = Math.floor(elapsed / 60)
      const newTotalTime = current.totalTime + elapsedMinutes

      return {
        ...prev,
        [taskId]: {
          ...current,
          startTime: null,
          totalTime: newTotalTime,
          isRunning: false,
          dbEndTime: now.toISOString(),
          dbTotalDuration: newTotalTime
        }
      }
    })
  }

  const getTaskTimeDisplay = (taskId: string) => {
    // Use timerUpdateTrigger to ensure this function re-runs on every timer update
    const _ = timerUpdateTrigger
    
    const tracking = taskTimeTracking[taskId]
    if (!tracking) {
      return "0h 0m 0s"
    }

    // Use database duration if available, otherwise use local tracking
    let totalSeconds = (tracking.dbTotalDuration || tracking.totalTime) * 60 // Convert stored minutes to seconds
    
    // Add current running time if timer is active
    if (tracking.isRunning && tracking.startTime) {
      const elapsed = Math.floor((new Date().getTime() - tracking.startTime.getTime()) / 1000)
      totalSeconds += elapsed
    }

    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    
    const display = hours > 0 
      ? `${hours}h ${minutes}m ${seconds}s`
      : minutes > 0 
      ? `${minutes}m ${seconds}s`
      : `${seconds}s`
    
    return display
  }

  const handleTaskAction = async (task: any, action: 'start' | 'resume' | 'pause' | 'complete') => {
    // Set loading state
    setTaskActionLoading(prev => ({ ...prev, [task.id]: true }))
    
    let newStatus = ''
    let timeData: any = {}
    
    if (action === 'start' || action === 'resume') {
      // Start timer and update status to in_progress
      startTaskTimer(task.id)
      newStatus = 'in_progress'
      timeData.startTime = new Date().toISOString()
    } else if (action === 'pause') {
      // Stop timer and update status to paused
      stopTaskTimer(task.id)
      newStatus = 'paused'
      const tracking = taskTimeTracking[task.id]
      if (tracking) {
        timeData.endTime = new Date().toISOString()
        timeData.totalDuration = tracking.dbTotalDuration || tracking.totalTime
      }
    } else if (action === 'complete') {
      // Stop timer and update status to completed
      stopTaskTimer(task.id)
      newStatus = 'completed'
      const tracking = taskTimeTracking[task.id]
      if (tracking) {
        timeData.endTime = new Date().toISOString()
        timeData.totalDuration = tracking.dbTotalDuration || tracking.totalTime
      }
    }

    // Update status and time data via API
    await updateTaskStatus(task.id, newStatus, timeData)
    
    // Clear loading state
    setTaskActionLoading(prev => ({ ...prev, [task.id]: false }))
  }

  const updateTaskStatus = async (taskId: string, status: string, timeData: any = {}) => {
    try {
      console.log(`Updating task ${taskId} status to: ${status}`, timeData)
      const token = localStorage.getItem("workerToken")
      const response = await fetch(`/api/workers/tasks/${taskId}/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: status,
          ...timeData
        }),
      })

      const data = await response.json()
      console.log(`API response for task ${taskId}:`, data)

      if (data.success) {
        const statusMessages = {
          'pending': 'Task set to pending',
          'in_progress': 'Task started',
          'paused': 'Task paused',
          'completed': 'Task completed',
          'blocked': 'Task blocked'
        }
        toast.success(statusMessages[status as keyof typeof statusMessages] || `Task status updated to ${formatStatusText(status)}`)
        // Refresh project data to update UI
        await fetchProject()
      } else {
        console.error(`Failed to update task ${taskId}:`, data.error)
        toast.error(data.error || "Failed to update task")
      }
    } catch (error) {
      console.error("Error updating task status:", error)
      toast.error("Failed to update task status")
    }
  }

  const handleTaskPhoto = (task: any) => {
    setSelectedTask(task)
    setShowTaskDialog(true)
  }

  const handleNotesChange = (task: any, notes: string) => {
    // Set typing state
    setNotesTyping(prev => ({ ...prev, [task.id]: true }))
    
    // Clear existing typing timer
    if (notesTypingTimers[task.id]) {
      clearTimeout(notesTypingTimers[task.id])
    }
    
    // Set typing timer to clear typing state after 500ms of inactivity
    const typingTimer = setTimeout(() => {
      setNotesTyping(prev => ({ ...prev, [task.id]: false }))
    }, 500)
    
    setNotesTypingTimers(prev => ({
      ...prev,
      [task.id]: typingTimer
    }))
    
    // Update local state immediately
    const updatedTasks = activeStageData?.tasks?.map((t: any) => 
      t.id === task.id ? { ...t, notes } : t
    )
    
    // Update the project state
    if (activeStageData) {
      setProject((prev:any) => ({
        ...prev,
        project: {
          ...prev.project,
          workflowStages: prev.project.workflowStages.map((stage: any) => 
            stage.id === activeStageData.id 
              ? { ...stage, tasks: updatedTasks }
              : stage
          )
        }
      }))
    }

    // Clear existing debounce timer for this task
    if (notesDebounceTimers[task.id]) {
      clearTimeout(notesDebounceTimers[task.id])
    }

    // Set new debounced timer
    const timer = setTimeout(async () => {
      // Clear typing state and set saving state
      setNotesTyping(prev => ({ ...prev, [task.id]: false }))
      setNotesSaving(prev => ({ ...prev, [task.id]: true }))
      
      try {
        const token = localStorage.getItem("workerToken")
        await fetch(`/api/workers/tasks/${task.id}/update`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            notes: notes
          }),
        })
        console.log(`Notes saved for task ${task.id}`)
      } catch (error) {
        console.error("Error saving notes:", error)
      } finally {
        // Clear saving state
        setNotesSaving(prev => ({ ...prev, [task.id]: false }))
      }
    }, 1000) // 1 second debounce

    // Update timers state
    setNotesDebounceTimers(prev => ({
      ...prev,
      [task.id]: timer
    }))
  }

  // Add global error handler for debugging
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error("Global error caught:", {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      })
    }

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled promise rejection:", {
        reason: event.reason,
        promise: event.promise
      })
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [])

  // Check if user has access to project
  useEffect(() => {
    if (project && !isUserAssignedToProject()) {
      // toast.error("You don't have access to this project")
      // router.push("/workers/projects")
    }
  }, [project, user])

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="lg:ml-64">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50">
        {user && <WorkerNav user={user as { id: string; firstName: string; lastName: string; email: string }} onLogout={handleLogout} />}
        <div className="lg:ml-64">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center py-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Project Not Found</h2>
              <p className="text-gray-600 mb-4">The project you're looking for doesn't exist or you don't have access to it.</p>
              <Button onClick={() => router.push("/workers/projects")}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Projects
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const activeStageData = getActiveStageData()
  const filteredStages = getFilteredStages() || []
  console.log(filteredStages, "----------filteredStages")
  return (
    <div className="min-h-screen bg-gray-50">
      {user && <WorkerNav user={user as { id: string; firstName: string; lastName: string; email: string }} onLogout={handleLogout} />}

      {/* Main Content */}
      <div className="lg:ml-64">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Project Header */}
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Projects
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-gray-900">{project?.project?.name}</h1>
              <p className="text-muted-foreground mt-1">{project?.project?.description}</p>
            </div>
          </div>

          {/* Project Info Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
         
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Client</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm font-medium">{project?.project?.clientName}</div>
                <div className="text-xs text-muted-foreground">{project?.project?.clientEmail}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Location</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm font-medium">{project?.project?.locationAddress}</div>
                <div className="text-xs text-muted-foreground">{project?.project?.locationCity}, {project?.project?.locationState}</div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Work Stages */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Work Stages
                    <Badge variant="outline" className="ml-auto">
                      {filteredStages?.length}
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    Project workflow stages
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[700px]">
                    <div className="space-y-2">
                      {filteredStages?.length > 0 ? (
                        filteredStages?.map((stage: any) => {
                          const isActive = activeStage === stage?.id
                          const hasAccess = canUserAccessStage(stage)

                          return (
                            <div
                              key={stage.id}
                              className={`p-3 sm:p-4 rounded-lg border transition-all ${isActive
                                ? "bg-blue-50 border-blue-200 shadow-sm"
                                : hasAccess
                                  ? "bg-white hover:bg-gray-50 border-gray-200 cursor-pointer"
                                  : "bg-gray-50 border-gray-200 opacity-60 cursor-not-allowed"
                                }`}
                              onClick={() => { if (hasAccess) setActiveStagePersist(stage.id) }}
                            >
                              <div className="flex items-start justify-between mb-3 gap-2">
                                <div className="flex items-start space-x-2 min-w-0 flex-1">
                                  <StatusIcon status={stage.status} />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center flex-wrap gap-2">
                                      <h4 className="font-medium text-sm break-words">{stage.title}</h4>
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <div className="text-sm font-medium">
                                    {stage.status === 'completed' ? '100%' : `${stage.progress}%`}
                                  </div>
                                  <Progress
                                    value={stage.status === 'completed' ? 100 : stage.progress}
                                    className="h-1 w-16"
                                  />
                                </div>
                              </div>

                              <div className="text-xs text-gray-500 mb-2 break-words">
                                {stage.description}
                              </div>

                              {/* Show stage deliverables */}
                              {stage.deliverables && stage.deliverables.length > 0 && (
                                <div className="mt-2">
                                  <div className="text-xs text-gray-500 mb-1">Deliverables:</div>
                                  <div className="flex flex-wrap gap-1">
                                    {stage.deliverables.slice(0, 2).map((deliverable: any, index: any) => (
                                      <div
                                        key={index}
                                        className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs"
                                      >
                                        <CheckCircle className="h-3 w-3 flex-shrink-0" />
                                        <span className="truncate">{deliverable}</span>
                                      </div>
                                    ))}
                                    {stage.deliverables.length > 2 && (
                                      <div className="text-xs text-gray-500 px-2 py-1">
                                        +{stage.deliverables.length - 2} more
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <div className="flex flex-col items-center gap-4">
                            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center">
                              <User className="h-6 w-6 text-gray-400" />
                            </div>
                            <div>
                              <h3 className="text-lg font-medium mb-2">No Stages Available</h3>
                              <p className="text-sm">
                                This project doesn't have any workflow stages yet. Contact your administrator to set up project stages.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>

            {/* Stage Details */}
            <div className="lg:col-span-2">
              {activeStageData && canUserAccessStage(activeStageData) ? (
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                  <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="tasks">Tasks</TabsTrigger>
                    <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
                    <TabsTrigger value="documents">Documents</TabsTrigger>
                    <TabsTrigger value="activities">Activities</TabsTrigger>
                  </TabsList>

                  <TabsContent value="overview" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Settings className="h-5 w-5" />
                          {activeStageData.title}
                        </CardTitle>
                        <CardDescription>{activeStageData.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <Label className="text-sm font-medium">Status</Label>
                            <div className="mt-1">
                              <Badge className={getStatusColor(activeStageData?.status)}>
                                {activeStageData?.status?.replace('_', ' ')?.toUpperCase()}
                              </Badge>
                            </div>
                          </div>
                          <div>
                            <Label className="text-sm font-medium">Progress</Label>
                            <div className="mt-1">
                              <div className="flex items-center gap-2">
                                <Progress
                                  value={activeStageData?.status === 'completed' ? 100 : activeStageData?.progress}
                                  className="flex-1"
                                />
                                <span className="text-sm font-medium">
                                  {activeStageData?.status === 'completed' ? '100%' : `${activeStageData?.progress}%`}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Show stage deliverables */}
                        {activeStageData.deliverables && activeStageData.deliverables.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium mb-3">Deliverables</h4>
                            <div className="flex flex-wrap gap-2">
                              {activeStageData.deliverables.map((deliverable: any, index: any) => (
                                <div
                                  key={index}
                                  className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg"
                                >
                                  <CheckCircle className="h-4 w-4 text-green-600" />
                                  <span className="text-sm font-medium text-green-900">
                                    {deliverable}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="tasks" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Stage Tasks</CardTitle>
                        <CardDescription>
                          Manage your assigned tasks
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {activeStageData?.tasks && activeStageData?.tasks?.length > 0 ? (
                          <div className="space-y-4">
                            {activeStageData.tasks.map((task: any) => {
                              const isRunning = taskTimeTracking[task.id]?.isRunning || false
                              const timeDisplay = getTaskTimeDisplay(task.id)
                              
                              return (
                                <div 
                                  key={task.id} 
                                  className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                                >
                                  {/* Task Header */}
                                  <div className="flex items-center justify-between mb-3">
                                    <h4 className="font-semibold text-lg text-gray-900">{task.title}</h4>
                                    <Badge className={`${
                                      task.status === 'completed' ? 'bg-green-100 text-green-800' :
                                      task.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                                      task.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                                      'bg-gray-100 text-gray-800'
                                    } px-3 py-1 rounded-full text-sm font-medium`}>
                                      {task.status === 'completed' ? 'Completed' :
                                       task.status === 'in_progress' ? 'In Progress' :
                                       task.status === 'paused' ? 'Paused' :
                                       'Not Started'}
                                    </Badge>
                                  </div>

                                  {/* Time Spent */}
                                  <div className="mb-4">
                                    <div className="flex items-center justify-between">
                                      <div>
                                        <span className="text-sm text-gray-600">Time spent: </span>
                                        <span className="text-sm font-medium text-gray-900 font-mono">{timeDisplay}</span>
                                        {isRunning && (
                                          <span className="ml-2 text-xs text-blue-600 font-medium flex items-center gap-1">
                                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                                            Running
                                          </span>
                                        )}
                                      </div>
                                      {task.startTime && (
                                        <div className="text-xs text-gray-500">
                                          Started: {formatDateTime(task.startTime)}
                                        </div>
                                      )}
                                    </div>
                                    {task.endTime && (
                                      <div className="text-xs text-gray-500 mt-1">
                                        Completed: {formatDateTime(task.endTime)}
                                      </div>
                                    )}
                                  </div>

                                  {/* Action Buttons */}
                                  <div className="flex gap-2 mb-4">
                                    {task.status === 'pending' && (
                                      <Button
                                        onClick={() => handleTaskAction(task, 'start')}
                                        disabled={taskActionLoading[task.id]}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                      >
                                        {taskActionLoading[task.id] ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                          <Play className="h-4 w-4" />
                                        )}
                                        Start
                                      </Button>
                                    )}
                                    
                                    {task.status === 'in_progress' && (
                                      <>
                                        <Button
                                          onClick={() => handleTaskAction(task, 'pause')}
                                          disabled={taskActionLoading[task.id]}
                                          className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {taskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Pause className="h-4 w-4" />
                                          )}
                                          Pause
                                        </Button>
                                        <Button
                                          onClick={() => handleTaskAction(task, 'complete')}
                                          disabled={taskActionLoading[task.id]}
                                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {taskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <CheckCircle className="h-4 w-4" />
                                          )}
                                          Complete
                                        </Button>
                                      </>
                                    )}

                                    {task.status === 'paused' && (
                                      <>
                                        <Button
                                          onClick={() => handleTaskAction(task, 'resume')}
                                          disabled={taskActionLoading[task.id]}
                                          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {taskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Play className="h-4 w-4" />
                                          )}
                                          Resume
                                        </Button>
                                        <Button
                                          onClick={() => handleTaskAction(task, 'complete')}
                                          disabled={taskActionLoading[task.id]}
                                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {taskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <CheckCircle className="h-4 w-4" />
                                          )}
                                          Complete
                                        </Button>
                                      </>
                                    )}

                                    {task.status === 'completed' && (
                                      <Button
                                        onClick={() => handleTaskAction(task, 'start')}
                                        disabled={taskActionLoading[task.id]}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                      >
                                        {taskActionLoading[task.id] ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                          <RotateCcw className="h-4 w-4" />
                                        )}
                                        Restart
                                      </Button>
                                    )}

                                    <Button
                                      onClick={() => handleTaskPhoto(task)}
                                      variant="outline"
                                      className="border-gray-300 text-gray-700 hover:bg-gray-100 px-4 py-2 rounded-lg flex items-center gap-2"
                                    >
                                      <Camera className="h-4 w-4" />
                                      Photo
                                    </Button>
                                  </div>

                                  {/* Notes Section */}
                                  <div>
                                    <div className="flex items-center justify-between mb-2">
                                      <label className="block text-sm font-medium text-gray-700">Notes</label>
                                      {notesTyping[task.id] && !notesSaving[task.id] && (
                                        <div className="flex items-center gap-1 text-xs text-gray-500">
                                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
                                          <span>Typing...</span>
                                        </div>
                                      )}
                                      {notesSaving[task.id] && (
                                        <div className="flex items-center gap-1 text-xs text-blue-600">
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                          <span>Saving...</span>
                                        </div>
                                      )}
                                    </div>
                                    <textarea
                                      value={task.notes || ''}
                                      onChange={(e) => handleNotesChange(task, e.target.value)}
                                      placeholder="Add notes for this task..."
                                      className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                      rows={3}
                                    />
                                  </div>

                                  {/* Task Description */}
                                  {task.description && (
                                    <div className="mt-3 p-3 bg-white rounded-lg border border-gray-200">
                                      <p className="text-sm text-gray-600">{task.description}</p>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <div className="text-center py-8 text-muted-foreground">
                            <p>No tasks assigned to this stage.</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="maintenance" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Maintenance Tasks</CardTitle>
                        <CardDescription>
                          Manage your assigned maintenance tasks
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {loadingMaintenanceTasks ? (
                          <div className="text-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin inline-block" />
                            <p className="mt-2 text-sm text-muted-foreground">Loading maintenance tasks...</p>
                          </div>
                        ) : maintenanceTasks.length > 0 ? (
                          <div className="space-y-4">
                            {maintenanceTasks.map((task: any) => {
                              return (
                                <div 
                                  key={task.id} 
                                  className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                                >
                                  {/* Task Header */}
                                  <div className="flex items-center justify-between mb-3">
                                    <div>
                                      <h4 className="font-semibold text-lg text-gray-900">{task.name}</h4>
                                      <p className="text-sm text-gray-600 mt-1">
                                        {task.maintenanceRecord.equipmentName} - {task.maintenanceRecord.title}
                                      </p>
                                      {task.itemMaintenance && (
                                        <p className="text-xs text-gray-500 mt-1">
                                          Schedule: {task.itemMaintenance.name}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Badge variant="outline" className="text-xs">
                                        {task.category}
                                      </Badge>
                                      <Badge className={`text-xs ${
                                        (maintenanceTaskStatus[task.id] || 'pending') === 'completed' 
                                          ? 'bg-green-100 text-green-800' 
                                          : (maintenanceTaskStatus[task.id] || 'pending') === 'in_progress'
                                          ? 'bg-blue-100 text-blue-800'
                                          : (maintenanceTaskStatus[task.id] || 'pending') === 'paused'
                                          ? 'bg-yellow-100 text-yellow-800'
                                          : 'bg-gray-100 text-gray-800'
                                      }`}>
                                        {(maintenanceTaskStatus[task.id] || 'pending') === 'completed' ? 'Completed' :
                                         (maintenanceTaskStatus[task.id] || 'pending') === 'in_progress' ? 'In Progress' :
                                         (maintenanceTaskStatus[task.id] || 'pending') === 'paused' ? 'Paused' :
                                         'Not Started'}
                                      </Badge>
                                    </div>
                                  </div>

                                  {/* Maintenance Record Info */}
                                  <div className="mb-4 space-y-1">
                                    <div className="flex items-center gap-2 text-sm">
                                      <span className="text-gray-600">Priority:</span>
                                      <Badge 
                                        className={`text-xs ${
                                          task.maintenanceRecord.priority === 'high' || task.maintenanceRecord.priority === 'critical'
                                            ? 'bg-red-100 text-red-800'
                                            : task.maintenanceRecord.priority === 'medium'
                                            ? 'bg-yellow-100 text-yellow-800'
                                            : 'bg-gray-100 text-gray-800'
                                        }`}
                                      >
                                        {task.maintenanceRecord.priority}
                                      </Badge>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                      <span className="text-gray-600">Status:</span>
                                      <Badge 
                                        className={`text-xs ${
                                          task.maintenanceRecord.status === 'completed'
                                            ? 'bg-green-100 text-green-800'
                                            : task.maintenanceRecord.status === 'in_progress'
                                            ? 'bg-blue-100 text-blue-800'
                                            : 'bg-gray-100 text-gray-800'
                                        }`}
                                      >
                                        {task.maintenanceRecord.status}
                                      </Badge>
                                    </div>
                                    {task.startDate && (
                                      <div className="text-xs text-gray-500">
                                        Start: {formatDate(task.startDate)}
                                      </div>
                                    )}
                                    {task.endDate && (
                                      <div className="text-xs text-gray-500">
                                        End: {formatDate(task.endDate)}
                                      </div>
                                    )}
                                  </div>

                                  {/* Action Buttons */}
                                  <div className="flex gap-2 mb-4">
                                    {(maintenanceTaskStatus[task.id] || 'pending') === 'pending' && (
                                      <Button
                                        onClick={() => handleMaintenanceTaskAction(task, 'start')}
                                        disabled={maintenanceTaskActionLoading[task.id]}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                      >
                                        {maintenanceTaskActionLoading[task.id] ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                          <Play className="h-4 w-4" />
                                        )}
                                        Start
                                      </Button>
                                    )}
                                    
                                    {(maintenanceTaskStatus[task.id] || 'pending') === 'in_progress' && (
                                      <>
                                        <Button
                                          onClick={() => handleMaintenanceTaskAction(task, 'pause')}
                                          disabled={maintenanceTaskActionLoading[task.id]}
                                          className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {maintenanceTaskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Pause className="h-4 w-4" />
                                          )}
                                          Pause
                                        </Button>
                                        <Button
                                          onClick={() => handleMaintenanceTaskAction(task, 'complete')}
                                          disabled={maintenanceTaskActionLoading[task.id]}
                                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {maintenanceTaskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <CheckCircle className="h-4 w-4" />
                                          )}
                                          Complete
                                        </Button>
                                      </>
                                    )}

                                    {(maintenanceTaskStatus[task.id] || 'pending') === 'paused' && (
                                      <>
                                        <Button
                                          onClick={() => handleMaintenanceTaskAction(task, 'resume')}
                                          disabled={maintenanceTaskActionLoading[task.id]}
                                          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {maintenanceTaskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Play className="h-4 w-4" />
                                          )}
                                          Resume
                                        </Button>
                                        <Button
                                          onClick={() => handleMaintenanceTaskAction(task, 'complete')}
                                          disabled={maintenanceTaskActionLoading[task.id]}
                                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                        >
                                          {maintenanceTaskActionLoading[task.id] ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <CheckCircle className="h-4 w-4" />
                                          )}
                                          Complete
                                        </Button>
                                      </>
                                    )}

                                    {(maintenanceTaskStatus[task.id] || 'pending') === 'completed' && (
                                      <Button
                                        onClick={() => handleMaintenanceTaskAction(task, 'start')}
                                        disabled={maintenanceTaskActionLoading[task.id]}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
                                      >
                                        {maintenanceTaskActionLoading[task.id] ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                          <RotateCcw className="h-4 w-4" />
                                        )}
                                        Restart
                                      </Button>
                                    )}

                                    <Button
                                      onClick={() => handleTaskPhoto(task)}
                                      variant="outline"
                                      className="border-gray-300 text-gray-700 hover:bg-gray-100 px-4 py-2 rounded-lg flex items-center gap-2"
                                    >
                                      <Camera className="h-4 w-4" />
                                      Photo
                                    </Button>
                                  </div>

                                  {/* Notes Section */}
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <textarea
                                      placeholder="Add notes for this task..."
                                      className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                      rows={3}
                                    />
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <div className="text-center py-8 text-muted-foreground">
                            <p>No maintenance tasks assigned to you for this project.</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="documents" className="space-y-6">
                    <ProjectFileUpload
                      projectId={projectId}
                      stageId={activeStageData.id}
                      existingFiles={projectFiles}
                      onFileUploaded={(file) => {
                        setProjectFiles(prev => [file, ...prev])
                      }}
                      onFileDeleted={(fileId) => {
                        setProjectFiles(prev => prev.filter(f => f.id !== fileId))
                      }}
                    />
                  </TabsContent>

                  <TabsContent value="activities" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Recent Activities</CardTitle>
                        <CardDescription>
                          Latest project activities
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {activities.length > 0 ? (
                          <div className="space-y-4">
                            {activities.slice(0, 10).map((activity) => (
                              <div key={activity.id} className="flex items-start gap-3 p-3 border rounded-lg">
                                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                                  <Activity className="h-4 w-4 text-blue-600" />
                                </div>
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{activity.description}</p>
                                  <p className="text-xs text-gray-500">
                                    {activity.user.firstName} {activity.user.lastName} • {formatDate(activity.createdAt)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-8 text-muted-foreground">
                            <p>No activities found.</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              ) : (
                <Card>
                  <CardContent className="text-center py-8">
                    <div className="text-gray-500">
                      <User className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                      <h3 className="text-lg font-medium mb-2">Select a Stage</h3>
                      <p className="text-sm">
                        Choose a workflow stage from the left panel to view its details and tasks.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Task Management Dialog */}
        <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5" />
                Task Photos & Files
              </DialogTitle>
              <DialogDescription>
                Upload photos and files for this task
              </DialogDescription>
            </DialogHeader>

            {selectedTask && (
              <div className="space-y-6">
                {/* Task Info */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <h3 className="font-semibold text-lg">{selectedTask.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">{selectedTask.description}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className={`${
                      selectedTask.status === 'completed' ? 'bg-green-100 text-green-800' :
                      selectedTask.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                      selectedTask.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    } px-2 py-1 rounded-full text-xs`}>
                      {selectedTask.status === 'completed' ? 'Completed' :
                       selectedTask.status === 'in_progress' ? 'In Progress' :
                       selectedTask.status === 'paused' ? 'Paused' :
                       'Not Started'}
                    </Badge>
                  </div>
                </div>

                {/* File Upload */}
                <div>
                  <Label className="text-sm font-medium">Upload Photos & Files</Label>
                  <div className="mt-2">
                    <input
                      type="file"
                      id="taskFileUpload"
                      multiple
                      onChange={(e) => {
                        const files = e.target.files
                        if (files) {
                          Array.from(files).forEach(file => {
                            handleFileUpload(file)
                          })
                        }
                      }}
                      className="hidden"
                      accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar"
                    />
                    <Button
                      variant="outline"
                      onClick={() => document.getElementById('taskFileUpload')?.click()}
                      disabled={fileUploadLoading}
                      className="w-full"
                    >
                      {fileUploadLoading ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4 mr-2" />
                      )}
                      Upload Photos & Files
                    </Button>
                  </div>
                </div>

                {/* Task Files */}
                {taskFiles.length > 0 && (
                  <div>
                    <Label className="text-sm font-medium">Task Files</Label>
                    <div className="mt-2 space-y-2">
                      {taskFiles.map((file) => (
                        <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-gray-400" />
                            <div>
                              <span className="text-sm font-medium">{file.fileName}</span>
                              <div className="text-xs text-gray-500">
                                {(file.fileSize / 1024).toFixed(1)} KB
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => window.open(file.filePath, '_blank')}
                              className="h-8 w-8 p-0"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const link = document.createElement('a')
                                link.href = file.filePath
                                link.download = file.fileName
                                link.click()
                              }}
                              className="h-8 w-8 p-0"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {taskFiles.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <Camera className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                    <p>No files uploaded yet</p>
                    <p className="text-sm">Upload photos and files to document your work</p>
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowTaskDialog(false)}
              >
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </div>
  )
}
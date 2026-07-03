'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { useSidebar } from '@/components/ui/sidebar'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { toast } from 'sonner'
import { useFormatting } from '@/lib/hooks/use-formatting'
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Play,
  Phone,
  Mail,
  FileText,
  CheckCircle2,
  Circle,
  AlertCircle,
  Plus,
  Trash2,
  Activity,
  Pause,
  RotateCcw,
  Eye,
  Users,
  Download,
  Edit,
  ArrowLeft,
  Loader2,
  Upload
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import api from '@/lib/axios'
import { DiagramViewer } from '@/components/projects/DiagramViewer'
import { DiagramFileUpload } from '@/components/projects/DiagramFileUpload'
import { ProcurementManagement } from '@/components/procurement/procurement-management'
import { HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants'
import {
  formatToPrecision,
  CalculationType
} from '@/lib/constants/decimal-precision'
import {
  createTaskSchema,
  updateTaskSchema
} from '@/lib/validations/task.validation'
import { ZodError } from 'zod'
import { usePreferences } from '@/lib/contexts/preferences-context'
import { useProjectUnitSystem } from '@/hooks/use-project-unit-system'
import { convertStoredAreaToDisplay } from '@/lib/utils/unit-conversion-helpers'
import { getAreaUnitLabel } from '@/lib/utils/unit-utils'
import { UnitSystem } from '@/lib/constants/preferences'
import { OverallResultsWidget, type OverallResultsData } from '@/app/(admin)/premium-calculator/space/components'
import { calculateOverallResults } from '@/app/(admin)/premium-calculator/space/utils'
import { PipeRecommendationView } from '@/components/projects/PipeRecommendationView'
import { AddUserModal } from '@/components/common/AddUserModal'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'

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
  landmark?: string
  latitude?: number
  longitude?: number
  locationRadius?: number
  budget?: number
  currency?: string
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
}

interface WorkflowStage {
  id: string
  title: string
  name: string
  description?: string
  status: string
  progress: number
  order: number
  estimatedDuration?: number
  actualDuration?: number
  startDate?: string
  endDate?: string
  deliverables?: string[]
  notes?: string
  tasks: WorkflowTask[]
  assignments?: WorkflowStageAssignment[]
  creator: {
    id: string
    firstName: string
    lastName: string
  }
  hvacCalculations?: Array<{
    id: string
    spaceName: string
    sizeSqrft: number
    sizeCuft: number
    rev?: string | null
    createdAt: string
    spaceOutput: any
  }>
  ductCalculations?: Array<{
    id: string
    productName: string
    unit: string
    createdAt: string
    ductData: any
  }>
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

interface WorkflowTask {
  id: string
  title: string
  name: string
  description?: string
  status: string
  priority: string
  order: number
  dueDate?: string
  completedDate?: string
  assignedUser?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  creator: {
    id: string
    firstName: string
    lastName: string
  }
}

interface ActivityLog {
  id: string
  action: string
  description?: string
  metadata?: any
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

interface TeamMember {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  phone?: string
  isActive: boolean
}

const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  blocked: 'bg-red-100 text-red-800'
}

const priorityColors = {
  low: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800'
}

const StatusIcon = ({
  status,
  isLocked = false
}: {
  status: string
  isLocked?: boolean
}) => {
  if (isLocked) {
    return <AlertCircle className='h-4 w-4 text-gray-400' />
  }

  switch (status) {
    case 'completed':
      return <CheckCircle2 className='h-4 w-4 text-green-600' />
    case 'in_progress':
      return <Clock className='h-4 w-4 text-blue-600' />
    case 'blocked':
      return <AlertCircle className='h-4 w-4 text-red-600' />
    case 'pending':
      return <Circle className='h-4 w-4 text-blue-500' />
    default:
      return <Circle className='h-4 w-4 text-gray-400' />
  }
}

export default function ProjectDetailsPage() {
  const params = useParams()
  const projectId = params.id as string
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const { formatCurrency, formatCurrencyFor, formatDate } = useFormatting()
  const { setOpen } = useSidebar()
  const { preferences } = usePreferences()
  const { unitSystem, isLoading: isUnitLoading } = useProjectUnitSystem(projectId)

  const [project, setProject] = useState<Project | null>(null)
  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [activeStage, setActiveStage] = useState<string>('')
  const [selectedTasks, setSelectedTasks] = useState<string[]>([])
  const [bulkUpdating, setBulkUpdating] = useState(false)
  const [activeTab, setActiveTab] = useState('details')
  const [bulkStatus, setBulkStatus] = useState('')
  const [stageUpdating, setStageUpdating] = useState(false)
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
  const [taskUpdating, setTaskUpdating] = useState<{
    [taskId: string]: boolean
  }>({})
  const [deletingProduct, setDeletingProduct] = useState<{
    [key: string]: boolean
  }>({})

  const [showDocuments, setShowDocuments] = useState(false)
  const [showAssignTeam, setShowAssignTeam] = useState(false)

  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false)
  const [isNotesDialogOpen, setIsNotesDialogOpen] = useState(false)
  const [stageNotes, setStageNotes] = useState('')
  const [selectedTeamMember, setSelectedTeamMember] = useState('')
  const [assignmentNotes, setAssignmentNotes] = useState('')
  // const [showTourModal, setShowTourModal] = useState(false)

  // Ref to prevent multiple simultaneous completion checks
  const isCheckingCompletion = useRef(false)


  const [showEditTask, setShowEditTask] = useState(false)
  const [editingTask, setEditingTask] = useState<WorkflowTask | null>(
    null
  ) as any
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]) // All users for dropdowns
  const [isAddAssigneeOpen, setIsAddAssigneeOpen] = useState(false)
  const [deleteTaskConfirm, setDeleteTaskConfirm] = useState<{ open: boolean; taskId: string | null }>({ open: false, taskId: null })
  const [isDeletingTask, setIsDeletingTask] = useState(false)
  const [assignedTeamMembers, setAssignedTeamMembers] = useState<TeamMember[]>([]) // Assigned team members for Team tab

  const [stageAssignments, setStageAssignments] = useState<
    WorkflowStageAssignment[]
  >([])
  const [taxConfig, setTaxConfig] = useState<any>(null)
  const [hvacLoading, setHvacLoading] = useState(false)
  const [hvacSummary, setHvacSummary] = useState<{
    count: number
    totalArea?: number
    summerTR?: number
    winterTR?: number
    monsoonTR?: number
    overallResults?: OverallResultsData
  } | null>(null)
  const [assigningTeam, setAssigningTeam] = useState(false)
  const [showHvacSummary, setShowHvacSummary] = useState(false)
  const [hvacCalculationsCompleted, setHvacCalculationsCompleted] =
    useState(false)
  const [showDuctSummary, setShowDuctSummary] = useState(false)
  const [showProductModal, setShowProductModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    assigneeId: 'unassigned'
  }) as any

  const [taskValidationErrors, setTaskValidationErrors] = useState<
    Record<string, string>
  >({})
  const [isCreatingTask, setIsCreatingTask] = useState(false)

  // Reset task form function
  const resetTaskForm = () => {
    setNewTask({
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      assigneeId: 'unassigned'
    })
    setTaskValidationErrors({})
    setIsCreatingTask(false)
  }

  // Reset notes form function
  const resetNotesForm = () => {
    setStageNotes('')
  }

  // Reset team assignment form function
  const resetTeamAssignmentForm = () => {
    setSelectedTeamMember('')
    setAssignmentNotes('')
  }

  // Reset edit task form function
  const resetEditTaskForm = () => {
    setEditTaskValidationErrors({})
    setIsUpdatingTask(false)
    setEditingTask(null)
  }
  const [editTaskValidationErrors, setEditTaskValidationErrors] = useState<
    Record<string, string>
  >({})
  const [isUpdatingTask, setIsUpdatingTask] = useState(false)

  // Helper function to get field error
  const getTaskFieldError = (field: string) => {
    return taskValidationErrors[field]
  }

  // Helper function to clear field error
  const clearTaskFieldError = (field: string) => {
    if (taskValidationErrors[field]) {
      const newErrors = { ...taskValidationErrors }
      delete newErrors[field]
      setTaskValidationErrors(newErrors)
    }
  }

  // Helper function to get edit task field error
  const getEditTaskFieldError = (field: string) => {
    return editTaskValidationErrors[field]
  }

  // Helper function to clear edit task field error
  const clearEditTaskFieldError = (field: string) => {
    if (editTaskValidationErrors[field]) {
      const newErrors = { ...editTaskValidationErrors }
      delete newErrors[field]
      setEditTaskValidationErrors(newErrors)
    }
  }

  // Get Diagram stage ID
  const getDiagramStageId = () => {
    const diagramStage = project?.workflowStages?.find(
      stage => stage.name === 'Diagram'
    )
    return diagramStage?.id || ''
  }

  // Permission checking functions
  const isAdmin = () => {
    return ['admin', 'super_admin', 'hr_admin'].includes(user?.role || '')
  }

  const isUserAssignedToStage = (stageId: string) => {
    if (isAdmin()) return true
    if (!user?.id) return false

    const stage = project?.workflowStages?.find(s => s.id === stageId)
    return (
      stage?.assignments?.some(assignment => assignment.userId === user.id) ||
      false
    )
  }

  const isUserAssignedToProject = () => {
    if (isAdmin()) return true
    if (!user?.id || !project) return false

    // Manager role always has access
    if (user.role === 'manager') return true

    // Check if user is the project creator
    if (project.creator?.id === user.id) return true

    // Check if user is the project manager
    if (project.projectManager?.id === user.id) return true

    // Check if user is assigned to any stage in the project
    const hasAssignment =
      project.workflowStages?.some(stage =>
        stage.assignments?.some(assignment => assignment.userId === user.id)
      ) || false

    return hasAssignment
  }

  const canUserAccessStage = (stage: WorkflowStage) => {
    if (isAdmin()) return true
    // Project creator and project manager have full access to all stages
    if (
      (user?.id && project?.creator?.id === user.id) ||
      (user?.id && project?.projectManager?.id === user.id)
    ) return true
    return isUserAssignedToStage(stage.id)
  }

  const getFilteredStages = () => {
    if (isAdmin()) {
      return project?.workflowStages || []
    }

    // Project creator or assigned project manager can see all stages
    if (
      (user?.id && project?.creator?.id === user.id) ||
      (user?.id && project?.projectManager?.id === user.id)
    ) {
      return project?.workflowStages || []
    }

    // For other non-admin users, only show stages explicitly assigned to them
    const assignedStages =
      project?.workflowStages?.filter(stage =>
        stage.assignments?.some(assignment => assignment.userId === user?.id)
      ) || []

    return assignedStages
  }

  useEffect(() => {
    api.get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then(r => { if (r.data.success) setTaxConfig(r.data.data) })
      .catch(() => {})
    fetchProject()
    fetchActivities()
    fetchAssignedProjectTeamMembers()
    fetchTeamMembers()
    // Restore active tab from session storage
    try {
      if (typeof window !== 'undefined') {
        const savedTab = sessionStorage.getItem(`activeTab:${projectId}`)
        if (savedTab) {
          setActiveTab(savedTab)
        }
      }
    } catch { }
  }, [projectId])

  // Check if user has access to this project
  useEffect(() => {
    if (project && !isUserAssignedToProject()) {
      toast.error("You don't have access to this project")
      router.push('/projects')
    }
  }, [project, user])

  // Fetch stage assignments when active stage changes
  useEffect(() => {
    if (activeStage) {
      fetchStageAssignments(activeStage)
    }
  }, [activeStage])

  // Auto-minimize sidebar when entering the "stages" tab (once per visit),
  // but allow the user to manually open/close it afterwards.
  const hasAutoClosedSidebarRef = useRef(false)

  useEffect(() => {
    if (activeTab === 'stages') {
      if (!hasAutoClosedSidebarRef.current) {
        setOpen(false)
        hasAutoClosedSidebarRef.current = true
      }
      // Don't force any state after initial close - let user control it
    } else {
      // Leaving stages: reset flag but don't force sidebar state
      hasAutoClosedSidebarRef.current = false
      // Let the sidebar maintain its current state or user preference
    }
  }, [activeTab, setOpen])

  // Reset selected tasks when active stage changes
  useEffect(() => {
    setSelectedTasks([])
  }, [activeStage])

  // Check if tour was shown before (global tracking for all projects)
  // useEffect(() => {
  //   if (typeof window === 'undefined') return

  //   const tourShown = localStorage.getItem('project-tour-shown')
  //   if (!tourShown && project && activeStage && activeTab === 'stages') {
  //     // Small delay to ensure page is fully loaded
  //     const timer = setTimeout(() => {
  //       setShowTourModal(true)
  //     }, 500)
  //     return () => clearTimeout(timer)
  //   }
  // }, [project, activeStage, activeTab])

  // Initialize driver.js tour
  useEffect(() => {
    if (!project || !activeStage) return



    const steps = [
      {
        element: '#stage-list',
        popover: {
          title: '📋 Project Stages',
          description: 'Here you can see all project stages. Click on any stage to view its details. All stages are now always enabled.',
          side: 'right' as const,
          align: 'start' as const
        }
      },
      {
        element: '#active-stage-content',
        popover: {
          title: '📊 Stage Details',
          description: 'Here you can see the selected stage details, progress, tasks, and deliverables.',
          side: 'left' as const,
          align: 'start' as const
        }
      },
      {
        element: '#notes-button',
        popover: {
          title: '📝 Stage Notes',
          description: 'Use the Notes button to add or edit comments/notes for this stage.',
          side: 'top' as const,
          align: 'center' as const
        }
      },
      {
        element: '#add-task-button',
        popover: {
          title: '➕ Add Task',
          description: 'Click here to create a new task for this stage. Tasks help track individual work items.',
          side: 'left' as const,
          align: 'center' as const
        }
      },
      {
        element: '#stage-actions',
        popover: {
          title: '⚡ Stage Actions',
          description: 'Use these actions to start, pause, or complete the stage. You can manage the stage lifecycle from here.',
          side: 'top' as const,
          align: 'center' as const
        }
      }
    ]

    // Filter steps to only include elements that exist and are visible
    const validSteps = steps.filter(step => {
      const element = document.querySelector(step.element)
      if (!element) {
        console.warn(`Tour step element not found: ${step.element}`)
        return false
      }

      // For active-stage-content, check if it has content (activeStageData exists)
      if (step.element === '#active-stage-content') {
        const hasContent = element.children.length > 0 || (element.textContent && element.textContent.trim().length > 0)
        if (!hasContent) {
          console.warn(`Tour step element has no content: ${step.element} - Make sure a stage is selected`)
          return false
        }
      }

      // Check if element is visible
      const rect = element.getBoundingClientRect()
      const computedStyle = window.getComputedStyle(element)
      const isVisible = rect.width > 0 && rect.height > 0 &&
        computedStyle.display !== 'none' &&
        computedStyle.visibility !== 'hidden' &&
        computedStyle.opacity !== '0'

      if (!isVisible) {
        console.warn(`Tour step element not visible: ${step.element}`)
      }

      return isVisible
    })

    if (validSteps.length === 0) {
      console.warn('No valid tour steps found')
      return
    }





    return () => {
    }
  }, [project, activeStage])

  // Fetch HVAC summary from task description when Heat Load stage is active
  useEffect(() => {
    // Guard against race conditions: if effect re-runs before async is done, cancel the old run
    let isCurrent = true

    const loadHvac = async () => {
      // Don't run until project is loaded — avoids resetting to null on initial render
      if (!project) return

      try {
        const stage = getActiveStageData()
        const isHeatLoadStage =
          stage?.name === 'Heat Load Calculation' ||
          stage?.title === 'Heat Load Calculation' ||
          stage?.name === 'Pipe Recommendation' ||
          stage?.title === 'Pipe Recommendation' ||
          stage?.order === 2
        if (!isHeatLoadStage) {
          if (isCurrent) {
            setHvacSummary(null)
            setHvacCalculationsCompleted(false)
          }
          return
        }
        if (isCurrent) setHvacLoading(true)

        // Check if HVAC calculations are completed
        const hvacCompleted = await checkHvacCalculationsCompleted(
          stage?.id || ''
        )
        if (!isCurrent) return
        setHvacCalculationsCompleted(hvacCompleted)

        // Step 1: Always fetch fresh from HVAC calculations API — reliable regardless of stage navigation
        let resolvedOverall: OverallResultsData | null = null
        if (projectId) {
          try {
            const calcResp = await api.get(`/api/hvac-calculations?projectId=${projectId}&limit=200`)
            if (!isCurrent) return
            const calcs: any[] = calcResp.data?.data?.calculations || []
            if (calcs.length > 0) {
              resolvedOverall = calculateOverallResults(calcs, projectId)
            }
          } catch {
            // fall through to task-based lookup
          }
        }

        // Step 2: If API fetch didn't yield overallResults, try task.hvacSummary as fallback
        if (!resolvedOverall) {
          const heatLoadStage = project?.workflowStages.find(s =>
            s.name === 'Heat Load Calculation' || s.title === 'Heat Load Calculation'
          )
          const execTask = heatLoadStage?.tasks?.find(
            (t: any) => t.title?.includes('Execution') || t.name?.includes('Execution')
          ) as any
          if (execTask?.hvacSummary && typeof execTask.hvacSummary === 'object') {
            resolvedOverall = execTask.hvacSummary.overallResults ?? null
          } else if (execTask?.description) {
            const match = execTask.description.match(/\[HVAC_SUMMARY\] ([\s\S]*)$/)
            if (match?.[1]) {
              try { resolvedOverall = JSON.parse(match[1])?.overallResults ?? null } catch { /* ignore */ }
            }
          }
        }

        if (!isCurrent) return

        if (resolvedOverall) {
          setHvacSummary({
            count: resolvedOverall.totalSpaces || 0,
            totalArea: typeof resolvedOverall.totalArea === 'number' ? resolvedOverall.totalArea : undefined,
            summerTR: typeof resolvedOverall.summer?.totalCoolingLoad === 'number' ? resolvedOverall.summer.totalCoolingLoad : undefined,
            monsoonTR: typeof resolvedOverall.monsoon?.totalCoolingLoad === 'number' ? resolvedOverall.monsoon.totalCoolingLoad : undefined,
            winterTR: typeof resolvedOverall.winter?.totalCoolingLoad === 'number' ? resolvedOverall.winter.totalCoolingLoad : undefined,
            overallResults: resolvedOverall,
          })
        } else {
          if (isCurrent) setHvacSummary(null)
        }
      } catch {
        if (isCurrent) {
          setHvacSummary(null)
          setHvacCalculationsCompleted(false)
        }
      } finally {
        if (isCurrent) setHvacLoading(false)
      }
    }

    loadHvac()

    // Cancel any in-flight async work if deps change before it completes
    return () => { isCurrent = false }
  }, [activeStage, projectId, project])

  // Helper function to convert stage title to URL slug
  const stageTitleToSlug = (title: string): string => {
    return title
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }

  // Persist and restore last selected stage per project
  const setActiveStagePersist = (stageId: string) => {
    setActiveStage(stageId)
    // Reset selected tasks when switching stages
    setSelectedTasks([])
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(`activeStage:${projectId}`, stageId)
      }
    } catch { }

    // Update URL with stage parameter
    const stage = project?.workflowStages?.find(s => s.id === stageId)
    if (stage) {
      const stageSlug = stageTitleToSlug(stage.title || stage.name || '')
      const newSearchParams = new URLSearchParams(searchParams.toString())
      newSearchParams.set('tab', 'stages')
      newSearchParams.set('stage', stageSlug)
      router.replace(
        `/projects/${projectId}?${newSearchParams.toString()}`,
        { scroll: false }
      )
    }
  }

  // Persist and restore last selected tab per project
  const setActiveTabPersist = (tabValue: string) => {
    setActiveTab(tabValue)
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(`activeTab:${projectId}`, tabValue)
      }
    } catch { }

    // Update URL with tab parameter
    const newSearchParams = new URLSearchParams(searchParams.toString())
    if (tabValue === 'stages' && activeStage) {
      // If switching to stages tab and we have an active stage, include stage in URL
      const stage = project?.workflowStages?.find(s => s.id === activeStage)
      if (stage) {
        const stageSlug = stageTitleToSlug(stage.title || stage.name || '')
        newSearchParams.set('tab', 'stages')
        newSearchParams.set('stage', stageSlug)
      } else {
        newSearchParams.set('tab', 'stages')
        newSearchParams.delete('stage')
      }
    } else {
      newSearchParams.set('tab', tabValue)
      if (tabValue !== 'stages') {
        newSearchParams.delete('stage')
      }
    }
    router.replace(
      `/projects/${projectId}?${newSearchParams.toString()}`,
      { scroll: false }
    )
  }

  const fetchProject = async () => {
    try {
      const response = await api.get(`/api/projects/${projectId}`)
      const data = response.data

      if (data.success) {
        // Parse deliverables from JSON string to array
        const projectData = {
          ...data.data,
          workflowStages:
            data.data.workflowStages?.map((stage: any) => ({
              ...stage,
              deliverables: stage.deliverables
                ? (() => {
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
                    console.warn(
                      'Failed to parse deliverables:',
                      stage.deliverables,
                      error
                    )
                    // If JSON parsing fails, treat it as a single item array
                    return [stage.deliverables]
                  }
                })()
                : []
            })) || []
        }
        setProject(projectData)
        const stages = projectData.workflowStages || []
        let desired = ''
        try {
          if (typeof window !== 'undefined') {
            desired = sessionStorage.getItem(`activeStage:${projectId}`) || ''
          }
        } catch { }
        const exists = stages.some((s: any) => s.id === desired)

        // Handle URL query parameters
        const urlTab = searchParams.get('tab')
        const urlStage = searchParams.get('stage')
        // const urlTaskId = searchParams.get('taskId')

        if (urlTab === 'stages' && urlStage) {
          // Find stage by matching slug from title or name
          const stageBySlug = stages.find((s: any) => {
            const stageTitle = s.title || s.name || ''
            const stageSlug = stageTitleToSlug(stageTitle)
            return stageSlug === urlStage.toLowerCase().trim()
          })
          if (stageBySlug) {
            setActiveTabPersist('stages')
            setActiveStagePersist(stageBySlug.id)
            return
          }
        }

        // Handle taskId - find the stage that contains this task and set it active
        // if (urlTaskId && urlTab === 'stages') {
        //   const stageContainingTask = stages.find((stage: any) =>
        //     stage.tasks?.some((task: any) => task.id === urlTaskId)
        //   )
        //   if (stageContainingTask) {
        //     setActiveTabPersist('stages')
        //     setActiveStagePersist(stageContainingTask.id)
        //     // Clear the taskId from URL after setting active stage
        //     const newSearchParams = new URLSearchParams(searchParams.toString())
        //     newSearchParams.delete('taskId')
        //     router.replace(`/dashboard/projects/${projectId}?${newSearchParams.toString()}`, { scroll: false })
        //   }
        // }

        if (!activeStage && stages.length > 0) {
          setActiveStagePersist(exists ? desired : stages[0].id)
        } else if (activeStage && !exists && stages.length > 0) {
          setActiveStagePersist(stages[0].id)
        }
      } else {
        toast.error(data.error || 'Failed to fetch project')
      }
    } catch (error) {
      console.error('Error fetching project:', error)
      toast.error('Failed to fetch project')
    } finally {
      setLoading(false)
    }
  }

  const fetchActivities = async () => {
    try {
      const response = await api.get(
        `/api/workflow/activities?projectId=${projectId}&limit=20`
      )
      const data = response.data

      if (data.success) {
        setActivities(data.data.activities)
      }
    } catch (error) {
      console.error('Error fetching activities:', error)
    }
  }

  const fetchTeamMembers = async () => {
    try {
      const response = await api.get('/api/users/all')
      const data = response.data

      if (data.success) {
        setTeamMembers(data.data)
      }
    } catch (error) {
      console.error('Error fetching team members:', error)
    }
  }


  const fetchAssignedProjectTeamMembers = async () => {
    try {
      const response = await api.get(`/api/projects/${projectId}/team-members`)
      const data = response.data

      if (data.success) {
        setAssignedTeamMembers(data.data)
      }
    } catch (error) {
      console.error('Error fetching team members:', error)
    }
  }

  const fetchStageAssignments = async (stageId: string) => {
    try {
      const response = await api.get(
        `/api/projects/stages/${stageId}/assignments`
      )
      const data = response.data

      if (data.success) {
        setStageAssignments(data.data)
      }
    } catch (error) {
      console.error('Error fetching stage assignments:', error)
    }
  }

  const assignUserToStage = async (
    stageId: string,
    userId: string,
    role: string = 'member',
    notes?: string
  ) => {
    const response = await api.post(
      `/api/projects/stages/${stageId}/assignments`,
      {
        userId,
        role,
        notes
      }
    )

    if (response.data.success) {
      toast.success('User assigned to stage successfully')
      fetchStageAssignments(stageId)
      fetchProject() // Refresh project data
    } else {
      throw new Error(response.data.error || 'Failed to assign user')
    }
  }

  const removeUserFromStage = async (stageId: string, userId: string) => {
    try {
      const response = await api.delete(
        `/api/projects/stages/${stageId}/assignments?userId=${userId}`
      )

      if (response.data.success) {
        toast.success('User removed from stage successfully')
        fetchStageAssignments(stageId)
        fetchProject() // Refresh project data
        // Refresh assigned team members list to reflect the removal
        await fetchAssignedProjectTeamMembers()
      } else {
        toast.error(response.data.error || 'Failed to remove user')
      }
    } catch (error: any) {
      console.error('Error removing user from stage:', error)
      toast.error(error.response?.data?.error || 'Failed to remove user')
    }
  }

  const handleTaskSelection = (taskId: string, checked: boolean) => {
    if (checked) {
      setSelectedTasks([...selectedTasks, taskId])
    } else {
      setSelectedTasks(selectedTasks.filter(id => id !== taskId))
    }
  }

  const handleBulkStatusUpdate = async (status: string) => {
    if (selectedTasks.length === 0) {
      // toast.error("Please select tasks to update")
      toast.error('Please select tasks to update')
      return
    }

    setBulkUpdating(true)
    try {
      const response = await api.post('/api/workflow/tasks/bulk-status', {
        taskIds: selectedTasks,
        status: status
      })

      const data = response.data

      if (data.success) {
        toast.success(data.message || 'Tasks updated successfully')
        await updateStageProgress()
        await fetchProject()
        setSelectedTasks([])
      } else {
        toast.error(data.error || 'Failed to update tasks')
      }
    } catch (error) {
      console.error('Error updating tasks:', error)
      toast.error('Failed to update tasks')
    } finally {
      setBulkUpdating(false)
    }
  }

  // Update current stage progress based on completed task ratio
  const updateStageProgress = async () => {
    try {
      const refreshed = await api.get(`/api/projects/${projectId}`)
      if (!refreshed.data?.success) return
      const updatedProject = {
        ...refreshed.data.data,
        workflowStages:
          refreshed.data.data.workflowStages?.map((stage: any) => ({
            ...stage,
            deliverables: stage.deliverables
              ? JSON.parse(stage.deliverables)
              : []
          })) || []
      } as Project
      const stage = updatedProject.workflowStages.find(
        s => s.id === activeStage
      )
      if (!stage) return
      const total = stage.tasks?.length || 0
      if (total === 0) return
      const completed = stage.tasks.filter(t => t.status === 'completed').length
      const progress = Math.round((completed / total) * 100)
      await api.post(`/api/workflow/stages/${stage.id}`, { progress })

      // Check if project should be marked as completed
      await checkAndUpdateProjectCompletion(updatedProject)
    } catch (e) {
      // ignore
    }
  }

  // Check if all stages are completed and update project status
  const checkAndUpdateProjectCompletion = async (updatedProject: Project) => {
    // Prevent multiple simultaneous calls
    if (isCheckingCompletion.current) {
      return
    }

    try {
      const allStages = updatedProject.workflowStages || []
      if (allStages.length === 0) return

      // Check if all stages have 100% progress and are completed
      const allStagesCompleted = allStages.every(
        stage => stage.progress === 100 && stage.status === 'completed'
      )

      if (allStagesCompleted && updatedProject.status !== 'completed') {
        // Set flag to prevent duplicate calls
        isCheckingCompletion.current = true

        // Update project status to completed
        const response = await api.post(
          `/api/projects/${updatedProject.id}/status`,
          {
            status: 'completed',
            endDate: new Date().toISOString()
          }
        )

        if (response.data.success) {
          toast.success(
            'Project Completed! 🎉 All stages have been completed. Project status updated to completed.'
          )
          // Refresh project data to show updated status
          await fetchProject()
        }

        // Reset flag after completion
        isCheckingCompletion.current = false
      }
    } catch (error) {
      console.error('Error updating project completion status:', error)
      // Reset flag on error
      isCheckingCompletion.current = false
      // Don't show error toast for this, as it's not critical
    }
  }

  // Check if HVAC calculations are completed for Heat Load Calculation stage
  const checkHvacCalculationsCompleted = async (
    stageId: string
  ): Promise<boolean> => {
    try {
      const stage = project?.workflowStages.find(s => s.id === stageId)
      if (!stage) return false

      // Check if this is a Heat Load Calculation stage or Pipe Recommendation stage
      const isHeatLoadStage =
        stage.name === 'Heat Load Calculation' ||
        stage.title === 'Heat Load Calculation' ||
        stage.name === 'Pipe Recommendation' ||
        stage.title === 'Pipe Recommendation' ||
        stage.order === 2

      if (!isHeatLoadStage) return true // Not a Heat Load stage, no validation needed

      // Check if there are any HVAC calculations for this project
      const response = await api.get(
        `/api/hvac-calculations?projectId=${projectId}`
      )
      if (response.data?.success && response.data?.data) {
        const calculations = response.data.data.calculations || []
        return calculations.length > 0 // Return true if there are any HVAC calculations
      }

      return false
    } catch (error) {
      console.error('Error checking HVAC calculations:', error)
      return false
    }
  }

  const handleTaskStatusUpdate = async (task: WorkflowTask, status: string) => {
    // Set loading state for this specific task
    setTaskUpdating(prev => ({ ...prev, [task.id]: true }))

    try {
      if (status === 'completed') {
        const currentStage = getActiveStageData()

        // Check HVAC validation for Heat Load Calculation stage tasks
        // if (currentStage) {
        //   const isHeatLoadStage = (currentStage.name === "Heat Load Calculation") ||
        //     (currentStage.title === "Heat Load Calculation") ||
        //     (currentStage.order === 2)

        //   if (isHeatLoadStage) {
        //     const hvacCompleted = await checkHvacCalculationsCompleted(currentStage.id)
        //     if (!hvacCompleted) {
        //       toast({
        //         title: "Validation Error",
        //         description: "You must complete the HVAC calculation before marking this stage as complete.",
        //         variant: "destructive",
        //       })
        //       return
        //     }
        //   }
        // }

        const priorTaskIds = (currentStage?.tasks || [])
          .filter(t => t.order < task.order && t.status !== 'completed')
          .map(t => t.id)

        const taskIdsToComplete = [...priorTaskIds, task.id]

        if (taskIdsToComplete.length > 0) {
          const bulkRes = await api.post('/api/workflow/tasks/bulk-status', {
            taskIds: taskIdsToComplete,
            status: 'completed'
          })
          const bulkData = bulkRes.data
          if (!bulkData.success) {
            toast.error(bulkData.error || 'Failed to complete previous tasks')
            return
          }
        }
        // Update stage progress and auto-complete stage if all tasks are completed now
        await updateStageProgress()
        try {
          const refreshed = await api.get(`/api/projects/${projectId}`)
          if (refreshed.data?.success) {
            const updatedProject = {
              ...refreshed.data.data,
              workflowStages:
                refreshed.data.data.workflowStages?.map((stage: any) => ({
                  ...stage,
                  deliverables: stage.deliverables
                    ? (() => {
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
                        console.warn(
                          'Failed to parse deliverables:',
                          stage.deliverables,
                          error
                        )
                        // If JSON parsing fails, treat it as a single item array
                        return [stage.deliverables]
                      }
                    })()
                    : []
                })) || []
            } as Project
            const updatedStage = updatedProject.workflowStages.find(
              s => s.id === activeStage
            )
            if (
              updatedStage &&
              areAllStageTasksCompleted(updatedStage) &&
              updatedStage.status !== 'completed'
            ) {
              await handleCompleteStage(updatedStage.id)
            }
          }
        } catch { }
      } else {
        const response = await api.post(
          `/api/workflow/tasks/${task.id}/status`,
          { status }
        )
        const data = response.data
        if (!data.success) {
          toast.error(data.error || 'Failed to update task status')
          return
        }
        await updateStageProgress()
      }

      toast.success('Task status updated successfully')
      fetchProject()
      fetchActivities()
    } catch (error) {
      console.error('Error updating task status:', error)
      toast.error('Failed to update task status')
    } finally {
      // Clear loading state for this specific task
      setTaskUpdating(prev => ({ ...prev, [task.id]: false }))
    }
  }

  const handleCreateTask = async () => {
    try {
      setIsCreatingTask(true)

      // Validate with Zod schema
      const validatedData = createTaskSchema.parse({
        title: newTask.title,
        description: newTask.description || undefined,
        priority: newTask.priority,
        dueDate: newTask.dueDate || undefined,
        assigneeId:
          newTask.assigneeId === 'unassigned' ? '' : newTask.assigneeId,
        stageId: activeStage || '',
        projectId: projectId
      })

      // Clear validation errors if validation passes
      setTaskValidationErrors({})

      const response = await api.post('/api/workflow/tasks', {
        ...validatedData,
        stageId: activeStage,
        assigneeId: validatedData.assigneeId || null
      })

      const data = response.data

      if (data.success) {
        toast.success('Task created successfully')
        setIsTaskDialogOpen(false)
        resetTaskForm()
        fetchProject()
        fetchActivities()
      } else {
        toast.error(data.error || 'Failed to create task')
      }
    } catch (error: any) {
      if (error instanceof ZodError) {
        const fieldErrors: Record<string, string> = {}
        const issues = Array.isArray(error.issues) ? error.issues : []
        issues.forEach((err: any) => {
          const field = err.path.join('.')
          fieldErrors[field] = err.message
        })
        setTaskValidationErrors(fieldErrors)
      } else {
        toast.error('Failed to create task')
      }
    } finally {
      setIsCreatingTask(false)
    }
  }

  const handleUpdateTask = async () => {
    try {
      setIsUpdatingTask(true)

      // Validate with Zod schema - use the same data sources as the form
      const validatedData = updateTaskSchema.parse({
        title: newTask.title,
        description: newTask.description || undefined,
        priority: editingTask?.priority || newTask.priority,
        dueDate: newTask.dueDate || undefined,
        assigneeId:
          !editingTask?.assigneeId || editingTask.assigneeId === 'unassigned'
            ? ''
            : editingTask.assigneeId,
        status: editingTask?.status || undefined
      })

      // Clear validation errors if validation passes
      setEditTaskValidationErrors({})

      const response = await api.post(
        `/api/workflow/tasks/${editingTask.id}/update`,
        {
          ...validatedData,
          assigneeId: validatedData.assigneeId || null
        }
      )

      const data = response.data

      if (data.success) {
        toast.success('Task updated successfully')
        setShowEditTask(false)
        setEditingTask(null)
        setNewTask({
          title: '',
          description: '',
          priority: 'medium',
          dueDate: '',
          assigneeId: 'unassigned'
        })
        fetchProject()
        fetchActivities()
      } else {
        toast.error(data.error || 'Failed to update task')
      }
    } catch (error: any) {
      if (error instanceof ZodError) {
        const fieldErrors: Record<string, string> = {}
        const issues = Array.isArray(error.issues) ? error.issues : []
        issues.forEach((err: any) => {
          const field = err.path.join('.')
          fieldErrors[field] = err.message
        })
        setEditTaskValidationErrors(fieldErrors)
      } else {
        toast.error('Failed to update task')
      }
    } finally {
      setIsUpdatingTask(false)
    }
  }

  const handleDeleteProduct = async (
    taskId: string,
    productIndex: number,
    selectedProducts: any[]
  ) => {
    const product = selectedProducts[productIndex]
    const deleteKey = `${taskId}-${productIndex}`

    try {
      setDeletingProduct(prev => ({ ...prev, [deleteKey]: true }))

      // Remove the product at the specified index
      const updatedProducts = selectedProducts.filter(
        (_, index) => index !== productIndex
      )

      // Call API to update the task with the new products array
      const response = await api.post(
        `/api/workflow-tasks/${taskId}/update-products`,
        {
          selectedProducts: updatedProducts
        }
      )

      if (response.data.success) {
        toast.success('Product removed successfully')
        // Refresh project data to update UI
        await fetchProject()
      } else {
        toast.error(response.data.error || 'Failed to remove product')
      }
    } catch (error: any) {
      console.error('Error deleting product:', error)
      toast.error(error.response?.data?.error || 'Failed to remove product')
    } finally {
      setDeletingProduct(prev => {
        const newState = { ...prev }
        delete newState[deleteKey]
        return newState
      })
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!taskId) return
    try {
      setIsDeletingTask(true)
      const response = await api.post(`/api/workflow/tasks/${taskId}/delete`)
      const data = response.data
      if (data.success) {
        toast.success('Task deleted successfully')
        fetchProject()
        fetchActivities()
      } else {
        toast.error(data.error || 'Failed to delete task')
      }
    } catch (error: any) {
      const msg = error?.response?.data?.error || 'Failed to delete task'
      toast.error(msg)
    } finally {
      setIsDeletingTask(false)
    }
  }

  const handleStageStatusUpdate = async (
    stageId: string,
    status: string,
    loadingKey?: keyof typeof stageActionLoading
  ) => {
    try {
      if (loadingKey) {
        console.log(`Setting ${loadingKey} loading to true`)
        setStageActionLoading(prev => ({ ...prev, [loadingKey]: true }))
      } else {
        setStageUpdating(true)
      }

      console.log(
        `Making API call to update stage ${stageId} to status: ${status}`
      )
      const response = await api.post(
        `/api/workflow/stages/${stageId}/status`,
        { status }
      )

      const data = response.data
      console.log('API response:', data)

      if (data.success) {
        toast.success('Stage status updated successfully')
        await fetchProject()
        await fetchActivities()
      } else {
        console.error('API returned error:', data.error)
        toast.error(data.error || 'Failed to update stage status')
      }
    } catch (error: any) {
      console.error('Error updating stage status:', {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
        config: error?.config,
        isAxiosError: error?.isAxiosError,
        code: error?.code
      })
      toast.error(
        error?.response?.data?.error ||
        error?.message ||
        'Failed to update stage status'
      )
    } finally {
      if (loadingKey) {
        console.log(`Setting ${loadingKey} loading to false`)
        setStageActionLoading(prev => ({ ...prev, [loadingKey]: false }))
      } else {
        setStageUpdating(false)
      }
    }
  }

  const calculateOverallProgress = () => {
    if (!project?.workflowStages?.length) return 0
    const totalProgress = project.workflowStages.reduce(
      (sum, stage) => sum + (stage.progress || 0),
      0
    )
    const overallProgress = Math.round(
      totalProgress / project.workflowStages.length
    )

    // Note: Project completion check is handled in fetchProject and updateStageProgress
    // to avoid duplicate calls during render

    return overallProgress
  }

  const getActiveStageData = () => {
    return project?.workflowStages?.find(stage => stage.id === activeStage)
  }

  const isStageUnlocked = (stage: WorkflowStage) => {
    // All stages are always unlocked/enabled
    return true
  }

  const areAllStageTasksCompleted = (stage: WorkflowStage) => {
    const tasks = stage.tasks || []
    if (tasks.length === 0) return false
    return tasks.every(t => t.status === 'completed')
  }

  const getNextStage = (currentStage: WorkflowStage) => {
    if (!project?.workflowStages) return null
    const sortedStages = project.workflowStages.sort(
      (a, b) => (a.order || 0) - (b.order || 0)
    )
    const currentIndex = sortedStages.findIndex(s => s.id === currentStage.id)
    return currentIndex < sortedStages.length - 1
      ? sortedStages[currentIndex + 1]
      : null
  }

  const getNextStageFromProject = (
    currentStage: WorkflowStage,
    projectData: Project
  ) => {
    if (!projectData?.workflowStages) return null
    const sortedStages = projectData.workflowStages.sort(
      (a, b) => (a.order || 0) - (b.order || 0)
    )
    const currentIndex = sortedStages.findIndex(s => s.id === currentStage.id)
    return currentIndex < sortedStages.length - 1
      ? sortedStages[currentIndex + 1]
      : null
  }

  const getStageStatus = (stage: WorkflowStage) => {
    const isCompleted = stage.status === 'completed'
    const isInProgress = stage.status === 'in_progress'
    const isPending = stage.status === 'pending'

    if (isCompleted) return 'completed'
    if (isInProgress) return 'in_progress'
    if (isPending) return 'available'
    return 'available' // Always return available instead of locked
  }

  // Debug function to check workflow progression
  const debugWorkflowProgression = () => {
    if (!project?.workflowStages) return

    console.log('=== WORKFLOW PROGRESSION DEBUG ===')
    const sortedStages = project.workflowStages.sort(
      (a, b) => (a.order || 0) - (b.order || 0)
    )

    sortedStages.forEach((stage, index) => {
      const status = getStageStatus(stage)
      console.log(`${index + 1}. ${stage.title} (Order: ${stage.order})`, {
        status: stage.status,
        stageStatus: status,
        progress: stage.progress
      })
    })
    console.log('=== END DEBUG ===')
  }

  // Call debug function when project data changes
  useEffect(() => {
    if (project?.workflowStages) {
      debugWorkflowProgression()
    }
  }, [project?.workflowStages])

  const getInitials = (name: string) => {
    return name
      ?.split(' ')
      ?.map(n => n[0])
      ?.join('')
      ?.toUpperCase()
  }

  // Start tour function
  // const startTour = () => {
  //   setShowTourModal(false)
  //   // Mark tour as shown (global tracking)
  //   if (typeof window !== 'undefined') {
  //     localStorage.setItem('project-tour-shown', 'true')
  //   }

  //   // Wait a bit for modal to close and DOM to update
  //   setTimeout(() => {
  //     if (driverObj.current) {
  //       // Verify all elements exist before starting
  //       const requiredElements = [
  //         '#stage-list',
  //         '#active-stage-content',
  //         '#notes-button',
  //         '#add-task-button',
  //         '#stage-actions'
  //       ]

  //       const missingElements = requiredElements.filter(selector => {
  //         const element = document.querySelector(selector)
  //         return !element
  //       })

  //       if (missingElements.length > 0) {
  //         console.error('Missing elements for tour:', missingElements)
  //         toast.error('Some elements are not ready. Please refresh the page.')
  //         return
  //       }

  //       driverObj.current.drive()
  //     } else {
  //       toast.error('Tour is not ready yet. Please wait a moment.')
  //     }
  //   }, 300)
  // }

  // Dismiss tour modal
  // const dismissTour = () => {
  //   setShowTourModal(false)
  //   // Mark tour as dismissed so it won't show again (global tracking)
  //   if (typeof window !== 'undefined') {
  //     localStorage.setItem('project-tour-shown', 'true')
  //   }
  // }

  const handleStartStage = async (stageId: string) => {
    // Prevent multiple actions at once
    if (Object.values(stageActionLoading).some(loading => loading)) {
      return
    }

    try {
      setStageActionLoading(prev => ({ ...prev, start: true }))
      const nowIso = new Date().toISOString()
      const response = await api.post(`/api/workflow/stages/${stageId}`, {
        status: 'in_progress',
        startDate: nowIso
      })
      const data = response.data
      if (data.success) {
        toast.success('Stage Started - Stage status and start date updated.')
        await fetchProject()
        await fetchActivities()
      } else {
        toast.error(data.error || 'Failed to start stage')
      }
    } catch (error) {
      toast.error('Failed to start stage')
    } finally {
      setStageActionLoading(prev => ({ ...prev, start: false }))
    }
  }

  const handleCompleteStage = async (stageId: string) => {
    // Prevent multiple actions at once
    if (Object.values(stageActionLoading).some(loading => loading)) {
      return
    }

    try {
      // Check HVAC validation for Heat Load Calculation stage
      const stage = project?.workflowStages.find(s => s.id === stageId)
      setStageActionLoading(prev => ({ ...prev, complete: true }))
      const nowIso = new Date().toISOString()
      const response = await api.post(`/api/workflow/stages/${stageId}`, {
        status: 'completed',
        endDate: nowIso,
        progress: 100
      })
      const data = response.data
      if (data.success) {
        // Also mark all tasks within this stage as completed
        try {
          const stage = project?.workflowStages?.find(s => s.id === stageId)
          const incompleteTaskIds = (stage?.tasks || [])
            .filter(t => t.status !== 'completed')
            .map(t => t.id)
          if (incompleteTaskIds.length > 0) {
            await api.post('/api/workflow/tasks/bulk-status', {
              taskIds: incompleteTaskIds,
              status: 'completed'
            })
          }
          await updateStageProgress()
        } catch { }

        toast.success(
          'Stage Completed - Stage and all its tasks marked as completed.'
        )

        // Refresh project data first to get updated stage information
        await fetchProject()
        await fetchActivities()

        // Check if there's a next stage to enable after refreshing project data
        const refreshedProject = await api.get(`/api/projects/${projectId}`)
        if (refreshedProject.data?.success) {
          const updatedProject = {
            ...refreshedProject.data.data,
            workflowStages:
              refreshedProject.data.data.workflowStages?.map((stage: any) => ({
                ...stage,
                deliverables: stage.deliverables
                  ? (() => {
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
                      console.warn(
                        'Failed to parse deliverables:',
                        stage.deliverables,
                        error
                      )
                      // If JSON parsing fails, treat it as a single item array
                      return [stage.deliverables]
                    }
                  })()
                  : []
              })) || []
          } as Project
          const currentStage = updatedProject.workflowStages?.find(
            s => s.id === stageId
          )

          // All stages are always enabled, no need to unlock next stage
        }

        // Check if project should be marked as completed after stage completion
        try {
          const refreshed = await api.get(`/api/projects/${projectId}`)
          if (refreshed.data?.success) {
            const projectData = {
              ...refreshed.data.data,
              workflowStages:
                refreshed.data.data.workflowStages?.map((stage: any) => ({
                  ...stage,
                  deliverables: stage.deliverables
                    ? (() => {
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
                        console.warn(
                          'Failed to parse deliverables:',
                          stage.deliverables,
                          error
                        )
                        // If JSON parsing fails, treat it as a single item array
                        return [stage.deliverables]
                      }
                    })()
                    : []
                })) || []
            }
            await checkAndUpdateProjectCompletion(projectData)
          }
        } catch { }
      } else {
        toast.error(data.error || 'Failed to complete stage')
      }
    } catch (error) {
      toast.error('Failed to complete stage')
    } finally {
      setStageActionLoading(prev => ({ ...prev, complete: false }))
    }
  }

  const handlePauseStage = async (stageId: string) => {
    // Prevent multiple actions at once
    if (Object.values(stageActionLoading).some(loading => loading)) {
      return
    }
    await handleStageStatusUpdate(stageId, 'pending', 'pause')
  }

  const handleReopenStage = async (stageId: string) => {
    // Prevent multiple actions at once
    if (Object.values(stageActionLoading).some(loading => loading)) {
      console.log('Another action is already in progress, skipping reopen')
      return
    }
    console.log('Starting reopen stage for:', stageId)
    await handleStageStatusUpdate(stageId, 'in_progress', 'reopen')
  }

  const handleViewDocuments = (stageId: string) => {
    setShowDocuments(true)
    const stageName =
      project?.workflowStages.find(s => s.id === stageId)?.title || 'Stage'
    toast.success(`Documents Loaded - Viewing documents for ${stageName}.`)
  }

  const handleExportStageReport = async (stageId: string) => {
    const stage = project?.workflowStages.find(s => s.id === stageId)
    if (stage) {
      try {
        toast.success('Generating stage report PDF...')

        // Call the backend API to generate PDF
        const response = await api.get(
          `/api/projects/${projectId}/export-stage-pdf?stageId=${stageId}`,
          {
            responseType: 'blob'
          }
        )

        if (response.status === 200) {
          // Create blob and download
          const blob = new Blob([response.data], { type: 'application/pdf' })
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url

          // Always use the project name shown on the page for the filename
          const safeProjectName = (project?.name || 'Project').replace(/[^a-zA-Z0-9]/g, '_')
          const safeStageTitle = (stage.title || 'Stage').replace(/[^a-zA-Z0-9]/g, '_')
          const filename = `${safeProjectName}_${safeStageTitle}_Report_${new Date().toISOString().split('T')[0]}.pdf`

          a.download = filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          window.URL.revokeObjectURL(url)

          toast.success(
            `PDF Generated - Stage report for ${stage.title} has been downloaded successfully.`
          )
        } else {
          toast.error('Failed to generate stage report PDF')
        }
      } catch (error) {
        console.error('Error generating stage report:', error)
        toast.error('Failed to generate stage report. Please try again.')
      }
    }
  }

  const handleAssignTeam = async (stageId: string) => {
    if (!selectedTeamMember) {
      toast.error('Please select a team member.')
      return
    }

    try {
      setAssigningTeam(true)
      const member = teamMembers.find(m => m.id === selectedTeamMember)
      const stage = project?.workflowStages.find(s => s.id === stageId)

      await assignUserToStage(
        stageId,
        selectedTeamMember,
        'member',
        assignmentNotes
      )

      // Refresh assigned team members list to show the newly assigned member
      await fetchAssignedProjectTeamMembers()

      setSelectedTeamMember('')
      setAssignmentNotes('')
      setShowAssignTeam(false)
      toast.success('Team member assigned successfully')
    } catch (error) {
      console.error('Error assigning team member:', error)
      toast.error('Failed to assign team member. Please try again.')
    } finally {
      setAssigningTeam(false)
    }
  }

  const handleEditTask = (task: any) => {
    setEditingTask(task)
    setNewTask({
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      dueDate: task.dueDate
        ? new Date(task.dueDate).toISOString().split('T')[0]
        : '',
      assigneeId: task.assignedUser?.id || task.assigneeId || 'unassigned'
    })
    setShowEditTask(true)
  }

  const getStageStats = (stage: WorkflowStage) => {
    const totalTasks = stage.tasks?.length || 0
    const completedTasks =
      stage.tasks?.filter(task => task.status === 'completed').length || 0
    const inProgressTasks =
      stage.tasks?.filter(task => task.status === 'in_progress').length || 0

    return {
      total: totalTasks,
      completed: completedTasks,
      inProgress: inProgressTasks,
      pending: totalTasks - completedTasks - inProgressTasks,
      completionRate:
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
    }
  }

  const handleViewDocument = async (documentName: string) => {
    try {
      const response = await api.post('/api/documents/view', {
        documentName,
        stageId: activeStageData?.id,
        projectId: project?.id
      })

      if (response.data.success) {
        const blob = response.data.data
        const url = window.URL.createObjectURL(blob)
        window.open(url, '_blank')
        toast.success(`${documentName} opened in new tab.`)
      } else {
        throw new Error('Failed to load document')
      }
    } catch (error) {
      toast.error('Failed to view document. Please try again.')
    }
  }

  const handleDownloadDocument = async (documentName: string) => {
    try {
      const response = await api.post('/api/documents/download', {
        documentName,
        stageId: activeStageData?.id,
        projectId: project?.id
      })

      if (response.data.success) {
        const blob = response.data.data
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${documentName.replace(/\s+/g, '_')}.pdf`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
        toast.success(`${documentName} is being downloaded.`)
      } else {
        throw new Error('Failed to download document')
      }
    } catch (error) {
      toast.error('Failed to download document. Please try again.')
    }
  }

  const handleDownloadDuctData = async (task: any) => {
    try {
      // Show loading toast
      toast.success(
        'Preparing Download - Generating Excel file with all duct data...'
      )

      // Call the new API endpoint to get Excel file
      const response = await api.get(
        `/api/projects/${project?.id}/duct-data/export`,
        {
          responseType: 'blob' // Important for binary data
        }
      )

      if (response.status === 200) {
        // Create download link
        const blob = new Blob([response.data], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url

        // Always use the project name shown on the page for the filename
        const safeProjectName = (project?.name || 'Project').replace(/[^a-zA-Z0-9]/g, '_')
        const filename = `${safeProjectName}_Duct_Data_${new Date().toISOString().split('T')[0]}.xlsx`

        a.download = filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)

        toast.success(
          'Download Started - Excel file with all duct data is being downloaded.'
        )
      } else {
        throw new Error('Failed to generate Excel file')
      }
    } catch (error: any) {
      console.error('Error downloading duct data:', error)

      // Handle specific error cases
      if (error.response?.status === 404) {
        if (error.response.data?.error?.includes('No duct project found')) {
          toast.error("This project doesn't have any duct calculations yet.")
        } else if (
          error.response.data?.error?.includes('No duct calculations found')
        ) {
          toast.error('No duct calculations found for this project.')
        } else {
          toast.error('The project could not be found.')
        }
      } else {
        toast.error('Failed to download duct data. Please try again.')
      }
    }
  }

  if (loading) {
    return (
      <div className='container mx-auto p-6'>
        <div className='animate-pulse space-y-6'>
          <div className='h-8 bg-gray-200 rounded w-1/3'></div>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
            <div className='h-32 bg-gray-200 rounded'></div>
            <div className='h-32 bg-gray-200 rounded'></div>
            <div className='h-32 bg-gray-200 rounded'></div>
          </div>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className='container mx-auto p-6'>
        <div className='text-center'>
          <h1 className='text-2xl font-bold text-gray-900'>
            Project not found
          </h1>
          <p className='text-gray-600 mt-2'>
            The project you're looking for doesn't exist or you don't have
            access to it.
          </p>
        </div>
      </div>
    )
  }

  const activeStageData = getActiveStageData()

  return (
    <div className=' space-y-6'>
      {/* Project Header */}
      <div className='space-y-4'>
        <Button
          variant='outline'
          size='sm'
          onClick={() => router.push('/projects')}
        >
          <ArrowLeft className='mr-2 h-4 w-4' />
          Back to Projects
        </Button>
      </div>

      <div className='sm:flex items-center justify-between'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight text-gray-900'>
            {project.name}
          </h1>
          <p className='text-muted-foreground mt-1'>{project.description}</p>
        </div>
        <div className='flex items-center space-x-2'>
          <Badge
            className={
              statusColors[project.status as keyof typeof statusColors]
            }
          >
            {project.status == 'in_progresss' ||
              project.status == 'in progresss' ||
              project.status == 'In progresss'
              ? 'In Progress'
              : project.status.replace('_', ' ')}
          </Badge>
          <Badge
            className={
              priorityColors[project.priority as keyof typeof priorityColors]
            }
          >
            {project.priority}
          </Badge>
        </div>
      </div>

      {/* Progress Overview Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>
              Overall Progress
            </CardTitle>
            <Activity className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {calculateOverallProgress()}%
            </div>
            <Progress value={calculateOverallProgress()} className='mt-2' />
            <p className='text-xs text-muted-foreground mt-1'>
              {project?.workflowStages?.filter(s => s.status === 'completed')
                .length || 0}{' '}
              of {project?.workflowStages?.length || 0} stages completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Budget (After Discount)</CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const total = (project as any).total
              const budget = project.budget
              const display = total && Number(total) > 0 ? total : budget
              const displayNum = display ? Number(display) : 0
              const curr = (project.currency || "INR").toUpperCase();
              const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
              const taxRate = Number(taxConfig?.taxRateDefault || 0);
              const hasTax = isIndia && curr === "INR" && taxRate > 0 && displayNum > 0;
              const taxAmt = hasTax ? Math.round(displayNum * (taxRate / 100) * 100) / 100 : 0;
              return (
                <>
                  <div className='text-2xl font-bold'>
                    {displayNum > 0 ? formatCurrencyFor(hasTax ? displayNum + taxAmt : displayNum, project.currency) : 'Not set'}
                  </div>
                  {(project as any).discountValue && Number((project as any).discountValue) > 0 && (
                    <p className='text-xs text-muted-foreground mt-1'>
                      Original: {formatCurrencyFor(Number(project.budget), project.currency)}
                    </p>
                  )}
                </>
              )
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Duration</CardTitle>
            <Calendar className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {project.estimatedDuration
                ? `${project.estimatedDuration} days`
                : 'Not set'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>
              Workflow Stages
            </CardTitle>
            <FileText className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {project.workflowStages?.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTabPersist}
        className='space-y-6'
      >
        <TabsList>
          <TabsTrigger value='details'>Overview</TabsTrigger>
          <TabsTrigger value='stages'>Project Stages</TabsTrigger>
          <TabsTrigger value='team'>Team</TabsTrigger>
          <TabsTrigger value='activity'>Activity Log</TabsTrigger>
        </TabsList>

        <TabsContent value='details' className='space-y-6'>
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
            {/* Project Details */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center space-x-2'>
                  <FileText className='h-5 w-5' />
                  <span>Project Details</span>
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid grid-cols-1 md:grid-cols-2  gap-4'>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Project Type
                    </Label>
                    <p className='text-sm'>
                      {project.projectType || 'Not specified'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      HVAC System Type
                    </Label>
                    <p className='text-sm'>
                      {(project as any).hvacType || 'Duct'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Created By
                    </Label>
                    <p className='text-sm'>
                      {project.creator.firstName} {project.creator.lastName}
                    </p>
                  </div>
                  {project.projectManager && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Project Manager
                      </Label>
                      <p className='text-sm'>
                        {project.projectManager.firstName}{' '}
                        {project.projectManager.lastName}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Requires Permit
                    </Label>
                    <p className='text-sm'>
                      {project.requiresPermit ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Existing System
                    </Label>
                    <p className='text-sm'>
                      {project.hasExistingSystem ? 'Yes' : 'No'}
                    </p>
                  </div>

                </div>

              </CardContent>
            </Card>

            {/* Timeline & Budget */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center space-x-2'>
                  <Calendar className='h-5 w-5' />
                  <span>Timeline & Budget</span>
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid grid-cols-1 md:grid-cols-2  gap-4'>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Start Date
                    </Label>
                    <p className='text-sm'>
                      {project.startDate
                        ? formatDate(new Date(project.startDate))
                        : 'Not set'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      End Date
                    </Label>
                    <p className='text-sm'>
                      {project.endDate
                        ? formatDate(new Date(project.endDate))
                        : 'Not set'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>Budget</Label>
                    <p className='text-sm'>
                      {project.budget && Number(project.budget) > 0
                        ? formatCurrencyFor(Number(project.budget), project.currency)
                        : 'Not specified'}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>Discount Amount</Label>
                    <p className='text-sm text-green-600 font-medium'>
                      {(() => {
                        const budget = Number(project.budget) || 0
                        const total = Number((project as any).total) || 0
                        const discountValue = Number((project as any).discountValue) || 0
                        if (!discountValue) return '—'
                        // Use pre-calculated: budget - total if total exists, else flat discountValue
                        const discountAmount = total > 0 ? budget - total : discountValue
                        return discountAmount > 0
                          ? formatCurrencyFor(discountAmount, project.currency)
                          : '—'
                      })()}
                    </p>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>Total Value After Discount</Label>
                    {(() => {
                      const total = Number((project as any).total)
                      const budget = Number(project.budget)
                      const display = total > 0 ? total : budget
                      if (!display) return <p className='text-sm'>Not specified</p>;
                      const curr = (project.currency || "INR").toUpperCase();
                      const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase());
                      const taxRate = Number(taxConfig?.taxRateDefault || 0);
                      const hasTax = isIndia && curr === "INR" && taxRate > 0;
                      const taxAmt = hasTax ? Math.round(display * (taxRate / 100) * 100) / 100 : 0;
                      return (
                        <>
                          <p className='text-sm font-semibold'>
                            {formatCurrencyFor(display, project.currency)}
                          </p>
                          {hasTax && (
                            <div className='mt-1.5 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2 text-xs space-y-0.5'>
                              <div className='flex justify-between text-muted-foreground'>
                                <span>{taxConfig?.taxType || "GST"} ({taxRate}%)</span>
                                <span>+{formatCurrencyFor(taxAmt, project.currency)}</span>
                              </div>
                              <div className='flex justify-between font-semibold text-foreground border-t border-amber-200 dark:border-amber-800 pt-0.5'>
                                <span>Total</span>
                                <span>{formatCurrencyFor(display + taxAmt, project.currency)}</span>
                              </div>
                            </div>
                          )}
                        </>
                      )
                    })()}
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Estimated Duration
                    </Label>
                    <p className='text-sm'>
                      {project.estimatedDuration && project.estimatedDuration > 0
                        ? `${project.estimatedDuration} days`
                        : 'Not specified'}
                    </p>
                  </div>

                </div>
              </CardContent>
            </Card>

            {/* Client Information */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center space-x-2'>
                  <User className='h-5 w-5' />
                  <span>Client Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid grid-cols-1 md:grid-cols-2  gap-4'>
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Client Name
                    </Label>
                    <p className='text-sm'>{project.clientName}</p>
                  </div>
                  {project.clientEmail && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Email
                      </Label>
                      <div className='flex items-center space-x-2'>
                        <Mail className='h-4 w-4 text-gray-400' />
                        <p className='text-sm'>{project.clientEmail}</p>
                      </div>
                    </div>
                  )}
                  {project.clientPhone && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Phone
                      </Label>
                      <div className='flex items-center space-x-2'>
                        <Phone className='h-4 w-4 text-gray-400' />
                        <p className='text-sm'>{project.clientPhone}</p>
                      </div>
                    </div>
                  )}

                </div>
              </CardContent>
            </Card>

            {/* Location Information */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center space-x-2'>
                  <MapPin className='h-5 w-5' />
                  <span>Location</span>
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='grid grid-cols-1 md:grid-cols-2  gap-4'>
                  {project.locationAddress && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Address
                      </Label>
                      <p className='text-sm'>{project.locationAddress}</p>
                    </div>
                  )}

                  {project.locationCity && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        City
                      </Label>
                      <p className='text-sm'>{project.locationCity}</p>
                    </div>
                  )}
                  {project.locationState && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        State
                      </Label>
                      <p className='text-sm'>{project.locationState}</p>
                    </div>
                  )}
                  {project.locationZip && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        ZIP Code
                      </Label>
                      <p className='text-sm'>{project.locationZip}</p>
                    </div>
                  )}
                  {project.landmark && (
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Landmark
                      </Label>
                      <p className='text-sm'>{project.landmark}</p>
                    </div>
                  )}
                </div>


                {/* Map Display */}
                {(() => {
                  // Convert to numbers and check if valid
                  const lat = project.latitude ? Number(project.latitude) : null
                  const lng = project.longitude
                    ? Number(project.longitude)
                    : null
                  const hasValidCoords =
                    lat && lng && !isNaN(lat) && !isNaN(lng)

                  return hasValidCoords ? (
                    <div className='mt-4'>
                      <Label className='text-sm font-medium text-gray-500 mb-2 block'>
                        Project Location
                      </Label>
                      <div className='h-48 w-full rounded-lg border overflow-hidden pointer-events-none select-none'>
                        <iframe
                          title='Project Location'
                          width='100%'
                          height='100%'
                          style={{ border: 0 }}
                          loading='lazy'
                          referrerPolicy='no-referrer-when-downgrade'
                          src={`https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`}
                        />
                      </div>
                      <p className='text-xs text-muted-foreground mt-2'>
                        Coordinates: {lat.toFixed(6)}, {lng.toFixed(6)}
                        {project.locationRadius &&
                          ` • Radius: ${project.locationRadius}m`}
                      </p>
                    </div>
                  ) : (
                    <div className='mt-4 p-4 border border-dashed border-gray-300 rounded-lg text-center'>
                      <MapPin className='h-8 w-8 mx-auto text-gray-400 mb-2' />
                      <p className='text-sm text-gray-500'>
                        No project coordinates available
                      </p>
                      <p className='text-xs text-gray-400 mt-1'>
                        To see the project location map, add latitude and
                        longitude coordinates to this project
                      </p>
                    </div>
                  )
                })()}
              </CardContent>
            </Card>
          </div>

          {/* Notes */}
          {project.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className='text-sm whitespace-pre-wrap'>{project.notes}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value='stages' className='space-y-6'>
          <div className='grid grid-cols-1 xl:grid-cols-4 gap-6'>
            <Card className='xl:col-span-1 h-fit'>
              <CardHeader>
                <CardTitle className='font-semibold tracking-tight text-xl'>
                  Workflow Stages
                </CardTitle>
                <p className='text-sm text-muted-foreground'>
                  Click on a stage to view details
                </p>

                {/* Workflow Progress Indicator */}
                <div className='mt-4 space-y-2'>
                  <div className='flex items-center justify-between text-sm'>
                    <span>Workflow Progress</span>
                    <span className='font-medium text-end'>
                      {project?.workflowStages?.filter(
                        s => s.status === 'completed'
                      ).length || 0}{' '}
                      of {project?.workflowStages?.length || 0} stages completed
                    </span>
                  </div>
                  <Progress
                    value={
                      project?.workflowStages
                        ? (project.workflowStages.filter(
                          s => s.status === 'completed'
                        ).length /
                          project.workflowStages.length) *
                        100
                        : 0
                    }
                    className='h-2'
                  />
                  <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground gap-1'>
                    <span>All stages are available</span>
                    <span className='text-right'>
                      {project?.workflowStages?.filter(
                        s => s.status === 'completed'
                      ).length === project?.workflowStages?.length
                        ? 'All stages completed'
                        : ''}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className='h-[800px] scrollbar-show'>
                  <div className='space-y-2' id="stage-list">
                    {getFilteredStages().length > 0 ? (
                      getFilteredStages().map(stage => {
                        const stats = getStageStats(stage)
                        const isActive = activeStage === stage?.id
                        const hasAccess = canUserAccessStage(stage)

                        return (
                          <div
                            key={stage.id}
                            className={`p-3 sm:p-4 rounded-lg border transition-all ${isActive
                              ? 'bg-blue-500/10 border-blue-500/40 shadow-sm'
                              : hasAccess
                                ? 'bg-card hover:bg-accent border-border cursor-pointer'
                                : 'bg-muted border-border opacity-60 cursor-not-allowed'
                              }`}
                            onClick={() => {
                              if (hasAccess)
                                setActiveStagePersist(stage.id)
                            }}
                          >
                            <div className='flex items-start justify-between mb-3 gap-2'>
                              <div className='flex items-start space-x-2 min-w-0 flex-1'>
                                <StatusIcon
                                  status={stage.status}
                                  isLocked={false}
                                />
                                <div className='min-w-0 flex-1'>
                                  <div className='flex items-center flex-wrap gap-2'>
                                    <h4
                                      className='font-medium text-sm break-words'
                                    >
                                      {stage.title}
                                    </h4>
                                  </div>
                                </div>
                              </div>
                              <span
                                className='text-sm sm:text-lg font-bold flex-shrink-0 text-blue-600'
                              >
                                {stage.progress || 0}%
                              </span>
                            </div>
                            <div className='text-xs text-muted-foreground space-y-1'>
                              <div>
                                {stats.total} task{stats.total !== 1 ? 's' : ''}
                              </div>
                              {stage.status === 'pending' && (
                                <div className='text-green-500 font-medium'>
                                  Ready to start
                                </div>
                              )}
                            </div>

                            {/* Assigned Users */}
                            {stage.assignments && stage.assignments.length > 0 && (
                              <div className='mt-2'>
                                <div className='text-xs text-muted-foreground mb-1'>
                                  Assigned Team:
                                </div>
                                <div className='flex flex-wrap gap-1'>
                                  {stage.assignments.map(assignment => (
                                    <div
                                      key={assignment.id}
                                      className='flex items-center gap-1 px-2 py-1 bg-white/10 border border-white/20 text-white rounded-full text-xs hover:bg-white/20 cursor-pointer transition-colors'
                                      title={`${assignment.user.firstName} ${assignment.user.lastName} - ${assignment.role}`}
                                    >
                                      <User className='h-3 w-3 flex-shrink-0' />
                                      <span className='truncate font-bold'>
                                        {assignment.user.firstName}{' '}
                                        {assignment.user.lastName}
                                      </span>
                                      {assignment.role !== 'member' && (
                                        <Badge
                                          variant='secondary'
                                          className='text-xs px-1 py-0 flex-shrink-0'
                                        >
                                          {assignment.role}
                                        </Badge>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })
                    ) : (
                      <div className='text-center py-8 text-muted-foreground'>
                        <div className='flex flex-col items-center gap-4'>
                          <div className='h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center'>
                            <User className='h-6 w-6 text-gray-400' />
                          </div>
                          <div>
                            <h3 className='text-lg font-medium mb-2'>
                              No Assigned Stages
                            </h3>
                            <p className='text-sm'>
                              You don't have access to any stages in this
                              project. Contact your administrator to be assigned
                              to stages.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className='xl:col-span-3' id="active-stage-content">
              {activeStageData && (
                <>
                  <Card className='mb-4'>
                    <CardHeader>
                      <div className='flex items-center justify-between mb-4'>
                        <div className='w-52 sm:w-full flex items-center space-x-3'>
                          <StatusIcon
                            status={activeStageData.status}
                            isLocked={false}
                          />
                          <div>
                            <CardTitle className='text-xl'>
                              {activeStageData.title}
                            </CardTitle>
                            <CardDescription>
                              {activeStageData.description}
                            </CardDescription>
                          </div>
                        </div>
                        <div className='flex flex-wrap items-center justify-end  space-x-2'>
                          <Badge
                            className={`${activeStageData.status === 'completed'
                              ? 'bg-green-100 text-green-800'
                              : activeStageData.status === 'in_progress'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-gray-100 text-gray-800'
                              }`}
                          >
                            {activeStageData.status == "in_progress" ? "IN PROGRESS" : activeStageData.status.toUpperCase()}
                          </Badge>
                          <span className='text-sm text-gray-500'>
                            {activeStageData.estimatedDuration
                              ? `${activeStageData.estimatedDuration} days estimated`
                              : ''}
                          </span>
                        </div>
                      </div>

                      <div className='mb-6'>
                        <div className='flex items-center justify-between mb-2'>
                          <span className='text-sm font-medium'>Progress</span>
                          <span className='text-sm font-bold'>
                            {activeStageData.progress || 0}%
                          </span>
                        </div>
                        <Progress
                          value={activeStageData.progress || 0}
                          className='h-3'
                        />
                      </div>

                      {/* Assigned Team Members */}
                      {activeStageData.assignments &&
                        activeStageData.assignments.length > 0 && (
                          <div className='mb-6'>
                            <h4 className='text-sm font-medium mb-3'>
                              Assigned Team Members
                            </h4>
                            <div className='flex flex-wrap gap-2'>
                              {activeStageData.assignments.map(assignment => (
                                <div
                                  key={assignment.id}
                                  className='flex flex-wrap items-center gap-2 px-3 py-2 bg-white/10 border border-white/20 rounded-lg'
                                >
                                  <User className='h-4 w-4 text-white' />
                                  <div>
                                    <span className='text-sm font-bold text-white'>
                                      {assignment.user.firstName}{' '}
                                      {assignment.user.lastName}
                                    </span>
                                    {assignment.role !== 'member' && (
                                      <Badge
                                        variant='secondary'
                                        className='ml-2 text-xs'
                                      >
                                        {assignment.role}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                      <div className='grid grid-cols-1 md:grid-cols-2  gap-4 mb-6'>
                        <div>
                          <span className='text-sm font-medium text-gray-700'>
                            Start Date
                          </span>
                          <p className='text-sm text-gray-600'>
                            {activeStageData.startDate
                              ? formatDate(new Date(activeStageData.startDate))
                              : 'Not started'}
                          </p>
                        </div>
                        <div className='text-right'>
                          <span className='text-sm font-medium text-gray-700'>
                            End Date
                          </span>
                          <p className='text-sm text-gray-600'>
                            {activeStageData.endDate
                              ? formatDate(new Date(activeStageData.endDate))
                              : 'Not completed'}
                          </p>
                        </div>
                      </div>

                      {(() => {
                        const visibleBadges = (activeStageData.deliverables || []).filter((d: any) => {
                          const s = (typeof d === 'string' ? d : '').trim()
                          return s.length > 0 && !s.startsWith('{') && !s.startsWith('[')
                        })
                        return visibleBadges.length > 0 ? (
                          <div className='mb-6'>
                            <h4 className='text-sm font-medium mb-3'>Deliverables</h4>
                            <div className='flex flex-wrap gap-2'>
                              {visibleBadges.map((deliverable: any, index: number) => (
                                <Badge key={index} variant='outline' className='text-xs'>
                                  {deliverable}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        ) : null
                      })()}
                    </CardHeader>
                  </Card>
                  {canUserAccessStage(activeStageData) && (
                    <Card>
                      <CardContent>
                        <div className='flex flex-wrap gap-2 items-center justify-between mb-4 mt-4'>
                          <div>
                            <h3 className='font-semibold tracking-tight text-xl'>
                              Stage Tasks
                            </h3>
                            <p className='text-sm text-gray-600'>
                              Individual tasks and their completion status (
                              {getStageStats(activeStageData).completed} tasks)
                            </p>
                          </div>

                          <div className='flex flex-wrap items-center gap-2'>
                            {/* Add Documents - Available on all stages */}
                            <DiagramFileUpload
                              projectId={projectId}
                              stageId={activeStageData.id}
                              stageTitle={activeStageData.title}
                              onUploadSuccess={() => {
                                toast.success('Documents uploaded successfully')
                              }}
                            >
                              <Button variant='outline' size='sm'>
                                <Upload className='mr-2 h-4 w-4' />
                                Add Documents
                              </Button>
                            </DiagramFileUpload>
                            <Button
                              variant='outline'
                              size='sm'
                              id="notes-button"
                              onClick={() => {
                                setStageNotes(activeStageData.notes || '')
                                setIsNotesDialogOpen(true)
                              }}
                            >
                              <FileText className='mr-2 h-4 w-4' />
                              Notes
                            </Button>
                            <Dialog
                              open={isTaskDialogOpen}
                              onOpenChange={open => {
                                setIsTaskDialogOpen(open)
                                if (!open) {
                                  resetTaskForm()
                                }
                              }}
                            >
                              <DialogTrigger asChild>
                                <Button size='sm' id="add-task-button">
                                  <Plus className='h-4 w-4 mr-2' />
                                  Add Task
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh] p-0 gap-0">
                                <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
                                  <DialogTitle>Create New Task</DialogTitle>
                                  <DialogDescription>
                                    Add a new task to the {activeStageData?.title} stage
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
                                  <div className="space-y-1.5">
                                    <Label htmlFor='title'>
                                      Task Title <span className='text-red-500'>*</span>
                                    </Label>
                                    <Input
                                      id='title'
                                      value={newTask.title}
                                      onChange={e => {
                                        setNewTask({ ...newTask, title: e.target.value })
                                        clearTaskFieldError('title')
                                      }}
                                      placeholder='Enter task title'
                                      className={getTaskFieldError('title') ? '' : ''}
                                    />
                                    {getTaskFieldError('title') && (
                                      <p className='text-sm text-red-600'>{getTaskFieldError('title')}</p>
                                    )}
                                  </div>
                                  <div className="space-y-1.5">
                                    <Label htmlFor='description'>Description</Label>
                                    <Textarea
                                      id='description'
                                      value={newTask.description}
                                      onChange={e => {
                                        setNewTask({ ...newTask, description: e.target.value })
                                        clearTaskFieldError('description')
                                      }}
                                      placeholder='Enter task description'
                                      className={getTaskFieldError('description') ? 'border-red-500' : ''}
                                    />
                                    {getTaskFieldError('description') && (
                                      <p className='text-sm text-red-600'>{getTaskFieldError('description')}</p>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                      <Label>Priority <span className='text-red-500'>*</span></Label>
                                      <Select
                                        value={newTask.priority}
                                        onValueChange={val => {
                                          setNewTask({ ...newTask, priority: val })
                                          clearTaskFieldError('priority')
                                        }}
                                      >
                                        <SelectTrigger className="bg-background border-border text-foreground">
                                          <SelectValue placeholder="Select priority" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-card border-border">
                                          <SelectItem value='low' className="text-foreground hover:bg-accent">Low</SelectItem>
                                          <SelectItem value='medium' className="text-foreground hover:bg-accent">Medium</SelectItem>
                                          <SelectItem value='high' className="text-foreground hover:bg-accent">High</SelectItem>
                                          <SelectItem value='critical' className="text-foreground hover:bg-accent">Critical</SelectItem>
                                        </SelectContent>
                                      </Select>
                                      {getTaskFieldError('priority') && (
                                        <p className='text-sm text-red-600'>{getTaskFieldError('priority')}</p>
                                      )}
                                    </div>
                                    <div className="space-y-1.5">
                                      <Label>Assignee <span className='text-red-500'>*</span></Label>
                                      <Select
                                        value={newTask.assigneeId}
                                        onValueChange={val => {
                                          if (val === '__add_assignee__') {
                                            setIsAddAssigneeOpen(true)
                                            return
                                          }
                                          setNewTask({ ...newTask, assigneeId: val })
                                          clearTaskFieldError('assigneeId')
                                        }}
                                      >
                                        <SelectTrigger className="bg-background border-border text-foreground">
                                          <SelectValue placeholder="Select assignee" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-card border-border">
                                          <SelectItem value='__add_assignee__' className="text-primary font-medium border-b mb-1 pb-2 hover:bg-accent">+ Add new user</SelectItem>
                                          <SelectItem value='unassigned' className="text-foreground hover:bg-accent">No assignee</SelectItem>
                                          {teamMembers.map(member => (
                                            <SelectItem key={member.id} value={member.id} className="text-foreground hover:bg-accent">
                                              {member.firstName} {member.lastName}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      {getTaskFieldError('assigneeId') && (
                                        <p className='text-sm text-red-600'>{getTaskFieldError('assigneeId')}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="space-y-1.5">
                                    <Label htmlFor='dueDate'>Due Date</Label>
                                    <DatePicker
                                      value={newTask.dueDate ? new Date(newTask.dueDate + 'T12:00:00') : undefined}
                                      disabled={(date) => {
                                        const today = new Date();
                                        today.setHours(0,0,0,0);
                                        return date < today;
                                      }}
                                      onChange={date => {
                                        if (date) {
                                          const y = date.getFullYear()
                                          const m = String(date.getMonth() + 1).padStart(2, '0')
                                          const d = String(date.getDate()).padStart(2, '0')
                                          setNewTask({ ...newTask, dueDate: `${y}-${m}-${d}` })
                                        } else {
                                          setNewTask({ ...newTask, dueDate: '' })
                                        }
                                        clearTaskFieldError('dueDate')
                                      }}
                                      className={getTaskFieldError('dueDate') ? 'border-red-500' : ''}
                                    />
                                    {getTaskFieldError('dueDate') && (
                                      <p className='text-sm text-red-600'>{getTaskFieldError('dueDate')}</p>
                                    )}
                                  </div>
                                </div>
                                <DialogFooter className="px-6 py-4 border-t shrink-0">
                                  <Button
                                    variant='outline'
                                    onClick={() => {
                                      setIsTaskDialogOpen(false)
                                      resetTaskForm()
                                    }}
                                    disabled={isCreatingTask}
                                  >
                                    Cancel
                                  </Button>
                                  <Button onClick={handleCreateTask} disabled={isCreatingTask}>
                                    {isCreatingTask ? (
                                      <>
                                        <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                                        Creating...
                                      </>
                                    ) : (
                                      'Create Task'
                                    )}
                                  </Button>
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>
                          </div>
                        </div>

                        {/* Stage Notes Display */}
                        {activeStageData.notes && (
                          <div className='mb-4 flex items-start gap-2 rounded-lg border border-yellow-200 dark:border-yellow-800/40 bg-yellow-50 dark:bg-yellow-900/10 px-4 py-3'>
                            <FileText className='h-4 w-4 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0' />
                            <div className='flex-1 min-w-0'>
                              <p className='text-xs font-semibold text-yellow-700 dark:text-yellow-400 uppercase tracking-wider mb-1'>Notes</p>
                              <p className='text-sm text-yellow-900 dark:text-yellow-200 whitespace-pre-wrap break-words'>{activeStageData.notes}</p>
                            </div>
                            <Button
                              variant='ghost'
                              size='sm'
                              className='shrink-0 h-6 w-6 p-0 text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-200 hover:bg-yellow-100 dark:hover:bg-yellow-800/30'
                              onClick={() => {
                                setStageNotes(activeStageData.notes || '')
                                setIsNotesDialogOpen(true)
                              }}
                            >
                              <Edit className='h-3.5 w-3.5' />
                            </Button>
                          </div>
                        )}

                        {/* Notes Dialog */}
                        <Dialog
                          open={isNotesDialogOpen}
                          onOpenChange={open => {
                            setIsNotesDialogOpen(open)
                            if (!open) {
                              resetNotesForm()
                            }
                          }}
                        >
                          <DialogContent className="sm:max-w-lg flex flex-col p-0 gap-0">
                            <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
                              <DialogTitle>Stage Notes</DialogTitle>
                              <DialogDescription>
                                Add or edit notes for the {activeStageData?.title} stage
                              </DialogDescription>
                            </DialogHeader>
                            <div className='px-6 py-5'>
                              <Label htmlFor='stage-notes' className="mb-1.5 block">Notes</Label>
                              <Textarea
                                id='stage-notes'
                                placeholder='Enter notes for this stage...'
                                value={stageNotes}
                                onChange={e => setStageNotes(e.target.value)}
                                rows={7}
                                className="resize-none"
                              />
                            </div>
                            <DialogFooter className="px-6 py-4 border-t shrink-0">
                              <Button
                                variant='outline'
                                onClick={() => setIsNotesDialogOpen(false)}
                              >
                                Cancel
                              </Button>
                              <Button
                                onClick={async () => {
                                  try {
                                    const response = await api.post(
                                      `/api/projects/${projectId}/stages/${activeStageData.id}`,
                                      {
                                        action: 'update',
                                        notes: stageNotes
                                      }
                                    )

                                    if (response.status === 200) {
                                      toast.success(
                                        'Stage notes updated successfully'
                                      )
                                      // Update the local state
                                      setProject(prev =>
                                        prev
                                          ? {
                                            ...prev,
                                            workflowStages:
                                              prev.workflowStages.map(stage =>
                                                stage.id ===
                                                  activeStageData.id
                                                  ? {
                                                    ...stage,
                                                    notes: stageNotes
                                                  }
                                                  : stage
                                              )
                                          }
                                          : null
                                      )
                                      setIsNotesDialogOpen(false)
                                    } else {
                                      toast.error(
                                        'Failed to update stage notes'
                                      )
                                    }
                                  } catch (error) {
                                    console.error(
                                      'Error updating stage notes:',
                                      error
                                    )
                                    toast.error('Failed to update stage notes')
                                  }
                                }}
                              >
                                Save Notes
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>

                        {selectedTasks.length > 0 && (
                          <div className='mb-4 p-3 bg-blue-500/10 rounded-lg border border-blue-500/30'>
                            <div className='flex items-center justify-between'>
                              <span className='text-sm font-medium text-blue-500'>
                                {selectedTasks.length} task
                                {selectedTasks.length > 1 ? 's' : ''} selected
                              </span>
                              <div className='flex items-center space-x-2'>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  onClick={() =>
                                    handleBulkStatusUpdate('pending')
                                  }
                                  disabled={bulkUpdating}
                                >
                                  {bulkUpdating ? (
                                    <div className='flex items-center space-x-2'>
                                      <div className='animate-spin rounded-full h-3 w-3 border-b-2 border-gray-600'></div>
                                      <span>Updating...</span>
                                    </div>
                                  ) : (
                                    'Mark Pending'
                                  )}
                                </Button>
                                <Button
                                  size='sm'
                                  variant='outline'
                                  onClick={() =>
                                    handleBulkStatusUpdate('in_progress')
                                  }
                                  disabled={bulkUpdating}
                                >
                                  {bulkUpdating ? (
                                    <div className='flex items-center space-x-2'>
                                      <div className='animate-spin rounded-full h-3 w-3 border-b-2 border-gray-600'></div>
                                      <span>Updating...</span>
                                    </div>
                                  ) : (
                                    'Mark In Progress'
                                  )}
                                </Button>
                                <span
                                  title={
                                    !hvacCalculationsCompleted &&
                                      (activeStageData?.name ===
                                        'Heat Load Calculation' ||
                                        activeStageData?.title ===
                                        'Heat Load Calculation' ||
                                        activeStageData?.order === 2)
                                      ? 'Complete HVAC calculations first'
                                      : ''
                                  }
                                >
                                  <Button
                                    size='sm'
                                    onClick={() =>
                                      handleBulkStatusUpdate('completed')
                                    }
                                    disabled={
                                      bulkUpdating ||
                                      (!hvacCalculationsCompleted &&
                                        (activeStageData?.name ===
                                          'Heat Load Calculation' ||
                                          activeStageData?.title ===
                                          'Heat Load Calculation' ||
                                          activeStageData?.order === 2))
                                    }
                                  >
                                    {bulkUpdating ? (
                                      <div className='flex items-center space-x-2'>
                                        <div className='animate-spin rounded-full h-3 w-3 border-b-2 border-white'></div>
                                        <span>Updating...</span>
                                      </div>
                                    ) : (
                                      'Mark Completed'
                                    )}
                                  </Button>
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Tasks List */}
                        <div className='space-y-3'>
                          {activeStageData.tasks?.length === 0 ? (
                            <div className='text-center py-8 text-gray-500'>
                              <FileText className='h-12 w-12 mx-auto mb-4 text-gray-300' />
                              <p>No tasks in this stage yet</p>
                              <p className='text-sm'>
                                Click "Add Task" to create the first task
                              </p>
                            </div>
                          ) : (
                            activeStageData.tasks?.map((task: any) => {
                              // Remove any embedded HVAC or Duct summary blocks from description for display
                              const rawDesc = (task.description as any) || ''
                              const cleanedDescription =
                                typeof rawDesc === 'string'
                                  ? rawDesc
                                    .replace(
                                      /\n\n\[HVAC_SUMMARY\][\s\S]*$/m,
                                      ''
                                    )
                                    .replace(
                                      /\n\n\[DUCT_SUMMARY\][\s\S]*$/m,
                                      ''
                                    )
                                    .replace(
                                      /\n\n\[SELECTED_PRODUCTS\][\s\S]*$/m,
                                      ''
                                    )
                                    .trim()
                                  : ''
                              return (
                                <div
                                  key={task.id}
                                  className='flex items-start space-x-3 p-3 border rounded-lg hover:bg-accent'
                                >
                                  <Checkbox
                                    checked={selectedTasks.includes(task.id)}
                                    onCheckedChange={checked =>
                                      handleTaskSelection(
                                        task.id,
                                        checked as boolean
                                      )
                                    }
                                    className='mt-1 flex-shrink-0'
                                  />
                                  <div className='flex-1 min-w-0'>
                                    <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2'>
                                      <h4 className='font-medium text-sm break-words'>
                                        {task.title}
                                      </h4>
                                      <div className='flex items-center space-x-2 flex-wrap'>
                                        <Badge
                                          className={`${statusColors[
                                            task.status as keyof typeof statusColors
                                          ]
                                            } text-xs`}
                                          variant='secondary'
                                        >
                                          {task.status.replace('_', ' ')}
                                        </Badge>
                                        <Badge
                                          className={`${priorityColors[
                                            task.priority as keyof typeof priorityColors
                                          ]
                                            } text-xs`}
                                          variant='secondary'
                                        >
                                          {task.priority}
                                        </Badge>
                                      </div>
                                    </div>
                                    {cleanedDescription && (
                                      <p className='text-sm text-gray-600 mt-1 break-words'>
                                        {cleanedDescription}
                                      </p>
                                    )}
                                    <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between mt-2 gap-2'>
                                      <div className='flex flex-wrap items-center gap-2 sm:gap-4 text-xs text-gray-500'>
                                        {task.assignedUser && (
                                          <div className='flex items-center space-x-1'>
                                            <User className='h-3 w-3 flex-shrink-0' />
                                            <span className='truncate'>
                                              {task.assignedUser.firstName}{' '}
                                              {task.assignedUser.lastName}
                                            </span>
                                          </div>
                                        )}
                                        {task.dueDate && (
                                          <div className='flex items-center space-x-1'>
                                            <Calendar className='h-3 w-3 flex-shrink-0' />
                                            <span className='truncate'>
                                              {formatDate(
                                                new Date(task.dueDate)
                                              )}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                      <div className='flex items-center space-x-1 flex-wrap'>
                                        <div className='relative'>
                                          <Select
                                            value={task.status}
                                            disabled={taskUpdating[task.id]}
                                            onValueChange={val => handleTaskStatusUpdate(task, val)}
                                          >
                                            <SelectTrigger className="min-w-32 bg-background border-border text-foreground">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-card border-border">
                                              <SelectItem value='pending' className="text-foreground hover:bg-accent">Pending</SelectItem>
                                              <SelectItem value='in_progress' className="text-foreground hover:bg-accent">In Progress</SelectItem>
                                              <SelectItem value='completed' className="text-foreground hover:bg-accent">Completed</SelectItem>
                                              <SelectItem value='blocked' className="text-foreground hover:bg-accent">Blocked</SelectItem>
                                            </SelectContent>
                                          </Select>
                                          {taskUpdating[task.id] && (
                                            <div className='absolute inset-0 flex items-center justify-center bg-background/80 rounded-md'>
                                              <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-primary'></div>
                                            </div>
                                          )}
                                        </div>
                                        {(() => {
                                          const isHeatLoadStage =
                                            activeStageData?.name ===
                                            'Heat Load Calculation' ||
                                            activeStageData?.title ===
                                            'Heat Load Calculation' ||
                                            activeStageData?.order === 2
                                          const isDuctworkStage =
                                            activeStageData?.name ===
                                            'Ductwork Planning' ||
                                            activeStageData?.title ===
                                            'Ductwork Planning'
                                          return (
                                            <>
                                              {isHeatLoadStage &&
                                                (task.title?.includes(
                                                  'Execution'
                                                ) ||
                                                  task.name?.includes(
                                                    'Execution'
                                                  ))
                                                ? (() => {
                                                  // Check if Summary button should be visible - prioritize hvacSummary field, fallback to description
                                                  const taskWithSummary =
                                                    task as any
                                                  let payload: any = null

                                                  // First, try to get from hvacSummary field (new approach)
                                                  if (
                                                    taskWithSummary.hvacSummary &&
                                                    typeof taskWithSummary.hvacSummary ===
                                                    'object'
                                                  ) {
                                                    payload =
                                                      taskWithSummary.hvacSummary
                                                  } else {
                                                    // Fallback: Check description (old approach)
                                                    const rawDesc =
                                                      (task.description as any) ||
                                                      ''
                                                    const hvacMatch =
                                                      rawDesc.match(
                                                        /\[HVAC_SUMMARY\] ([\s\S]*)$/
                                                      )
                                                    if (
                                                      hvacMatch &&
                                                      hvacMatch[1]
                                                    ) {
                                                      try {
                                                        payload = JSON.parse(
                                                          hvacMatch[1]
                                                        )
                                                      } catch (e) {
                                                        payload = null
                                                      }
                                                    }
                                                  }

                                                  const isSummaryVisible =
                                                    (payload?.spacesCount > 0) ||
                                                    (payload?.spaces?.length > 0) ||
                                                    ((hvacSummary?.count ?? 0) > 0)

                                                  return (
                                                    <div className='flex flex-wrap gap-1'>
                                                      <Button
                                                        size='sm'
                                                        variant='outline'
                                                        className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                        onClick={() =>
                                                          router.push(
                                                            `/premium-calculator/space?projectId=${project.id}&taskId=${task.id}`
                                                          )
                                                        }
                                                      >
                                                        <b>
                                                          Head Load Calculator
                                                        </b>
                                                      </Button>
                                                      {/* Download Excel button - only show when Summary is visible */}
                                                      {isSummaryVisible && (
                                                      <>
                                                        <Button
                                                          size='sm'
                                                          variant='outline'
                                                          className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                          onClick={async () => {
                                                            try {
                                                              toast.success(
                                                                'Preparing Download - Exporting HVAC results to Excel...'
                                                              )
                                                              const response =
                                                                await api.get(
                                                                  `/api/projects/${project.id}/hvac/export`,
                                                                  {
                                                                    responseType:
                                                                      'blob'
                                                                  }
                                                                )
                                                              if (
                                                                response.status ===
                                                                200
                                                              ) {
                                                                const blob =
                                                                  new Blob(
                                                                    [
                                                                      response.data
                                                                    ],
                                                                    {
                                                                      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                                                                    }
                                                                  )
                                                                const url =
                                                                  window.URL.createObjectURL(
                                                                    blob
                                                                  )
                                                                const a =
                                                                  document.createElement(
                                                                    'a'
                                                                  )
                                                                a.href = url
                                                                const safeProjectName = (project.name || 'Project').replace(/[^a-zA-Z0-9]/g, '_')
                                                                const filename = `${safeProjectName}_HVAC_Results_${new Date().toISOString().split('T')[0]}.xlsx`
                                                                a.download =
                                                                  filename
                                                                document.body.appendChild(
                                                                  a
                                                                )
                                                                a.click()
                                                                document.body.removeChild(
                                                                  a
                                                                )
                                                                window.URL.revokeObjectURL(
                                                                  url
                                                                )
                                                                toast.success(
                                                                  'Download Started - HVAC results Excel is downloading.'
                                                                )
                                                              } else {
                                                                toast.error(
                                                                  'Could not export HVAC results.'
                                                                )
                                                              }
                                                            } catch (e) {
                                                              toast.error(
                                                                'Could not export HVAC results.'
                                                              )
                                                            }
                                                          }}
                                                        >
                                                          <Download className='h-10 w-4 mr-2' />
                                                          Download Excel
                                                        </Button>
                                                         <Button
                                                          size='sm'
                                                          variant='outline'
                                                          className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                          onClick={async () => {
                                                            try {
                                                              toast.success(
                                                                'Preparing Download - Exporting HVAC results to Excel...'
                                                              )
                                                              const response =
                                                                await api.get(
                                                                  `/api/projects/${project.id}/hvac/exportSummary`,
                                                                  {
                                                                    responseType:
                                                                      'blob'
                                                                  }
                                                                )
                                                              if (
                                                                response.status ===
                                                                200
                                                              ) {
                                                                const blob =
                                                                  new Blob(
                                                                    [
                                                                      response.data
                                                                    ],
                                                                    {
                                                                      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                                                                    }
                                                                  )
                                                                const url =
                                                                  window.URL.createObjectURL(
                                                                    blob
                                                                  )
                                                                const a =
                                                                  document.createElement(
                                                                    'a'
                                                                  )
                                                                a.href = url
                                                                const safeProjectName = (project.name || 'Project').replace(/[^a-zA-Z0-9]/g, '_')
                                                                const filename = `${safeProjectName}_Heat_Load_Summary_${new Date().toISOString().split('T')[0]}.xlsx`
                                                                a.download =
                                                                  filename
                                                                document.body.appendChild(
                                                                  a
                                                                )
                                                                a.click()
                                                                document.body.removeChild(
                                                                  a
                                                                )
                                                                window.URL.revokeObjectURL(
                                                                  url
                                                                )
                                                                toast.success(
                                                                  'Download Started - Heat Load Summary Excel is downloading.'
                                                                )
                                                              } else {
                                                                toast.error(
                                                                  'Could not export Heat Load Summary.'
                                                                )
                                                              }
                                                            } catch (e) {
                                                              toast.error(
                                                                'Could not export Heat Load Summary.'
                                                              )
                                                            }
                                                          }}
                                                        >
                                                          <Download className='h-10 w-4 mr-2' />
                                                          Download Summary Excel
                                                        </Button>
                                                        <Button
                                                          size='sm'
                                                          variant='outline'
                                                          className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                          onClick={() =>
                                                            router.push(`/premium-calculator/space/summary-preview?projectId=${project.id}`)
                                                          }
                                                        >
                                                          <Eye className='h-4 w-4 mr-2' />
                                                          Preview Summary
                                                        </Button>
                                                      </>                                                    
                                                      )}
                                                      {/* Show Summary button only when HVAC calculations exist */}
                                                      {(() => {
                                                        // Get HVAC summary - prioritize hvacSummary field, fallback to description
                                                        const taskWithSummary =
                                                          task as any
                                                        let payload: any =
                                                          null

                                                        // First, try to get from hvacSummary field (new approach)
                                                        if (
                                                          taskWithSummary.hvacSummary &&
                                                          typeof taskWithSummary.hvacSummary ===
                                                          'object'
                                                        ) {
                                                          payload =
                                                            taskWithSummary.hvacSummary
                                                        } else {
                                                          // Fallback: Check description (old approach)
                                                          const rawDesc =
                                                            (task.description as any) ||
                                                            ''
                                                          const hvacMatch =
                                                            rawDesc.match(
                                                              /\[HVAC_SUMMARY\] ([\s\S]*)$/
                                                            )
                                                          if (
                                                            hvacMatch &&
                                                            hvacMatch[1]
                                                          ) {
                                                            try {
                                                              payload =
                                                                JSON.parse(
                                                                  hvacMatch[1]
                                                                )
                                                            } catch (e) {
                                                              payload = null
                                                            }
                                                          }
                                                        }

                                                        if (
                                                          payload?.spacesCount >
                                                          0
                                                        ) {
                                                          return (
                                                            <Button
                                                              className='h-10'
                                                              size='sm'
                                                              variant='secondary'
                                                              onClick={() => {
                                                                // Just toggle visibility — hvacSummary is already
                                                                // populated (with overallResults) by loadHvac
                                                                setShowHvacSummary(
                                                                  !showHvacSummary
                                                                )
                                                              }}
                                                            >
                                                              {showHvacSummary
                                                                ? 'Hide'
                                                                : 'Summary'}
                                                            </Button>
                                                          )
                                                        }
                                                        return null
                                                      })()}
                                                    </div>
                                                  )
                                                })()
                                                : null}
                                              {isDuctworkStage &&
                                                (task.title?.includes(
                                                  'Execution'
                                                ) ||
                                                  task.name?.includes(
                                                    'Execution'
                                                  )) && (
                                                  <div className='flex flex-wrap gap-1'>
                                                    <Button
                                                      size='sm'
                                                      variant='outline'
                                                      className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                      onClick={() =>
                                                        router.push(
                                                          `/premium-calculator?projectId=${project.id}&taskId=${task.id}`
                                                        )
                                                      }
                                                    >
                                                      <b> Duct Sizing</b>
                                                    </Button>
                                                    <Button
                                                      size='sm'
                                                      variant='outline'
                                                      className='text-xs dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                      onClick={() =>
                                                        handleDownloadDuctData(
                                                          task
                                                        )
                                                      }
                                                    >
                                                      <Download className='h-10 w-4 mr-2' />
                                                      Download Excel
                                                    </Button>
                                                  </div>
                                                )}
                                              {/* System Type Recommendation button for Execution task */}
                                              {(() => {
                                                const isSystemRecommendationStage =
                                                  activeStageData?.name ===
                                                  'System Type Recommendation' ||
                                                  activeStageData?.title ===
                                                  'System Type Recommendation'
                                                const isExecutionTask =
                                                  task.title?.includes(
                                                    'Execution'
                                                  ) ||
                                                  task.name?.includes(
                                                    'Execution'
                                                  )
                                                if (
                                                  isSystemRecommendationStage &&
                                                  isExecutionTask
                                                ) {
                                                  return (
                                                    <Button
                                                      size='sm'
                                                      variant='outline'
                                                      className='text-xs h-10 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground'
                                                      onClick={() =>
                                                        router.push(
                                                          `/recommendations?projectId=${project.id}&taskId=${task.id}`
                                                        )
                                                      }
                                                    >
                                                      Recommendations
                                                    </Button>
                                                  )
                                                }
                                                return null
                                              })()}
                                            </>
                                          )
                                        })()}
                                        <Button
                                          size='sm'
                                          variant='ghost'
                                          className='h-10'
                                          onClick={() => handleEditTask(task)}
                                        >
                                          <Edit className='h-4 w-4' />
                                        </Button>
                                        <Button
                                          size='sm'
                                          className='h-10'
                                          variant='ghost'
                                          disabled={
                                            task.title?.includes('Execution') ||
                                            task.name?.includes('Execution') ||
                                            task.title?.includes('Planning') ||
                                            task.name?.includes('Planning') ||
                                            task.title?.includes('Review') ||
                                            task.name?.includes('Review') ||
                                            task.status === 'completed'
                                          }
                                          onClick={() =>
                                            setDeleteTaskConfirm({ open: true, taskId: task.id })
                                          }
                                        >
                                          <Trash2 className='h-4 w-4' />
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Selected Products for System Type Recommendation - Execution task only */}
                                    {(() => {
                                      const isSystemRecommendationStage =
                                        activeStageData?.name ===
                                        'System Type Recommendation' ||
                                        activeStageData?.title ===
                                        'System Type Recommendation'
                                      const isExecutionTask =
                                        task.title?.includes('Execution') ||
                                        task.name?.includes('Execution')
                                      if (
                                        !isSystemRecommendationStage ||
                                        !isExecutionTask
                                      )
                                        return null

                                      // Get selected products - prioritize new selectedProducts field, fallback to description for backward compatibility
                                      let selectedProducts: any[] = []

                                      // First, try to get from selectedProducts field (new approach)
                                      if (
                                        task.selectedProducts &&
                                        Array.isArray(task.selectedProducts)
                                      ) {
                                        selectedProducts =
                                          task.selectedProducts as any[]
                                      } else {
                                        // Fallback: Check if there are existing selected products in description (old approach)
                                        const rawDesc =
                                          (task.description as any) || ''
                                        if (
                                          rawDesc.includes(
                                            '[SELECTED_PRODUCTS]'
                                          )
                                        ) {
                                          try {
                                            const productsMatch = rawDesc.match(
                                              /\[SELECTED_PRODUCTS\] ([\s\S]*)$/
                                            )
                                            if (
                                              productsMatch &&
                                              productsMatch[1]
                                            ) {
                                              selectedProducts = JSON.parse(
                                                productsMatch[1]
                                              )
                                            }
                                          } catch (e) {
                                            console.error(
                                              'Error parsing selected products from description:',
                                              e
                                            )
                                          }
                                        }
                                      }

                                      if (selectedProducts.length > 0) {
                                        return (
                                          <div className='mt-3 p-3 border rounded-md bg-blue-50'>
                                            <div className='flex items-center justify-between mb-3'>
                                              <span className='text-sm font-medium text-blue-900'>
                                                Selected AC Systems
                                              </span>
                                            </div>
                                            <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
                                              {selectedProducts.map(
                                                (
                                                  product: any,
                                                  index: number
                                                ) => {
                                                  const deleteKey = `${task.id}-${index}`
                                                  const isDeleting =
                                                    deletingProduct[
                                                    deleteKey
                                                    ] || false

                                                  return (
                                                    <div
                                                      key={index}
                                                      className='p-2 border rounded-md bg-white relative'
                                                    >
                                                      <div className='flex items-center justify-between mb-1'>
                                                        <span className='text-xs font-medium text-blue-900'>
                                                          {product.name}
                                                        </span>
                                                        <div className='flex items-center gap-1'>
                                                          <Badge
                                                            variant='outline'
                                                            className='text-xs'
                                                          >
                                                            {product.brand}
                                                          </Badge>
                                                          <Button
                                                            size='sm'
                                                            variant='ghost'
                                                            onClick={() =>
                                                              handleDeleteProduct(
                                                                task.id,
                                                                index,
                                                                selectedProducts
                                                              )
                                                            }
                                                            disabled={
                                                              isDeleting
                                                            }
                                                            className='h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed'
                                                            title='Delete product'
                                                          >
                                                            {isDeleting ? (
                                                              <Loader2 className='h-3 w-3 animate-spin' />
                                                            ) : (
                                                              <Trash2 className='h-3 w-3' />
                                                            )}
                                                          </Button>
                                                        </div>
                                                      </div>
                                                      <div className='space-y-1 text-xs text-blue-700'>
                                                        <div className='flex items-center justify-between'>
                                                          <span>Capacity:</span>
                                                          <span className='font-semibold'>
                                                            {product.capacity}{' '}
                                                            TR
                                                          </span>
                                                        </div>
                                                        <div className='flex items-center justify-between'>
                                                          <span>
                                                            Efficiency:
                                                          </span>
                                                          <span className='font-semibold'>
                                                            {product.efficiency}
                                                          </span>
                                                        </div>
                                                        <div className='flex items-center justify-between'>
                                                          <span>Price:</span>
                                                          <span className='font-semibold'>
                                                            {formatCurrency(
                                                              product.price || 0
                                                            )}
                                                          </span>
                                                        </div>
                                                      </div>
                                                      <div className='mt-2 pt-1 border-t border-blue-200'>
                                                        <Button
                                                          size='sm'
                                                          variant='outline'
                                                          onClick={() => {
                                                            setSelectedProduct(
                                                              product
                                                            )
                                                            setShowProductModal(
                                                              true
                                                            )
                                                          }}
                                                          className='w-full text-xs h-6'
                                                        >
                                                          <Eye className='h-3 w-3 mr-1' />
                                                          View Details
                                                        </Button>
                                                      </div>
                                                    </div>
                                                  )
                                                }
                                              )}
                                            </div>
                                          </div>
                                        )
                                      }
                                      return null
                                    })()}

                                    {/* HVAC total result shown on Execution task in Heat Load stage - only when Summary button is clicked */}
                                    {(() => {
                                      const isHeatLoadStage =
                                        activeStageData?.name ===
                                        'Heat Load Calculation' ||
                                        activeStageData?.title ===
                                        'Heat Load Calculation' ||
                                        activeStageData?.order === 2
                                      const isExecutionTask =
                                        task.title?.includes('Execution') ||
                                        task.name?.includes('Execution')
                                      if (
                                        !isHeatLoadStage ||
                                        !isExecutionTask ||
                                        !showHvacSummary
                                      )
                                        return null
                                      return (
                                        <>
                                        <div className='mt-3 p-3 border rounded-md bg-white'>
                                          <div className='flex items-center justify-between'>
                                            <span className='text-sm font-medium text-gray-900'>
                                              HVAC Summary
                                            </span>
                                            {hvacLoading && (
                                              <span className='text-xs text-blue-600'>
                                                Loading...
                                              </span>
                                            )}
                                          </div>
                                          {!hvacLoading && hvacSummary && (
                                            <div className='mt-2 space-y-2 text-xs text-gray-700'>
                                              <div className='flex items-center justify-between'>
                                                <span>Total Spaces</span>
                                                <span className='font-semibold'>
                                                  {hvacSummary.count}
                                                </span>
                                              </div>
                                              {hvacSummary.totalArea &&
                                                (() => {
                                                  // Convert totalArea from storage format (Imperial) to display format
                                                  const displayArea =
                                                    convertStoredAreaToDisplay(
                                                      hvacSummary.totalArea,
                                                      unitSystem,
                                                      2
                                                    )
                                                  const areaUnit =
                                                    getAreaUnitLabel(unitSystem)
                                                  return (
                                                    <div className='flex items-center justify-between'>
                                                      <span>Total Area</span>
                                                      <span className='font-semibold'>
                                                        {formatToPrecision(
                                                          displayArea,
                                                          CalculationType.AREA
                                                        )}{' '}
                                                        {areaUnit}
                                                      </span>
                                                    </div>
                                                  )
                                                })()}
                                              {hvacSummary.summerTR && (
                                                <div className='flex items-center justify-between'>
                                                  <span>
                                                    Summer Cooling Load
                                                  </span>
                                                  <span className='font-semibold'>
                                                    {formatToPrecision(
                                                      hvacSummary.summerTR,
                                                      CalculationType.POWER
                                                    )}{' '}
                                                    TR
                                                  </span>
                                                </div>
                                              )}
                                              {hvacSummary.monsoonTR && (
                                                <div className='flex items-center justify-between'>
                                                  <span>
                                                    Monsoon Cooling Load
                                                  </span>
                                                  <span className='font-semibold'>
                                                    {formatToPrecision(
                                                      hvacSummary.monsoonTR,
                                                      CalculationType.POWER
                                                    )}{' '}
                                                    TR
                                                  </span>
                                                </div>
                                              )}
                                              {hvacSummary.winterTR && (
                                                <div className='flex items-center justify-between'>
                                                  <span>
                                                    Winter Cooling Load
                                                  </span>
                                                  <span className='font-semibold'>
                                                    {formatToPrecision(
                                                      hvacSummary.winterTR,
                                                      CalculationType.POWER
                                                    )}{' '}
                                                    TR
                                                  </span>
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                        {/* {hvacSummary?.overallResults && (
                                          <OverallResultsWidget
                                            data={hvacSummary.overallResults}
                                            projectId={projectId}
                                            unitSystem={unitSystem}
                                            isLoadingUnit={isUnitLoading}
                                            className='mt-4'
                                          />
                                        )} */}
                                        </>
                                      )
                                    })()}

                                    {/* Duct total result shown on Execution task in Ductwork Planning stage - only when Summary button is clicked */}
                                    {(() => {
                                      const isDuctworkStage =
                                        activeStageData?.name ===
                                        'Ductwork Planning' ||
                                        activeStageData?.title ===
                                        'Ductwork Planning'
                                      const isExecutionTask =
                                        task.title?.includes('Execution') ||
                                        task.name?.includes('Execution')
                                      if (
                                        !isDuctworkStage ||
                                        !isExecutionTask ||
                                        !showDuctSummary
                                      )
                                        return null

                                      // Parse duct summary from task description
                                      const rawDesc =
                                        (task.description as any) || ''
                                      const ductMatch = rawDesc.match(
                                        /\[DUCT_SUMMARY\] ([\s\S]*)$/
                                      )
                                      let ductSummary = null
                                      if (ductMatch && ductMatch[1]) {
                                        try {
                                          const payload = JSON.parse(
                                            ductMatch[1]
                                          )
                                          ductSummary = {
                                            ductsCount:
                                              payload?.ductsCount || 0,
                                            totalArea: payload?.totalArea,
                                            totalPerimeter:
                                              payload?.totalPerimeter,
                                            unit: payload?.unit || 'SI'
                                          }
                                        } catch {
                                          ductSummary = null
                                        }
                                      }

                                      if (
                                        !ductSummary ||
                                        ductSummary.ductsCount === 0
                                      )
                                        return null

                                      return (
                                        <div className='mt-3 p-3 border rounded-md bg-green-50'>
                                          <div className='flex items-center justify-between'>
                                            <span className='text-sm font-medium text-green-900'>
                                              Duct Summary
                                            </span>
                                          </div>
                                          <div className='mt-2 space-y-2 text-xs text-green-700'>
                                            <div className='flex items-center justify-between'>
                                              <span>Ducts Calculated</span>
                                              <span className='font-semibold'>
                                                {ductSummary.ductsCount}
                                              </span>
                                            </div>
                                            {ductSummary.totalArea && (
                                              <div className='flex items-center justify-between'>
                                                <span>Total Area</span>
                                                <span className='font-semibold'>
                                                  {formatToPrecision(
                                                    ductSummary.totalArea,
                                                    CalculationType.AREA
                                                  )}{' '}
                                                  {ductSummary.unit === 'SI'
                                                    ? 'm²'
                                                    : 'ft²'}
                                                </span>
                                              </div>
                                            )}
                                            {ductSummary.totalPerimeter && (
                                              <div className='flex items-center justify-between'>
                                                <span>Total Perimeter</span>
                                                <span className='font-semibold'>
                                                  {formatToPrecision(
                                                    ductSummary.totalPerimeter,
                                                    CalculationType.AREA
                                                  )}{' '}
                                                  {ductSummary.unit === 'SI'
                                                    ? 'm'
                                                    : 'ft'}
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      )
                                    })()}
                                  </div>
                                </div>
                              )
                            })
                          )}
                        </div>

                        {/* Pipe Recommendation Stage */}
                        {(() => {
                          const isPipeStage =
                            activeStageData.name === 'Pipe Recommendation' ||
                            activeStageData.title === 'Pipe Recommendation'
                          
                          if (isPipeStage) {
                            let savedPipeData = null;
                            try {
                              if (activeStageData.deliverables && Array.isArray(activeStageData.deliverables)) {
                                // Find the first entry that is a JSON object (starts with '{') — skip plain-text labels
                                const jsonEntry = activeStageData.deliverables.find(
                                  (d: any) => typeof d === 'string' && d.trim().startsWith('{')
                                )
                                if (jsonEntry) {
                                  savedPipeData = JSON.parse(jsonEntry)
                                } else if (activeStageData.deliverables.length > 0 && typeof activeStageData.deliverables[0] === 'object') {
                                  savedPipeData = activeStageData.deliverables[0]
                                }
                              }
                            } catch (e) {
                              console.error("Failed to parse pipe data from deliverables", e);
                            }

                            return (
                              <div className="mt-6 border-t pt-4">
                                <PipeRecommendationView
                                  hvacSummary={hvacSummary}
                                  projectId={projectId}
                                  stageId={activeStageData.id}
                                  savedData={savedPipeData}
                                  isLoading={hvacLoading}
                                />
                              </div>
                            )
                          }
                          return null
                        })()}

                        {/* Procurement Stage */}
                        {(() => {
                          const isProcurementStage =
                            (activeStageData.name === 'Procurement' ||
                              activeStageData.title === 'Procurement' ||
                              activeStageData.order === 5) &&
                            activeStageData.name !== 'Equipment Procurement' &&
                            activeStageData.title !== 'Equipment Procurement' &&
                            activeStageData.name !== 'System Type Recommendation' &&
                            activeStageData.title !== 'System Type Recommendation'

                          if (isProcurementStage) {
                            // Extract recommended item IDs if available from System Type Recommendation stage
                            let recommendedItemIds: string[] = []
                            const systemRecommendationStage =
                              project?.workflowStages?.find(
                                stage =>
                                  stage.name === 'System Type Recommendation' ||
                                  stage.title === 'System Type Recommendation'
                              )

                            if (systemRecommendationStage) {
                              // Find the Execution task in System Type Recommendation stage
                              const executionTask =
                                systemRecommendationStage.tasks?.find(
                                  (task: any) =>
                                    task.title?.includes('Execution') ||
                                    task.name?.includes('Execution')
                                )

                              if (executionTask) {
                                // Get selected products - prioritize new selectedProducts field, fallback to description
                                const taskWithProducts = executionTask as any
                                if (
                                  taskWithProducts.selectedProducts &&
                                  Array.isArray(taskWithProducts.selectedProducts)
                                ) {
                                  const selectedACSystems = taskWithProducts.selectedProducts as any[];
                                  console.log("selectedACSystems", selectedACSystems);
                                  recommendedItemIds = selectedACSystems
                                    .map((product: any) => product.id)
                                    .filter((id: any) => id != null)
                                } else {
                                  // Fallback: Check if there are existing selected products in description (old approach)
                                  const rawDesc = (taskWithProducts.description as any) || ""
                                  if (rawDesc.includes("[SELECTED_PRODUCTS]")) {
                                    try {
                                      const productsMatch = rawDesc.match(
                                        /\[SELECTED_PRODUCTS\] ([\s\S]*)$/
                                      )
                                      if (productsMatch && productsMatch[1]) {
                                        const selectedACSystems = JSON.parse(productsMatch[1])
                                        recommendedItemIds = selectedACSystems
                                          .map((product: any) => product.id)
                                          .filter((id: any) => id != null)
                                      }
                                    } catch (e) {
                                      console.error(
                                        "Error parsing selected products from description:",
                                        e
                                      )
                                    }
                                  }
                                }
                              }
                            }

                            return (
                              <Card className='mt-6'>
                                <CardHeader>
                                  <CardTitle>Procurement Management</CardTitle>
                                  <CardDescription>
                                    Manage procurement items and quantities for
                                    this project
                                  </CardDescription>
                                </CardHeader>
                                <CardContent>
                                  <ProcurementManagement
                                    projectId={projectId}
                                    stageId={activeStageData.id}
                                    stageName={activeStageData.title}
                                    recommendedItemIds={
                                      recommendedItemIds.length > 0
                                        ? recommendedItemIds
                                        : undefined
                                    }
                                  />
                                </CardContent>
                              </Card>
                            )
                          }
                          return null
                        })()}

                        {/* Installation Management Stage - Show selected inventory items */}
                        {/* {activeStageData.name === "Inventory Management" && (
                      <Card className="mt-6">
                        <CardHeader>
                          <CardTitle>Project Inventory Items</CardTitle>
                          <CardDescription>
                            Items selected for installation in this project
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <InventoryManagement
                            projectId={projectId}
                            stageId={activeStageData.id}
                            stageName={activeStageData.title}
                          />
                        </CardContent>
                      </Card>
                    )} */}

                        {/* Stage Deliverables — skip raw JSON blobs stored by tool stages */}
                        {(() => {
                          const visibleDeliverables = (activeStageData.deliverables || []).filter((d: any) => {
                            const s = (typeof d === 'string' ? d : '').trim()
                            return s.length > 0 && !s.startsWith('{') && !s.startsWith('[')
                          })
                          return visibleDeliverables.length > 0 ? (
                            <div className='mt-6'>
                              <h4 className='font-medium mb-3'>
                                Stage Deliverables
                              </h4>
                              <div className='grid grid-cols-1 md:grid-cols-3 gap-2'>
                                {visibleDeliverables.map(
                                  (deliverable: any, index: number) => (
                                    <div
                                      key={index}
                                      className='flex items-center space-x-2 text-sm'
                                    >
                                      <CheckCircle2 className='h-4 w-4 text-green-600' />
                                      <span>{deliverable}</span>
                                    </div>
                                  )
                                )}
                              </div>
                            </div>
                          ) : null
                        })()}
                      </CardContent>
                    </Card>
                  )}
                </>
              )}

              {/* Access Denied Message */}
              {activeStageData && !canUserAccessStage(activeStageData) && (
                <Card className='mt-6'>
                  <CardContent className='text-center py-8'>
                    <div className='text-gray-500'>
                      <User className='h-12 w-12 mx-auto mb-4 text-gray-300' />
                      <h3 className='text-lg font-medium mb-2'>
                        Access Restricted
                      </h3>
                      <p className='text-sm'>
                        You don't have access to this stage. Contact your
                        administrator to be assigned to this stage.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Stage Actions */}
              {activeStageData && canUserAccessStage(activeStageData) && (
                <Card className='mt-6' id="stage-actions">
                  <CardHeader>
                    <CardTitle className='font-semibold tracking-tight text-xl'>
                      Stage Actions
                    </CardTitle>
                    <CardDescription>
                      Available actions for this stage
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className='flex flex-wrap gap-2'>
                      {activeStageData.status === 'pending' && (
                        <Button
                          onClick={() => handleStartStage(activeStageData.id)}
                          disabled={stageActionLoading.start}
                        >
                          {stageActionLoading.start ? (
                            <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                          ) : (
                            <Play className='mr-2 h-4 w-4' />
                          )}
                          {stageActionLoading.start
                            ? 'Starting...'
                            : 'Start Stage'}
                        </Button>
                      )}
                      {activeStageData.status === 'in_progress' && (
                        <>
                          <Button
                            onClick={() =>
                              handleCompleteStage(activeStageData.id)
                            }
                            // disabled={!isStageUnlocked(activeStageData) || stageActionLoading.complete || (!hvacCalculationsCompleted && (activeStageData.name === "Heat Load Calculation" || activeStageData.title === "Heat Load Calculation" || activeStageData.order === 2))}
                            title={
                              !hvacCalculationsCompleted &&
                                (activeStageData.name ===
                                  'Heat Load Calculation' ||
                                  activeStageData.title ===
                                  'Heat Load Calculation' ||
                                  activeStageData.order === 2)
                                ? 'Complete HVAC calculations first'
                                : ''
                            }
                          >
                            {stageActionLoading.complete ? (
                              <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                            ) : (
                              <CheckCircle2 className='mr-2 h-4 w-4' />
                            )}
                            {stageActionLoading.complete
                              ? 'Completing...'
                              : 'Mark Complete'}
                          </Button>
                          <Button
                            variant='outline'
                            onClick={() => handlePauseStage(activeStageData.id)}
                            disabled={stageActionLoading.pause}
                          >
                            {stageActionLoading.pause ? (
                              <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                            ) : (
                              <Pause className='mr-2 h-4 w-4' />
                            )}
                            {stageActionLoading.pause
                              ? 'Pausing...'
                              : 'Pause Stage'}
                          </Button>
                        </>
                      )}
                      {activeStageData.status === 'completed' && (
                        <Button
                          variant='outline'
                          onClick={() => {
                            console.log(
                              'Reopen button clicked, current loading state:',
                              stageActionLoading
                            )
                            handleReopenStage(activeStageData.id)
                          }}
                          disabled={stageActionLoading.reopen}
                        >
                          {stageActionLoading.reopen ? (
                            <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                          ) : (
                            <RotateCcw className='mr-2 h-4 w-4' />
                          )}
                          {stageActionLoading.reopen
                            ? 'Reopening...'
                            : 'Reopen Stage'}
                        </Button>
                      )}

                      {/* Add Documents - Available on all stages */}
                      <DiagramFileUpload
                        projectId={projectId}
                        stageId={activeStageData.id}
                        stageTitle={activeStageData.title}
                        onUploadSuccess={() => {
                          toast.success('Documents uploaded successfully')
                        }}
                      >
                        <Button variant='outline'>
                          <Upload className='mr-2 h-4 w-4' />
                          Add Documents
                        </Button>
                      </DiagramFileUpload>

                      {/* View Documents - Available on all stages */}
                      <DiagramViewer
                        projectId={projectId}
                        stageId={activeStageData.id}
                        stageTitle={activeStageData.title}
                      >
                        <Button variant='outline'>
                          <Eye className='mr-2 h-4 w-4' />
                          View Documents
                        </Button>
                      </DiagramViewer>

                      <Button
                        variant='outline'
                        onClick={() =>
                          handleExportStageReport(activeStageData.id)
                        }
                      >
                        <Download className='mr-2 h-4 w-4' />
                        Export Stage Report
                      </Button>

                      <Dialog
                        open={showAssignTeam}
                        onOpenChange={open => {
                          setShowAssignTeam(open)
                          if (!open) {
                            resetTeamAssignmentForm()
                          }
                        }}
                      >
                        <DialogTrigger asChild>
                          <Button variant='outline'>
                            <Users className='mr-2 h-4 w-4' />
                            Assign Team
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-lg flex flex-col p-0 gap-0">
                          <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
                            <DialogTitle>Assign Team Member</DialogTitle>
                            <DialogDescription>
                              Assign a team member to {activeStageData.title}
                            </DialogDescription>
                          </DialogHeader>
                          <div className='px-6 py-5 space-y-4'>
                            <div className="space-y-1.5">
                              <Label htmlFor='team-member'>Team Member</Label>
                              <Select
                                value={selectedTeamMember}
                                onValueChange={setSelectedTeamMember}
                              >
                                <SelectTrigger className='w-full bg-background border-border text-foreground'>
                                  <SelectValue placeholder='Select team member' />
                                </SelectTrigger>
                                <SelectContent className="bg-card border-border">
                                  {teamMembers
                                    ?.filter((i: any) => i?.role !== 'worker' && i?.role !== 'technician')
                                    .map(member => (
                                      <SelectItem key={member.id} value={member.id} className="text-foreground hover:bg-accent">
                                        {member.firstName} {member.lastName} - {member.role}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor='assignment-notes'>Assignment Notes</Label>
                              <Textarea
                                id='assignment-notes'
                                placeholder='Add any specific instructions or notes for this assignment...'
                                value={assignmentNotes}
                                onChange={e => setAssignmentNotes(e.target.value)}
                                disabled={assigningTeam}
                                className="resize-none"
                                rows={4}
                              />
                            </div>
                          </div>
                          <DialogFooter className="px-6 py-4 border-t shrink-0">
                            <Button
                              variant='outline'
                              onClick={() => setShowAssignTeam(false)}
                              disabled={assigningTeam}
                            >
                              Cancel
                            </Button>
                            <Button
                              onClick={() => handleAssignTeam(activeStageData.id)}
                              disabled={assigningTeam || !selectedTeamMember}
                            >
                              {assigningTeam ? (
                                <>
                                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                                  Assigning...
                                </>
                              ) : (
                                'Assign Team Member'
                              )}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Edit Task Dialog */}
          <Dialog
            open={showEditTask}
            onOpenChange={open => {
              setShowEditTask(open)
              if (!open) {
                resetEditTaskForm()
              }
            }}
          >
            <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh] p-0 gap-0">
              <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
                <DialogTitle>Edit Task</DialogTitle>
                <DialogDescription>Update task details</DialogDescription>
              </DialogHeader>
              <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor='edit-task-title'>Task Title</Label>
                  <Input
                    id='edit-task-title'
                    value={newTask.title}
                    readOnly
                    className='bg-muted cursor-not-allowed text-muted-foreground'
                    placeholder='Task title cannot be edited'
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor='edit-task-description'>Description</Label>
                  <Textarea
                    id='edit-task-description'
                    value={newTask.description}
                    onChange={e => {
                      setNewTask({ ...newTask, description: e.target.value })
                      clearEditTaskFieldError('description')
                    }}
                    placeholder='Enter task description'
                    className={getEditTaskFieldError('description') ? 'border-red-500' : ''}
                  />
                  {getEditTaskFieldError('description') && (
                    <p className='text-sm text-red-600'>{getEditTaskFieldError('description')}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Priority <span className='text-red-500'>*</span></Label>
                    <Select
                      value={editingTask?.priority || 'medium'}
                      onValueChange={val => {
                        setEditingTask({ ...editingTask, priority: val })
                        clearEditTaskFieldError('priority')
                      }}
                    >
                      <SelectTrigger className="bg-background border-border text-foreground">
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        <SelectItem value='low' className="text-foreground hover:bg-accent">Low</SelectItem>
                        <SelectItem value='medium' className="text-foreground hover:bg-accent">Medium</SelectItem>
                        <SelectItem value='high' className="text-foreground hover:bg-accent">High</SelectItem>
                        <SelectItem value='critical' className="text-foreground hover:bg-accent">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                    {getEditTaskFieldError('priority') && (
                      <p className='text-sm text-red-600'>{getEditTaskFieldError('priority')}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assignee <span className='text-red-500'>*</span></Label>
                    <Select
                      value={editingTask?.assigneeId || 'unassigned'}
                      onValueChange={val => {
                        if (val === '__add_assignee__') {
                          setIsAddAssigneeOpen(true)
                          return
                        }
                        setEditingTask({ ...editingTask, assigneeId: val })
                        clearEditTaskFieldError('assigneeId')
                      }}
                    >
                      <SelectTrigger className="bg-background border-border text-foreground">
                        <SelectValue placeholder="Select assignee" />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        <SelectItem value='__add_assignee__' className="text-primary font-medium border-b mb-1 pb-2 hover:bg-accent">+ Add new user</SelectItem>
                        <SelectItem value='unassigned' className="text-foreground hover:bg-accent">No assignee</SelectItem>
                        {teamMembers.map(member => (
                          <SelectItem key={member.id} value={member.id} className="text-foreground hover:bg-accent">
                            {member.firstName} {member.lastName} - {member.role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {getEditTaskFieldError('assigneeId') && (
                      <p className='text-sm text-red-600'>{getEditTaskFieldError('assigneeId')}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor='edit-task-due-date'>Due Date</Label>
                  <DatePicker
                    value={newTask.dueDate ? new Date(newTask.dueDate + 'T12:00:00') : undefined}
                    disabled={(date) => {
                      const today = new Date();
                      today.setHours(0,0,0,0);
                      return date < today;
                    }}
                    onChange={date => {
                      if (date) {
                        const y = date.getFullYear()
                        const m = String(date.getMonth() + 1).padStart(2, '0')
                        const d = String(date.getDate()).padStart(2, '0')
                        setNewTask({ ...newTask, dueDate: `${y}-${m}-${d}` })
                      } else {
                        setNewTask({ ...newTask, dueDate: '' })
                      }
                      clearEditTaskFieldError('dueDate')
                    }}
                    className={getEditTaskFieldError('dueDate') ? 'border-red-500' : ''}
                  />
                  {getEditTaskFieldError('dueDate') && (
                    <p className='text-sm text-red-600'>{getEditTaskFieldError('dueDate')}</p>
                  )}
                </div>
              </div>
              <DialogFooter className="px-6 py-4 border-t shrink-0">
                <Button
                  variant='outline'
                  onClick={() => setShowEditTask(false)}
                  disabled={isUpdatingTask}
                >
                  Cancel
                </Button>
                <Button onClick={handleUpdateTask} disabled={isUpdatingTask}>
                  {isUpdatingTask ? (
                    <>
                      <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                      Updating...
                    </>
                  ) : (
                    'Update Task'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Documents Dialog */}
          <Dialog open={showDocuments} onOpenChange={setShowDocuments}>
            <DialogContent className='max-w-4xl'>
              <DialogHeader>
                <DialogTitle>Stage Documents</DialogTitle>
                <DialogDescription>
                  Documents and files related to {activeStageData?.title}
                </DialogDescription>
              </DialogHeader>
              <div className='space-y-4'>
                <div className='grid grid-cols-1 md:grid-cols-2  gap-4'>
                  {activeStageData?.deliverables?.map((deliverable, index) => (
                    <div key={index} className='border rounded-lg p-4'>
                      <div className='flex items-center gap-3'>
                        <FileText className='h-8 w-8 text-blue-600' />
                        <div>
                          <h4 className='font-medium'>{deliverable}</h4>
                          <p className='text-sm text-muted-foreground'>
                            PDF Document
                          </p>
                        </div>
                      </div>
                      <div className='mt-3 flex gap-2'>
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() => handleViewDocument(deliverable)}
                        >
                          <Eye className='mr-2 h-4 w-4' />
                          View
                        </Button>
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() => handleDownloadDocument(deliverable)}
                        >
                          <Download className='mr-2 h-4 w-4' />
                          Download
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value='team' className='space-y-4'>
          <Card>
            <CardHeader>
              <CardTitle>Project Team</CardTitle>
              <CardDescription>
                Team members working on this project
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className='space-y-4'>
                {project.projectManager && (
                  <div className='flex items-center gap-4 p-4 border rounded-lg'>
                    <Avatar>
                      <AvatarFallback>
                        {getInitials(
                          `${project.projectManager.firstName} ${project.projectManager.lastName}`
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className='flex-1'>
                      <p className='font-medium'>
                        {project.projectManager.firstName}{' '}
                        {project.projectManager.lastName}
                      </p>
                      <p className='text-sm text-muted-foreground'>
                        Project Manager
                      </p>
                    </div>
                    <Badge>Manager</Badge>
                  </div>
                )}
                {assignedTeamMembers
                  .filter(
                    member =>
                      !project.projectManager ||
                      member.id !== project.projectManager.id
                  )
                  .map(member => (
                    <div
                      key={member.id}
                      className='flex items-center gap-4 p-4 border rounded-lg'
                    >
                      <Avatar>
                        <AvatarFallback>
                          {getInitials(
                            `${member.firstName} ${member.lastName}`
                          )}
                        </AvatarFallback>
                      </Avatar>
                      <div className='flex-1'>
                        <p className='font-medium'>
                          {member.firstName} {member.lastName}
                        </p>
                        <p className='text-sm text-muted-foreground'>
                          {member.email}
                        </p>
                      </div>
                      <div className='flex items-center gap-2'>
                        <Badge variant='secondary' className='capitalize'>
                          {member.role}
                        </Badge>
                        <Badge variant='outline'>Team Member</Badge>
                      </div>
                    </div>
                  ))}
                {assignedTeamMembers.length === 0 && !project.projectManager && (
                  <div className='text-center py-8 text-muted-foreground'>
                    <Users className='h-12 w-12 mx-auto mb-4 opacity-50' />
                    <p>No team members assigned to this project yet.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='activity' className='space-y-6'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center space-x-2'>
                <Activity className='h-5 w-5' />
                <span>Recent Activity</span>
              </CardTitle>
              <CardDescription>
                Track all changes and updates to this project
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className='h-[600px]'>
                <div className='space-y-4'>
                  {activities.length === 0 ? (
                    <div className='text-center py-8 text-gray-500'>
                      <Activity className='h-12 w-12 mx-auto mb-4 text-gray-300' />
                      <p>No activity yet</p>
                      <p className='text-sm'>
                        Activity will appear here as you work on the project
                      </p>
                    </div>
                  ) : (
                    activities.map(activity => (
                      <div
                        key={activity.id}
                        className='flex space-x-3 pb-4 border-b last:border-b-0'
                      >
                        <div className='flex-shrink-0'>
                          <div className='w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center'>
                            <Activity className='h-4 w-4 text-blue-600' />
                          </div>
                        </div>
                        <div className='flex-1 min-w-0'>
                          <div className='flex items-center justify-between'>
                            <p className='text-sm font-medium text-gray-900'>
                              {activity.user.firstName} {activity.user.lastName}
                            </p>
                          </div>
                          <p className='text-sm text-gray-500'>
                            {activity.description}
                          </p>
                          <p className='text-xs text-gray-400'>
                            {formatDate(new Date(activity.createdAt))}
                          </p>
                          {/* {activity.metadata && (
                            <div className="mt-2 text-xs text-gray-500">
                              <code className="bg-gray-100 px-2 py-1 rounded">{activity.action}</code>
                            </div>
                          )} */}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Product Details Modal */}
        <Dialog open={showProductModal} onOpenChange={setShowProductModal}>
          <DialogContent className='max-w-2xl'>
            <DialogHeader>
              <DialogTitle>Product Details</DialogTitle>
              {/* <DialogDescription>Complete information about {selectedProduct?.name}</DialogDescription> */}
            </DialogHeader>
            {selectedProduct && (
              <div className='space-y-6 py-4'>
                <div className='grid grid-cols-2 gap-6'>
                  <div className='space-y-4'>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Product Name
                      </Label>
                      <div className='text-lg font-semibold'>
                        {selectedProduct.name}
                      </div>
                    </div>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Brand
                      </Label>
                      <div className='text-lg'>
                        {selectedProduct.brand || 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Capacity
                      </Label>
                      <div className='text-lg font-semibold text-blue-600'>
                        {selectedProduct.capacity} TR
                      </div>
                    </div>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Efficiency
                      </Label>
                      <Badge variant='outline' className='text-sm'>
                        {selectedProduct.efficiency}
                      </Badge>
                    </div>
                  </div>
                  <div className='space-y-4'>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Price
                      </Label>
                      <div className='text-2xl font-bold text-green-600'>
                        {selectedProduct.price
                          ? formatCurrency(selectedProduct.price)
                          : 'Not specified'}
                      </div>
                    </div>
                    <div>
                      <Label className='text-sm font-medium text-gray-500'>
                        Type
                      </Label>
                      <Badge variant='secondary'>
                        {selectedProduct.type || 'AC System'}
                      </Badge>
                    </div>
                  </div>
                </div>

                {selectedProduct.description && (
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Description
                    </Label>
                    <p className='text-sm text-gray-600 mt-1'>
                      {selectedProduct.description}
                    </p>
                  </div>
                )}

                {selectedProduct.specifications && (
                  <div>
                    <Label className='text-sm font-medium text-gray-500'>
                      Specifications
                    </Label>
                    <p className='text-sm text-gray-600 mt-1'>
                      {selectedProduct.specifications}
                    </p>
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button onClick={() => setShowProductModal(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Tabs>
      <ConfirmDialog
        open={deleteTaskConfirm.open}
        onClose={() => !isDeletingTask && setDeleteTaskConfirm({ open: false, taskId: null })}
        onConfirm={async () => {
          const taskId = deleteTaskConfirm.taskId
          if (taskId) await handleDeleteTask(taskId)
          setDeleteTaskConfirm({ open: false, taskId: null })
        }}
        title="Delete Task"
        description="Are you sure you want to delete this task? This action cannot be undone."
        confirmLabel="Delete"
        loading={isDeletingTask}
        variant="destructive"
      />
      <AddUserModal
        open={isAddAssigneeOpen}
        onClose={() => setIsAddAssigneeOpen(false)}
        title="Add New User"

        onUserCreated={async (user) => {
          await fetchTeamMembers()
          setNewTask(prev => ({ ...prev, assigneeId: user.id }))
        }}
      />
    </div>
  )
}

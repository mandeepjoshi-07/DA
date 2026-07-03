"use client"

import { useState, useEffect, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Loader2, Plus, Trash2, Edit2 } from "lucide-react"
import { useMaintenanceActions } from "@/hooks/use-maintenance"
import { maintenanceFormSchema, type MaintenanceFormData, type MaintenanceTask, type ItemMaintenance } from "@/lib/validations/maintenance.validation"
import { ItemMaintenanceTable } from "@/components/maintenance/item-maintenance-table"
import { calculateItemMaintenanceSchedules, parseTemplateTasks } from "@/lib/utils/item-maintenance-scheduler"
import { validateDateRangeByFrequency, validateMinimumGapByFrequency } from "@/lib/validations/maintenance.validation"
import { projectService } from "@/lib/services/project.service"
import { userService } from "@/lib/services/user.service"
import { maintenanceTemplateService } from "@/lib/services/maintenance-template.service"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import api from "@/lib/axios"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { showErrorToast, showSuccessToast, showWarningToast } from "@/lib/utils/toast"

interface MaintenanceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  maintenanceId?: string
  initialData?: Partial<MaintenanceFormData> & {
    inventoryItem?: any
    inventoryItemId?: string
    maintenanceTemplate?: any
    maintenanceTemplateId?: string
  }
  minDate?: string
  disablePastDates?: boolean
}

export function MaintenanceFormDialog({
  open,
  onOpenChange,
  onSuccess,
  maintenanceId,
  initialData,
  minDate,
  disablePastDates,
}: MaintenanceFormDialogProps) {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([])
  const [users, setUsers] = useState<Array<{ id: string; firstName: string; lastName: string }>>([])
  const [loadingData, setLoadingData] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Stock-out maintenance state
  const [isStockOutMaintenance, setIsStockOutMaintenance] = useState(false)
  const [category, setCategory] = useState<string>("")
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("")
  const [maintenanceTemplates, setMaintenanceTemplates] = useState<Array<{ id: string; name: string; category: string | null }>>([])

  // Tasks state (kept for backward compatibility)
  const [tasks, setTasks] = useState<MaintenanceTask[]>([])
  const [editingTaskIndex, setEditingTaskIndex] = useState<number | null>(null)
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [currentTask, setCurrentTask] = useState<Partial<MaintenanceTask>>({
    name: "",
    category: "",
    assignedTo: "",
    dueDate: undefined,
    status: "pending",
  })
  // Task assignment state
  const [assigningTaskIndex, setAssigningTaskIndex] = useState<number | null>(null)
  const [assignTaskDialogOpen, setAssignTaskDialogOpen] = useState(false)
  const [selectedTaskForAssign, setSelectedTaskForAssign] = useState<number | null>(null)
  const [selectedWorkerForTask, setSelectedWorkerForTask] = useState<string>("")
  const [selectedItemMaintenanceForTaskAssign, setSelectedItemMaintenanceForTaskAssign] = useState<{ itemMaintenanceIndex: number; taskIndex: number } | null>(null)
  const [updatingTaskStatus, setUpdatingTaskStatus] = useState<{ taskIndex: number; itemMaintenanceIndex?: number } | null>(null)

  // ItemMaintenance state
  const [itemMaintenances, setItemMaintenances] = useState<ItemMaintenance[]>([])
  const [editingItemMaintenanceIndex, setEditingItemMaintenanceIndex] = useState<number | null>(null)
  const [itemMaintenanceDialogOpen, setItemMaintenanceDialogOpen] = useState(false)
  const [currentItemMaintenance, setCurrentItemMaintenance] = useState<Partial<ItemMaintenance>>({
    name: "",
    startDate: "",
    endDate: "",
    noEndDate: false,
    status: "pending",
    priority: null,
    notes: null,
    tasks: null,
  })
  const [editingTaskInItemMaintenance, setEditingTaskInItemMaintenance] = useState<{ itemMaintenanceIndex: number; taskIndex: number } | null>(null)
  const [selectedTemplateDetails, setSelectedTemplateDetails] = useState<any>(null)
  const [hasLoadedEndDate, setHasLoadedEndDate] = useState(false)

  const { createMaintenance, updateMaintenance, loading } = useMaintenanceActions()
  const { getCurrencySymbol, formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()

  const updateTitleFromTemplate = (templateName?: string) => {
    const equipment = form.getValues("equipmentName") || (initialData as any)?.inventoryItem?.name || ""
    if (!templateName) return
    const title = equipment ? `Maintenance: ${equipment} - ${templateName}` : `Maintenance: ${templateName}`
    form.setValue("title", title, { shouldValidate: true, shouldDirty: true })
  }

  const handleRegenerateSchedules = () => {
    if (!selectedTemplateDetails) {
      showWarningToast("Please select a maintenance template first")
      return
    }
    
    // Validate that we have required template details
    if (!selectedTemplateDetails.name || !selectedTemplateDetails.frequency) {
      showErrorToast("Template is missing required details (name or frequency)")
      return
    }
    
    // Enable regeneration and force a re-run of the useEffect
    setShouldRegenerateOnDateChange(true)
    
    // Force regeneration by manually calling the schedule generation logic
    const startDate = watchedStartDate && watchedStartDate instanceof Date && !isNaN(watchedStartDate.getTime())
      ? watchedStartDate
      : new Date()

    const endDate = !watchedNoEndDate && watchedEndDate && watchedEndDate instanceof Date && !isNaN(watchedEndDate.getTime())
      ? watchedEndDate
      : null

    const noEndDate = !!watchedNoEndDate

    try {
      // Generate new complete schedule
      const newSchedules = calculateItemMaintenanceSchedules(
        selectedTemplateDetails.name,
        selectedTemplateDetails.frequency,
        selectedTemplateDetails.frequencyDays,
        startDate,
        endDate,
        noEndDate,
        selectedTemplateDetails.parsedTemplateTasks
      )

      if (!newSchedules || newSchedules.length === 0) {
        showWarningToast("No schedules were generated. Please check your date range and template settings.")
        return
      }

      // Use smart merge to preserve existing data and only add new schedules
      const mergedSchedules = mergeExistingWithNewSchedules(itemMaintenances, newSchedules, endDate)
      
      setItemMaintenances(mergedSchedules)
      showSuccessToast(`Successfully generated ${mergedSchedules.length} maintenance schedules`)
    } catch (error) {
      console.error("Error generating schedules:", error)
      showErrorToast("Failed to generate schedules. Please check your template and date settings.")
    }
  }

  // Helper function to merge existing schedules with new ones - PRESERVES ALL EXISTING DATA
  const mergeExistingWithNewSchedules = (
    existingSchedules: ItemMaintenance[], 
    newSchedules: any[], 
    newEndDate: Date | null
  ): ItemMaintenance[] => {
    // If there are no existing schedules, return all new schedules
    if (!existingSchedules || existingSchedules.length === 0) {
      return newSchedules.map((schedule) => ({
        name: schedule.name,
        startDate: schedule.startDate.toISOString(),
        endDate: schedule.endDate ? schedule.endDate.toISOString() : null,
        noEndDate: schedule.noEndDate,
        tasks: schedule.tasks || null,
        status: (schedule.status || "pending") as "pending" | "scheduled" | "in_progress" | "completed",
        priority: schedule.priority || null,
        notes: schedule.notes || null,
      }))
    }

    // Find the latest end date from existing schedules
    const existingEndDates = existingSchedules
      .filter(schedule => schedule.endDate)
      .map(schedule => new Date(schedule.endDate!))
      .filter(date => !isNaN(date.getTime()))
    
    const previousEndDate = existingEndDates.length > 0 
      ? new Date(Math.max(...existingEndDates.map(d => d.getTime())))
      : null

    // If no end date specified and we have existing schedules, preserve them and add new ones
    if (!newEndDate) {
      // For infinite schedules, preserve existing and add new ones that don't overlap
      const preservedSchedules = existingSchedules.slice()
      const cutoffDate = previousEndDate || new Date(0)
      
      const newSchedulesToAdd = newSchedules
        .filter(schedule => {
          const scheduleStartDate = new Date(schedule.startDate)
          return scheduleStartDate > cutoffDate
        })
        .map((schedule) => ({
          name: schedule.name,
          startDate: schedule.startDate.toISOString(),
          endDate: schedule.endDate ? schedule.endDate.toISOString() : null,
          noEndDate: schedule.noEndDate,
          tasks: schedule.tasks || null,
          status: (schedule.status || "pending") as "pending" | "scheduled" | "in_progress" | "completed",
          priority: schedule.priority || null,
          notes: schedule.notes || null,
        }))
      
      return [...preservedSchedules, ...newSchedulesToAdd]
    }

    // If new end date is not later than previous end date, keep existing schedules
    if (previousEndDate && newEndDate <= previousEndDate) {
      return existingSchedules
    }

    // PRESERVE ALL EXISTING SCHEDULES - they contain important status and assignment data
    const preservedSchedules = existingSchedules.slice()

    // Add only new schedules that start after the previous end date
    const cutoffDate = previousEndDate || new Date(0)
    
    const newSchedulesToAdd = newSchedules
      .filter(schedule => {
        const scheduleStartDate = new Date(schedule.startDate)
        return scheduleStartDate > cutoffDate
      })
      .map((schedule) => ({
        name: schedule.name,
        startDate: schedule.startDate.toISOString(),
        endDate: schedule.endDate ? schedule.endDate.toISOString() : null,
        noEndDate: schedule.noEndDate,
        tasks: schedule.tasks || null,
        status: (schedule.status || "pending") as "pending" | "scheduled" | "in_progress" | "completed",
        priority: schedule.priority || null,
        notes: schedule.notes || null,
      }))

    return [...preservedSchedules, ...newSchedulesToAdd]
  }

  const form = useForm<MaintenanceFormData>({
    resolver: zodResolver(maintenanceFormSchema) as any,
    defaultValues: {
      title: "",
      description: "",
      equipmentName: "",
      equipmentLocation: "",
      type: "preventive",
      priority: "medium",
      scheduledDate: undefined,
      endDate: undefined,
      noEndDate: true,
      estimatedDuration: undefined,
      notes: "",
      cost: undefined,
      projectId: "",
      assignedTo: "",
      ...initialData,
    },
  })
  useEffect(() => {
    if (open) {
      loadFormData()
      
      // Set regeneration behavior based on whether this is new or existing maintenance
      if (!maintenanceId) {
        // For new maintenance, enable regeneration by default
        setShouldRegenerateOnDateChange(true)
        // Enable auto-regeneration for new maintenance
        setAutoRegenerateEnabled(true)
        
        // Reset form when opening for new maintenance (not editing)
        if (!initialData) {
          form.reset({
            title: "",
            description: "",
            equipmentName: "",
            equipmentLocation: "",
            type: "preventive",
            priority: "medium",
            scheduledDate: undefined,
            endDate: undefined,
            noEndDate: true,
            estimatedDuration: undefined,
            notes: "",
            cost: undefined,
            projectId: "",
            assignedTo: "",
          })
          form.clearErrors()
        }
      } else {
        // For existing maintenance, disable regeneration initially to preserve existing data
        setShouldRegenerateOnDateChange(false)
        // Disable auto-regeneration initially for existing maintenance
        setAutoRegenerateEnabled(false)
      }
    }
  }, [open, maintenanceId, initialData, form])

  // Helper function to parse tasks from description
  const parseTasksFromDescription = (description: string | null | undefined): MaintenanceTask[] => {
    if (!description) return []
    
    const tasks: MaintenanceTask[] = []
    const lines = description.split('\n')
    let inTasksSection = false
    let category = "General"
    
    // Try to find category from inventory item or template
    if (initialData) {
      const inventoryItem = (initialData as any).inventoryItem
      category = inventoryItem?.category || (initialData as any).maintenanceTemplate?.category || "General"
      // Initialize title from existing template for edit mode
      if ((initialData as any).maintenanceTemplate?.name) {
        updateTitleFromTemplate((initialData as any).maintenanceTemplate.name)
      }
    }
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      
      // Check if we're entering the tasks section
      if (trimmedLine.toLowerCase().includes('tasks:') || trimmedLine.toLowerCase().startsWith('tasks')) {
        inTasksSection = true
        continue
      }
      
      // If we're in tasks section, parse numbered tasks
      if (inTasksSection && trimmedLine) {
        // Match patterns like "1. Task name" or "- Task name" or just "Task name"
        const taskMatch = trimmedLine.match(/^(\d+\.|-|\*)\s*(.+)$/)
        if (taskMatch) {
          const taskName = taskMatch[2].trim()
          if (taskName) {
            tasks.push({
              name: taskName,
              category: category,
              assignedTo: undefined,
              dueDate: undefined,
              status: "pending" as const,
            })
          }
        } else if (trimmedLine && !trimmedLine.toLowerCase().includes('description')) {
          // If it's not a numbered list but still looks like a task
          tasks.push({
            name: trimmedLine,
            category: category,
            assignedTo: undefined,
            dueDate: undefined,
            status: "pending" as const,
          })
        }
      }
    }
    
    return tasks
  }

  // Helper function to remove tasks from description
  const removeTasksFromDescription = (description: string | null | undefined): string => {
    if (!description) return ""
    
    const lines = description.split('\n')
    const cleanedLines: string[] = []
    let inTasksSection = false
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      
      // Check if we're entering the tasks section
      if (trimmedLine.toLowerCase().includes('tasks:') || trimmedLine.toLowerCase().startsWith('tasks')) {
        inTasksSection = true
        continue // Skip the "Tasks:" line
      }
      
      // If we're in tasks section, skip task lines
      if (inTasksSection) {
        // Check if this is a task line (numbered or bulleted)
        const isTaskLine = /^(\d+\.|-|\*)\s*.+$/.test(trimmedLine)
        if (isTaskLine) {
          continue // Skip task lines
        } else if (trimmedLine === '') {
          // Empty line might be end of tasks section, but continue to include it
          inTasksSection = false
        } else {
          // Non-empty, non-task line - end of tasks section
          inTasksSection = false
          cleanedLines.push(line)
        }
      } else {
        cleanedLines.push(line)
      }
    }
    
    return cleanedLines.join('\n').trim()
  }

  // Helper function to process end date from itemMaintenances
  const processEndDateFromItemMaintenances = useCallback((itemMaints: ItemMaintenance[]) => {
    if (!open || !maintenanceId || hasLoadedEndDate) return
    
    if (itemMaints.length === 0) {
      // No itemMaintenances, keep defaults
      setHasLoadedEndDate(true)
      return
    }

    // Check if all itemMaintenances have noEndDate = true
    const allHaveNoEndDate = itemMaints.every((im) => im.noEndDate === true)
    
    if (allHaveNoEndDate) {
      // All schedules have no end date, so set checkbox to true and clear end date
      form.setValue("noEndDate", true, { shouldValidate: false, shouldDirty: false })
      form.setValue("endDate", undefined, { shouldValidate: false, shouldDirty: false })
    } else {
      // Find latest end date from schedules (ignore null / noEndDate)
      const endDates = itemMaints
        .filter((im) => !im.noEndDate && im.endDate)
        .map((im) => {
          try {
            const endDateValue = im.endDate as string | Date | null | undefined
            if (!endDateValue) return null
            const parsedDate = typeof endDateValue === 'string' 
              ? new Date(endDateValue)
              : (endDateValue instanceof Date 
                ? endDateValue
                : null)
            if (parsedDate && !isNaN(parsedDate.getTime())) {
              // Create date in local timezone to avoid UTC issues
              return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate(), 12, 0, 0, 0)
            }
            return null
          } catch {
            return null
          }
        })
        .filter((d) => d !== null && !isNaN(d.getTime())) as Date[]

      if (endDates.length > 0) {
        const latestEnd = new Date(Math.max(...endDates.map((d) => d.getTime())))
        // Ensure the latest end date is also in local timezone
        const localLatestEnd = new Date(latestEnd.getFullYear(), latestEnd.getMonth(), latestEnd.getDate(), 12, 0, 0, 0)
        form.setValue("endDate", localLatestEnd, { shouldValidate: false, shouldDirty: false })
        form.setValue("noEndDate", false, { shouldValidate: false, shouldDirty: false })
      } else {
        // No valid end dates found, default to no end date
        form.setValue("noEndDate", true, { shouldValidate: false, shouldDirty: false })
        form.setValue("endDate", undefined, { shouldValidate: false, shouldDirty: false })
      }
    }
    setHasLoadedEndDate(true) // Mark as loaded so we don't override user changes
  }, [open, maintenanceId, hasLoadedEndDate, form])

  useEffect(() => {
    if (initialData && open && maintenanceId) {
      // Check if this maintenance has inventoryItem (for template dropdown)
      const hasInventoryItem = (initialData as any).inventoryItemId || (initialData as any).inventoryItem
      const hasNoTasks = !initialData.tasks || (Array.isArray(initialData.tasks) && initialData.tasks.length === 0)
      const isStockOut = hasInventoryItem && hasNoTasks
      
      setIsStockOutMaintenance(isStockOut)
      
      // Show template dropdown for ALL maintenance records in edit mode
      // Get category from inventoryItem or use "General" as default
      const inventoryItem = (initialData as any).inventoryItem
      const categoryValue = inventoryItem?.category || (initialData as any).maintenanceTemplate?.category || "General"
      setCategory(categoryValue)
      
      // Set selected template from maintenanceTemplateId (default from stock out or previous selection)
      const templateId = (initialData as any).maintenanceTemplateId || (initialData as any).maintenanceTemplate?.id
      setSelectedTemplateId(templateId || "")
      
      // Fetch templates - filter by category if inventory item exists, otherwise load all
      fetchTemplatesByCategory(hasInventoryItem ? categoryValue : "")
      
      // Load tasks from initialData (if they exist in database)
      // Tasks will be created from template on submit if template is selected
      let parsedTasks: MaintenanceTask[] = []
      let finalTasks: MaintenanceTask[] = []
      
      if (initialData.tasks && Array.isArray(initialData.tasks) && initialData.tasks.length > 0) {
        finalTasks = initialData.tasks
        setTasks(initialData.tasks)
      } else {
        // If no tasks in database, check if we should parse from description (for backward compatibility)
        if (hasNoTasks && initialData.description) {
          parsedTasks = parseTasksFromDescription(initialData.description)
        }
        finalTasks = parsedTasks
        setTasks(parsedTasks)
      }

      // Always fetch latest ItemMaintenances from API so task status values match the main table
      if (maintenanceId) {
        api.get(`/api/maintenance/${maintenanceId}/item-maintenances`)
          .then((response) => {
            if (response.data.success && response.data.data) {
              const loadedItemMaintenances = response.data.data.map((im: any) => ({
                id: im.id,
                name: im.name,
                startDate: im.startDate,
                endDate: im.endDate,
                noEndDate: im.noEndDate !== undefined ? im.noEndDate : false,
                tasks: im.tasks,
                status: im.status,
                priority: im.priority,
                notes: im.notes,
              }))
              setItemMaintenances(loadedItemMaintenances)
              // Process endDate immediately after loading from API
              processEndDateFromItemMaintenances(loadedItemMaintenances)
            }
          })
          .catch((error) => {
            console.error("Failed to fetch item maintenances:", error)
          })
      }
      
      // Remove tasks from description when displaying
      const cleanedDescription = removeTasksFromDescription(initialData.description)
      
      // Load initial data when editing
      form.reset({
        title: initialData.title || "",
        description: cleanedDescription,
        equipmentName: initialData.equipmentName || "",
        equipmentLocation: initialData.equipmentLocation || "",
        type: initialData.type || "preventive",
        priority: initialData.priority || "medium",
        scheduledDate: initialData.scheduledDate && initialData.scheduledDate !== null && initialData.scheduledDate !== undefined
          ? (initialData.scheduledDate instanceof Date && !isNaN(initialData.scheduledDate.getTime())
              ? (() => {
                  // Create a new date in local timezone to avoid UTC issues
                  const originalDate = initialData.scheduledDate as Date
                  return new Date(originalDate.getFullYear(), originalDate.getMonth(), originalDate.getDate(), 12, 0, 0, 0)
                })()
              : typeof initialData.scheduledDate === 'string'
              ? (() => {
                  // Parse string date and create in local timezone
                  const parsedDate = new Date(initialData.scheduledDate)
                  if (!isNaN(parsedDate.getTime())) {
                    return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate(), 12, 0, 0, 0)
                  }
                  return undefined
                })()
              : undefined)
          : undefined,
        endDate: undefined, // Will be set from itemMaintenances below
        noEndDate: true, // Default, will be updated below
        estimatedDuration: initialData.estimatedDuration,
        notes: initialData.notes || "",
        cost: initialData.cost,
        projectId: initialData.projectId || "",
        assignedTo: initialData.assignedTo || "",
        tasks: finalTasks,
      })
      form.clearErrors()
      // Keep auto-regeneration OFF on edit load — only turn on when user explicitly
      // changes the template via handleTemplateChange, to avoid wiping existing data.
      setAutoRegenerateEnabled(false)
      setShouldRegenerateOnDateChange(false)
    } else if (!maintenanceId && open) {
      // Reset tasks when creating new maintenance
      setTasks([])
      setItemMaintenances([])
      setIsStockOutMaintenance(false)
      setCategory("")
      setSelectedTemplateId("")
      setSelectedTemplateDetails(null)
      setAutoRegenerateEnabled(false)
      setShouldRegenerateOnDateChange(false)
    }
  }, [initialData, open, maintenanceId, form])

  // When editing, derive End Date and noEndDate from item maintenances
  // This should run when itemMaintenances are loaded, but only once per dialog open
  useEffect(() => {
    if (!open || !maintenanceId) return
    
    // If itemMaintenances are empty, wait a bit for them to load
    if (itemMaintenances.length === 0) {
      // Don't set hasLoadedEndDate yet - wait for itemMaintenances to load
      return
    }

    // If we've already loaded the end date, don't override it (unless itemMaintenances changed significantly)
    if (hasLoadedEndDate) {
      // Only reprocess if the end dates in itemMaintenances have actually changed
      // This prevents overriding user changes while still updating if schedules were regenerated
      return
    }

    // Process endDate from current itemMaintenances
    processEndDateFromItemMaintenances(itemMaintenances)
  }, [open, maintenanceId, itemMaintenances, form, hasLoadedEndDate])

  // Reset hasLoadedEndDate when dialog opens/closes
  useEffect(() => {
    if (open && maintenanceId) {
      // Reset when dialog opens for editing, so we can load endDate from itemMaintenances
      setHasLoadedEndDate(false)
    } else if (!open) {
      // Reset when dialog closes
      setHasLoadedEndDate(false)
    }
  }, [open, maintenanceId])

  // Fetch template data when dates change (to ensure we have latest template info for schedule generation)
  const watchedStartDateForTemplateFetch = form.watch("scheduledDate")
  const watchedEndDateForTemplateFetch = form.watch("endDate")
  const watchedNoEndDateForTemplateFetch = form.watch("noEndDate")
  useEffect(() => {
    // Only fetch if we have a template selected and dates are valid
    if (!selectedTemplateId || !watchedStartDateForTemplateFetch) return
    
    // Fetch template to ensure we have latest data for schedule generation
    const fetchTemplate = async () => {
      try {
        const response = await api.get(`/api/maintenance-templates/${selectedTemplateId}`)
        if (response.data.success) {
          const template = response.data.data
          const templateCategory = template.category || category
          
          // Parse template tasks
          const parsedTemplateTasks = parseTemplateTasks(template.tasks)
          
          // Update selected template details with latest data
          setSelectedTemplateDetails({
            name: template.name,
            frequency: template.frequency || "monthly",
            frequencyDays: template.frequencyDays || null,
            parsedTemplateTasks,
            category: templateCategory,
          })
        }
      } catch (error) {
        console.error("Failed to fetch template on date change:", error)
      }
    }
    
    // Debounce the fetch to avoid too many API calls
    const timeoutId = setTimeout(() => {
      fetchTemplate()
    }, 300)
    
    return () => clearTimeout(timeoutId)
  }, [selectedTemplateId, watchedStartDateForTemplateFetch, watchedEndDateForTemplateFetch, watchedNoEndDateForTemplateFetch, category])

  // Validate minimum gap between start and end dates based on template frequency
  const watchedStartDateForMinGap = form.watch("scheduledDate")
  const watchedEndDateForMinGap = form.watch("endDate")
  const watchedNoEndDateForMinGap = form.watch("noEndDate")
  useEffect(() => {
    // Skip validation if no template, no end date checked, or dates are missing
    if (!selectedTemplateDetails || watchedNoEndDateForMinGap) {
      form.clearErrors("endDate")
      return
    }
    
    if (!watchedStartDateForMinGap || !watchedEndDateForMinGap) {
      return
    }
    
    const startDate = watchedStartDateForMinGap instanceof Date && !isNaN(watchedStartDateForMinGap.getTime())
      ? watchedStartDateForMinGap
      : null
    const endDate = watchedEndDateForMinGap instanceof Date && !isNaN(watchedEndDateForMinGap.getTime())
      ? watchedEndDateForMinGap
      : null
      
    if (!startDate || !endDate) return
    
    // Validate minimum gap based on template frequency
    const validation = validateMinimumGapByFrequency(
      startDate,
      endDate,
      selectedTemplateDetails.frequency,
      selectedTemplateDetails.frequencyDays
    )
    
    if (!validation.valid) {
      form.setError("endDate", {
        type: "manual",
        message: validation?.message || "End date does not meet minimum gap requirement"
      })
    } else {
      // Clear any existing minimum gap errors (but keep other errors if any)
      const currentError = form.formState.errors.endDate
      if (currentError && currentError?.message?.includes("minimum gap") || currentError?.message?.includes("at least")) {
        form.clearErrors("endDate")
      }
    }
  }, [watchedStartDateForMinGap, watchedEndDateForMinGap, watchedNoEndDateForMinGap, selectedTemplateDetails, form])

  // State to track if we should regenerate schedules on date changes
  const [shouldRegenerateOnDateChange, setShouldRegenerateOnDateChange] = useState(false)
  // State to track if auto-regeneration is enabled (after initial load)
  const [autoRegenerateEnabled, setAutoRegenerateEnabled] = useState(false)

  // Watch form values for date changes
  const watchedStartDate = form.watch("scheduledDate")
  const watchedEndDate = form.watch("endDate")
  const watchedNoEndDate = form.watch("noEndDate")

  // Auto-regenerate schedules when fields change (automatic trigger)
  useEffect(() => {
    // Only auto-regenerate if enabled and template is selected
    if (!autoRegenerateEnabled || !selectedTemplateDetails) {
      return
    }
    // For existing maintenance, only regenerate if user explicitly changed the template
    if (maintenanceId && !shouldRegenerateOnDateChange) {
      return
    }

    // Debounce to avoid excessive calls during rapid changes
    const timeoutId = setTimeout(() => {
      handleRegenerateSchedules()
    }, 500) // 500ms debounce

    return () => clearTimeout(timeoutId)
  }, [watchedStartDate, watchedEndDate, watchedNoEndDate, selectedTemplateDetails?.name, autoRegenerateEnabled, maintenanceId, shouldRegenerateOnDateChange])

  // Regenerate schedules when start/end dates or noEndDate change and a template is selected
  useEffect(() => {
    // Only regenerate if template is selected
    if (!selectedTemplateDetails) {
      // If no template, clear schedules only for new maintenance
      if (!maintenanceId) {
        setItemMaintenances([])
      }
      return
    }

    // For existing maintenance, only regenerate if explicitly enabled
    if (maintenanceId && !shouldRegenerateOnDateChange) {
      return
    }

    // Get start date - use watched value or default to today
    const startDate =
      watchedStartDate && watchedStartDate instanceof Date && !isNaN(watchedStartDate.getTime())
        ? watchedStartDate
        : new Date()

    // Get end date - only if noEndDate is false and endDate is valid
    const endDate =
      !watchedNoEndDate && watchedEndDate && watchedEndDate instanceof Date && !isNaN(watchedEndDate.getTime())
        ? watchedEndDate
        : null

    const noEndDate = !!watchedNoEndDate

    // Generate schedules based on template, start date, and end date
    const schedules = calculateItemMaintenanceSchedules(
      selectedTemplateDetails.name,
      selectedTemplateDetails.frequency,
      selectedTemplateDetails.frequencyDays,
      startDate,
      endDate,
      noEndDate,
      selectedTemplateDetails.parsedTemplateTasks
    )

    // For new maintenance, use all new schedules
    // For existing maintenance, use smart merge to preserve existing data
    if (!maintenanceId) {
      // New maintenance - use all new schedules
      const itemMaintenanceSchedules: ItemMaintenance[] = schedules.map((schedule) => ({
        name: schedule.name,
        startDate: schedule.startDate.toISOString(),
        endDate: schedule.endDate ? schedule.endDate.toISOString() : null,
        noEndDate: schedule.noEndDate,
        tasks: schedule.tasks || null,
        status: (schedule.status || "pending") as "pending" | "scheduled" | "in_progress" | "completed",
        priority: schedule.priority || null,
        notes: schedule.notes || null,
      }))
      setItemMaintenances(itemMaintenanceSchedules)
    } else {
      // Existing maintenance - use smart merge to preserve existing data
      const mergedSchedules = mergeExistingWithNewSchedules(itemMaintenances, schedules, endDate)
      setItemMaintenances(mergedSchedules)
    }
  }, [watchedStartDate, watchedEndDate, watchedNoEndDate, selectedTemplateDetails, maintenanceId, shouldRegenerateOnDateChange])

  const fetchTemplatesByCategory = async (categoryName: string) => {
    try {
      const response: any = await maintenanceTemplateService.getMaintenanceTemplates({ all: true })
      if (response?.data?.success) {
        const allTemplates = response.data.data.templates || []
        // Filter templates by category if category is provided, otherwise show all
        const filteredTemplates = categoryName && categoryName !== "General"
          ? allTemplates.filter((t: any) => !t.category || t.category === categoryName)
          : allTemplates
        setMaintenanceTemplates(filteredTemplates)
      }
    } catch (error) {
      console.error("Failed to fetch templates:", error)
    }
  }

  const handleTemplateChange = async (templateId: string) => {
    setSelectedTemplateId(templateId)
    
    if (!templateId) {
      // If no template selected, clear tasks and itemMaintenances
      setTasks([])
      setItemMaintenances([])
      setSelectedTemplateDetails(null)
      setShouldRegenerateOnDateChange(false)
      setAutoRegenerateEnabled(false)
      return
    }
    
    // Enable regeneration when template is selected
    setShouldRegenerateOnDateChange(true)
    // Enable auto-regeneration when template is selected
    setAutoRegenerateEnabled(true)
    
    try {
      // Fetch template details to get tasks and frequency
      const response = await api.get(`/api/maintenance-templates/${templateId}`)
      if (response.data.success) {
        const template = response.data.data
        const templateCategory = template.category || category

        // Update title based on template selection (read-only field)
        updateTitleFromTemplate(template.name)
        
        // Parse tasks from template
        let templateTasks: MaintenanceTask[] = []
        if (template.tasks) {
          try {
            const parsedTasks = JSON.parse(template.tasks)
            if (Array.isArray(parsedTasks) && parsedTasks.length > 0) {
              templateTasks = parsedTasks.map((taskName: string) => ({
                name: taskName,
                category: templateCategory,
                assignedTo: undefined,
                dueDate: undefined,
                status: "pending" as const,
              }))
            }
          } catch (e) {
            // If tasks is not valid JSON, treat it as plain text
            templateTasks = [{
              name: template.tasks,
              category: templateCategory,
              assignedTo: undefined,
              dueDate: undefined,
              status: "pending" as const,
            }]
          }
        }
        
        // Replace all tasks with template tasks (don't merge)
        setTasks(templateTasks)
        
        // Generate ItemMaintenance schedules based on template frequency
        const scheduledDate = form.watch("scheduledDate")
        const startDate = scheduledDate && scheduledDate instanceof Date && !isNaN(scheduledDate.getTime())
          ? scheduledDate
          : new Date()
        
        // Calculate end date (default to 1 year from start if not set)
        let endDate: Date | null = null
        let noEndDate = false
        // For now, use 1 year from start as default range
        endDate = new Date(startDate)
        endDate.setFullYear(endDate.getFullYear() + 1)
        
        // Parse template tasks for ItemMaintenance
        const parsedTemplateTasks = parseTemplateTasks(template.tasks)
        
        // Store template details for later schedule regeneration
        const templateDetails = {
          name: template.name,
          frequency: template.frequency || "monthly",
          frequencyDays: template.frequencyDays || null,
          parsedTemplateTasks,
          category: templateCategory,
        }
        
        setSelectedTemplateDetails(templateDetails)

        // Calculate ItemMaintenance schedules
        const schedules = calculateItemMaintenanceSchedules(
          template.name,
          template.frequency || "monthly",
          template.frequencyDays || null,
          startDate,
          endDate,
          noEndDate,
          parsedTemplateTasks
        )
        
        // Convert schedules to ItemMaintenance format
        const itemMaintenanceSchedules: ItemMaintenance[] = schedules.map((schedule) => ({
          name: schedule.name,
          startDate: schedule.startDate.toISOString(),
          endDate: schedule.endDate ? schedule.endDate.toISOString() : null,
          noEndDate: schedule.noEndDate,
          tasks: schedule.tasks || null,
          status: (schedule.status || "pending") as "pending" | "scheduled" | "in_progress" | "completed",
          priority: schedule.priority || null,
          notes: schedule.notes || null,
        }))
        
        // Template change regenerates all schedules (different template = different frequency/tasks)
        // This is expected behavior when user changes template
        setItemMaintenances(itemMaintenanceSchedules)
        
        // Optionally update form fields from template
        if (template.type) {
          form.setValue("type", template.type as any)
        }
        if (template.priority) {
          form.setValue("priority", template.priority as any)
        }
        if (template.estimatedDuration) {
          form.setValue("estimatedDuration", template.estimatedDuration)
        }
      }
    } catch (error) {
      console.error("Failed to fetch template:", error)
    }
  }

  const loadFormData = async () => {
    try {
      setLoadingData(true)
      const [projectsData, usersData]: any = await Promise.all([
        projectService.getProjects({ limit: 100 }),
        api.get("/api/users?role=worker,technician,manager"), // Fetch workers for task assignment
      ])
      setProjects(projectsData.data.data.projects || [])
      
      // Safely extract users array from response
      let usersArray: any[] = []
      if (usersData?.data) {
        // Handle different response structures
        if (Array.isArray(usersData.data)) {
          usersArray = usersData.data
        } else if (usersData.data.data && Array.isArray(usersData.data.data)) {
          usersArray = usersData.data.data
        } else if (usersData.data.users && Array.isArray(usersData.data.users)) {
          usersArray = usersData.data.users
        } else if (usersData.data.success && usersData.data.data) {
          // Handle API response format
          usersArray = Array.isArray(usersData.data.data) ? usersData.data.data : []
        }
      }
      setUsers(usersArray)
    } catch (error) {
      console.error("Failed to load form data:", error)
      setUsers([]) // Ensure users is always an array even on error
    } finally {
      setLoadingData(false)
    }
  }

  // Task management functions
  const handleAddTask = async () => {
    // Ensure users are loaded before opening task dialog
    if (!Array.isArray(users) || users.length === 0) {
      try {
        const usersData: any = await api.get("/api/users?role=worker,technician,manager")
        let usersArray: any[] = []
        if (usersData?.data) {
          if (Array.isArray(usersData.data)) {
            usersArray = usersData.data
          } else if (usersData.data.data && Array.isArray(usersData.data.data)) {
            usersArray = usersData.data.data
          } else if (usersData.data.users && Array.isArray(usersData.data.users)) {
            usersArray = usersData.data.users
          } else if (usersData.data.success && usersData.data.data) {
            usersArray = Array.isArray(usersData.data.data) ? usersData.data.data : []
          }
        }
        setUsers(usersArray)
      } catch (error) {
        console.error("Failed to load users for task assignment:", error)
      }
    }
    
    setCurrentTask({
      name: "",
      category: "",
      assignedTo: "",
      dueDate: undefined,
      status: "pending",
    })
    setEditingTaskIndex(null)
    setTaskDialogOpen(true)
  }

  const handleEditTask = (index: number) => {
    try {
      if (index < 0 || index >= tasks.length) {
        showErrorToast("Invalid task index")
        return
      }
      
      const task = tasks[index]
      if (!task) {
        showErrorToast("Task not found")
        return
      }
      
      // Ensure all required fields are present
      const taskData = {
        name: task.name || "",
        category: task.category || "",
        assignedTo: task.assignedTo || "",
        dueDate: task.dueDate || undefined,
        status: task.status || "pending",
      }
      
      setCurrentTask(taskData)
      setEditingTaskIndex(index)
      setTaskDialogOpen(true)
    } catch (error) {
      console.error("Error in handleEditTask:", error)
      showErrorToast("Failed to edit task")
    }
  }

  const handleDeleteTask = (index: number) => {
    try {
      if (index < 0 || index >= tasks.length) {
        showErrorToast("Invalid task index")
        return
      }
      
      const taskName = tasks[index]?.name || "task"
      const updatedTasks = tasks.filter((_, i) => i !== index)
      setTasks(updatedTasks)
      showSuccessToast(`Task "${taskName}" deleted successfully`)
    } catch (error) {
      console.error("Error in handleDeleteTask:", error)
      showErrorToast("Failed to delete task")
    }
  }

  const handleAssignTask = (taskIndex: number) => {
    if (taskIndex < 0 || taskIndex >= tasks.length) return
    
    const task = tasks[taskIndex]
    setSelectedTaskForAssign(taskIndex)
    setSelectedWorkerForTask(task?.assignedTo || "")
    setAssignTaskDialogOpen(true)
  }

  const handleConfirmAssignTask = async () => {
    // Handle ItemMaintenance task assignment
    if (selectedItemMaintenanceForTaskAssign) {
      const { itemMaintenanceIndex, taskIndex } = selectedItemMaintenanceForTaskAssign
      const updated = [...itemMaintenances]
      const itemMaintenance = updated[itemMaintenanceIndex]
      
      if (!itemMaintenance || !itemMaintenance.tasks) {
        showErrorToast("Maintenance schedule or task not found")
        return
      }

      const tasks = Array.isArray(itemMaintenance.tasks) 
        ? [...itemMaintenance.tasks] 
        : (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])
      
      if (taskIndex >= 0 && taskIndex < tasks.length) {
        tasks[taskIndex] = { ...tasks[taskIndex], assignedTo: selectedWorkerForTask || undefined }
        
        updated[itemMaintenanceIndex] = {
          ...itemMaintenance,
          tasks: tasks,
        }
        setItemMaintenances(updated)
        setAssignTaskDialogOpen(false)
        setSelectedItemMaintenanceForTaskAssign(null)
        setSelectedWorkerForTask("")
        showSuccessToast("Task assigned successfully")
      } else {
        showErrorToast("Invalid task index")
      }
      return
    }

    // Handle regular task assignment
    if (selectedTaskForAssign === null) {
      showErrorToast("No task selected for assignment")
      return
    }

    // Validate task index
    if (selectedTaskForAssign < 0 || selectedTaskForAssign >= tasks.length) {
      showErrorToast("Invalid task index")
      return
    }

    // Get the task name for better error messages
    const taskName = tasks[selectedTaskForAssign]?.name || `Task ${selectedTaskForAssign + 1}`

    // If maintenanceId exists, use API to assign (for existing maintenance records)
    // Otherwise, just update local state (for new maintenance records)
    if (maintenanceId) {
      try {
        setAssigningTaskIndex(selectedTaskForAssign)
        
        // First, fetch the latest maintenance record to ensure we have the correct tasks array
        // This ensures the task index matches the database
        let dbTaskIndex = selectedTaskForAssign
        try {
          const maintenanceResponse = await api.get(`/api/maintenance/${maintenanceId}`)
          if (maintenanceResponse.data.success) {
            const maintenance = maintenanceResponse.data.data
            let dbTasks: any[] = []
            
            // Parse tasks from database
            if (maintenance.tasks) {
              try {
                dbTasks = Array.isArray(maintenance.tasks) ? maintenance.tasks : JSON.parse(maintenance.tasks as string)
              } catch (e) {
                dbTasks = []
              }
            }
            
            // Find the matching task in database by name (more reliable than index)
            if (dbTasks.length > 0 && tasks[selectedTaskForAssign]) {
              const uiTask = tasks[selectedTaskForAssign]
              const matchingIndex = dbTasks.findIndex((dbTask: any) => 
                dbTask.name === uiTask.name && dbTask.category === uiTask.category
              )
              
              if (matchingIndex >= 0) {
                dbTaskIndex = matchingIndex
              } else if (selectedTaskForAssign < dbTasks.length) {
                // If name doesn't match but index is valid, use the index
                dbTaskIndex = selectedTaskForAssign
              } else {
                throw new Error(`Task "${taskName}" not found in database. Please save changes first.`)
              }
            }
          }
        } catch (fetchError: any) {
          console.warn("Failed to fetch latest maintenance data, using provided index:", fetchError)
          // Continue with the original index if fetch fails
        }
        
        const response = await api.post(
          `/api/maintenance/${maintenanceId}/tasks/${dbTaskIndex}/assign`,
          {
            assignedTo: selectedWorkerForTask || null, // Send null instead of undefined for unassigning
          }
        )

        if (response.data.success) {
          // Update local tasks state - find task by name to update
          const updatedTasks = [...tasks]
          const taskToUpdate = updatedTasks.find((t, idx) => 
            idx === selectedTaskForAssign || 
            (t.name === taskName && t.category === tasks[selectedTaskForAssign]?.category)
          )
          
          if (taskToUpdate) {
            taskToUpdate.assignedTo = selectedWorkerForTask || undefined
            setTasks(updatedTasks)
          }
          
          setAssignTaskDialogOpen(false)
          setSelectedTaskForAssign(null)
          setSelectedWorkerForTask("")
          setSelectedItemMaintenanceForTaskAssign(null)
          showSuccessToast(`Task "${taskName}" assigned successfully`)
          onSuccess?.() // Refresh parent component
        } else {
          showErrorToast(response.data.error || "Failed to assign task")
        }
      } catch (error: any) {
        console.error("Error assigning task:", error)
        const errorMessage = error.response?.data?.error || error.message || "Failed to assign task"
        showErrorToast(errorMessage)
        
        // If it's a task index error, suggest saving first
        if (error.response?.status === 400 && (errorMessage.includes("index") || errorMessage.includes("range"))) {
          showErrorToast("Task index mismatch. Please save your changes first, then try assigning again.")
        }
      } finally {
        setAssigningTaskIndex(null)
      }
    } else {
      // For new maintenance records, just update local state
      const updatedTasks = [...tasks]
      if (updatedTasks[selectedTaskForAssign]) {
        updatedTasks[selectedTaskForAssign] = {
          ...updatedTasks[selectedTaskForAssign],
          assignedTo: selectedWorkerForTask || undefined,
        }
        setTasks(updatedTasks)
      }
      
      setAssignTaskDialogOpen(false)
      setSelectedTaskForAssign(null)
      setSelectedWorkerForTask("")
      showSuccessToast("Task assigned successfully")
    }
  }

  const handleUpdateTaskStatus = async (
    taskIndex: number,
    newStatus: "pending" | "in_progress" | "completed",
    itemMaintenanceIndex?: number
  ) => {
    // Set loading state
    setUpdatingTaskStatus({ taskIndex, itemMaintenanceIndex })
    
    try {
      // Handle ItemMaintenance task status update
      if (itemMaintenanceIndex !== undefined) {
        if (!maintenanceId) {
          // For new maintenance records, just update local state
          const updated = [...itemMaintenances]
          const itemMaintenance = updated[itemMaintenanceIndex]
          
          if (!itemMaintenance || !itemMaintenance.tasks) {
            showErrorToast("Maintenance schedule or task not found")
            setUpdatingTaskStatus(null)
            return
          }

          const tasks = Array.isArray(itemMaintenance.tasks) 
            ? [...itemMaintenance.tasks] 
            : (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])
          
          if (taskIndex >= 0 && taskIndex < tasks.length) {
            tasks[taskIndex] = { ...tasks[taskIndex], status: newStatus }
            
            updated[itemMaintenanceIndex] = {
              ...itemMaintenance,
              tasks: tasks,
            }
            setItemMaintenances(updated)
            showSuccessToast("Task status updated successfully")
          } else {
            showErrorToast("Invalid task index")
          }
          setUpdatingTaskStatus(null)
          return
        }

        // For existing maintenance records, update via API
        try {
          // Validate itemMaintenanceIndex
          if (itemMaintenanceIndex < 0 || itemMaintenanceIndex >= itemMaintenances.length) {
            showErrorToast("Invalid maintenance schedule index")
            setUpdatingTaskStatus(null)
            return
          }

          let itemMaintenance = itemMaintenances[itemMaintenanceIndex]
          
          // If itemMaintenance doesn't have an id, try to refresh from API
          if (!itemMaintenance || !itemMaintenance.id) {
            try {
              // Fetch fresh item maintenances from API
              const response = await api.get(`/api/maintenance/${maintenanceId}/item-maintenances`)
              if (response.data?.success && response.data.data) {
                const freshItemMaintenances = response.data.data.map((im: any) => ({
                  id: im.id,
                  name: im.name,
                  startDate: im.startDate,
                  endDate: im.endDate,
                  noEndDate: im.noEndDate !== undefined ? im.noEndDate : false,
                  tasks: im.tasks,
                  status: im.status,
                  priority: im.priority,
                  notes: im.notes,
                }))
                
                // Try to find the itemMaintenance by name if we have the original itemMaintenance
                if (itemMaintenance && itemMaintenance.name) {
                  const found = freshItemMaintenances.find((im: any) => im.name === itemMaintenance.name)
                  if (found && found.id) {
                    itemMaintenance = found
                  } else if (itemMaintenanceIndex < freshItemMaintenances.length) {
                    const foundByIndex = freshItemMaintenances[itemMaintenanceIndex]
                    if (foundByIndex && foundByIndex.id) {
                      itemMaintenance = foundByIndex
                    }
                  }
                } else if (itemMaintenanceIndex < freshItemMaintenances.length) {
                  const foundByIndex = freshItemMaintenances[itemMaintenanceIndex]
                  if (foundByIndex && foundByIndex.id) {
                    itemMaintenance = foundByIndex
                  }
                }
                
                // Update state with fresh data
                setItemMaintenances(freshItemMaintenances)
              }
            } catch (refreshError) {
              console.error("Failed to refresh item maintenances:", refreshError)
            }
          }
          
          if (!itemMaintenance || !itemMaintenance.id) {
            showErrorToast("Maintenance schedule not found. Please refresh and try again.")
            setUpdatingTaskStatus(null)
            return
          }

          const tasks = Array.isArray(itemMaintenance.tasks) 
            ? [...itemMaintenance.tasks] 
            : (itemMaintenance.tasks ? JSON.parse(itemMaintenance.tasks as string) : [])
          
          if (taskIndex >= 0 && taskIndex < tasks.length) {
            tasks[taskIndex] = { ...tasks[taskIndex], status: newStatus }
            
            const updateData: any = {
              tasks: tasks,
            }

            // Include dates if they exist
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
              `/api/maintenance/${maintenanceId}/item-maintenances/${itemMaintenance.id}`,
              updateData
            )

            if (response.data?.success) {
              // Update local state
              const updated = [...itemMaintenances]
              updated[itemMaintenanceIndex] = {
                ...itemMaintenance,
                tasks: tasks,
              }
              setItemMaintenances(updated)
              showSuccessToast("Task status updated successfully")
              // onSuccess?.() // Refresh parent component
            } else {
              showErrorToast(response.data?.error || "Failed to update task status")
            }
          } else {
            showErrorToast("Invalid task index")
          }
        } catch (error: any) {
          console.error("Error updating task status:", error)
          showErrorToast(error.response?.data?.error || "Failed to update task status")
        } finally {
          setUpdatingTaskStatus(null)
        }
        return
      }

      // Handle regular task status update (from main tasks array)
      if (!maintenanceId) {
        // For new maintenance records, just update local state
        const updatedTasks = [...tasks]
        if (updatedTasks[taskIndex]) {
          updatedTasks[taskIndex] = {
            ...updatedTasks[taskIndex],
            status: newStatus,
          }
          setTasks(updatedTasks)
          showSuccessToast("Task status updated successfully")
        } else {
          showErrorToast("Invalid task index")
        }
        setUpdatingTaskStatus(null)
        return
      }

      // For existing maintenance records, update via API
      try {
        // Fetch the latest maintenance record to ensure we have the correct tasks array
        let dbTaskIndex = taskIndex
        try {
          const maintenanceResponse = await api.get(`/api/maintenance/${maintenanceId}`)
          if (maintenanceResponse.data.success) {
            const maintenance = maintenanceResponse.data.data
            let dbTasks: any[] = []
            
            if (maintenance.tasks) {
              try {
                dbTasks = Array.isArray(maintenance.tasks) ? maintenance.tasks : JSON.parse(maintenance.tasks as string)
              } catch (e) {
                dbTasks = []
              }
            }
            
            // Find the matching task in database by name
            if (dbTasks.length > 0 && tasks[taskIndex]) {
              const uiTask = tasks[taskIndex]
              const matchingIndex = dbTasks.findIndex((dbTask: any) => 
                dbTask.name === uiTask.name && dbTask.category === uiTask.category
              )
              
              if (matchingIndex >= 0) {
                dbTaskIndex = matchingIndex
              } else if (taskIndex < dbTasks.length) {
                dbTaskIndex = taskIndex
              } else {
                showErrorToast("Task not found in database. Please save changes first.")
                setUpdatingTaskStatus(null)
                return
              }
            }
          }
        } catch (fetchError: any) {
          console.warn("Failed to fetch latest maintenance data, using provided index:", fetchError)
        }
        
        // Update the task status in the database
        const updatedTasks = [...tasks]
        if (updatedTasks[taskIndex]) {
          updatedTasks[taskIndex] = {
            ...updatedTasks[taskIndex],
            status: newStatus,
          }
          setTasks(updatedTasks)
        }

        const response = await api.post(
          `/api/maintenance/${maintenanceId}/update`,
          {
            tasks: updatedTasks,
          }
        )

        if (response.data?.success) {
          showSuccessToast("Task status updated successfully")
          onSuccess?.() // Refresh parent component
        } else {
          showErrorToast(response.data?.error || "Failed to update task status")
          // Revert local state on error
          const revertedTasks = [...tasks]
          setTasks(revertedTasks)
        }
      } catch (error: any) {
        console.error("Error updating task status:", error)
        showErrorToast(error.response?.data?.error || "Failed to update task status")
        // Revert local state on error
        const revertedTasks = [...tasks]
        setTasks(revertedTasks)
      } finally {
        setUpdatingTaskStatus(null)
      }
    } catch (error: any) {
      console.error("Unexpected error in handleUpdateTaskStatus:", error)
      setUpdatingTaskStatus(null)
    }
  }

  

  const handleSaveTask = () => {
    if (!currentTask.name || !currentTask.category) {
      showErrorToast("Task name and category are required")
      return
    }

    // Validate due date is not in the past (if provided)
    if (currentTask.dueDate) {
      const dueDate = new Date(currentTask.dueDate)
      const today = new Date()
      today.setHours(0, 0, 0, 0) // Reset time to compare dates only
      
      if (dueDate < today) {
        showErrorToast("Due date cannot be in the past")
        return
      }
    }

    let taskData: MaintenanceTask = {
      name: currentTask.name,
      category: currentTask.category,
      assignedTo: currentTask.assignedTo || undefined,
      dueDate: currentTask.dueDate || undefined,
      status: currentTask.status || "pending",
    }

    // Check if we're editing a task within an ItemMaintenance
    if (editingTaskInItemMaintenance !== null) {
      const { itemMaintenanceIndex, taskIndex } = editingTaskInItemMaintenance
      const updated = [...itemMaintenances]
      const itemMaintenance = updated[itemMaintenanceIndex]
      
      if (itemMaintenance) {
        const tasks = Array.isArray(itemMaintenance.tasks) ? [...itemMaintenance.tasks] : []
        
        if (taskIndex >= 0 && taskIndex < tasks.length) {
      // Update existing task
          tasks[taskIndex] = taskData
        } else {
          // Add new task
          tasks.push(taskData)
        }
        
        updated[itemMaintenanceIndex] = {
          ...itemMaintenance,
          tasks: tasks.length > 0 ? tasks : null,
        }
        setItemMaintenances(updated)
      }
    } else if (editingTaskIndex !== null) {
      // Update existing task in main tasks array
      const updatedTasks = [...tasks]
      updatedTasks[editingTaskIndex] = taskData
      setTasks(updatedTasks)
    } else {
      // Add new task to main tasks array
      setTasks([...tasks, taskData])
    }

    setTaskDialogOpen(false)
    setCurrentTask({
      name: "",
      category: "",
      assignedTo: "",
      dueDate: undefined,
      status: "pending",
    })
    setEditingTaskIndex(null)
    setEditingTaskInItemMaintenance(null)
  }

  const onSubmit = async (data: MaintenanceFormData) => {
    setSubmitting(true)
    try {
      // Remove tasks from description before saving
      const cleanedDescription = removeTasksFromDescription(data.description || "")
      
      // Use current tasks state (which respects user deletions and edits)
      // Only fetch from template if tasks are empty (initial creation)
      let finalTasks = tasks
      
      // Only fetch tasks from template if:
      // 1. Template is selected AND
      // 2. Tasks are empty (no tasks exist yet, so we need to create them from template)
      // This preserves user modifications (deletions, edits) when updating existing maintenance
      if (selectedTemplateId && tasks.length === 0) {
        try {
          const response = await api.get(`/api/maintenance-templates/${selectedTemplateId}`)
          if (response.data.success) {
            const template = response.data.data
            const templateCategory = template.category || category
            
            // Parse tasks from template.tasks (JSON field)
            if (template.tasks) {
              try {
                const parsedTasks = JSON.parse(template.tasks)
                if (Array.isArray(parsedTasks) && parsedTasks.length > 0) {
                  finalTasks = parsedTasks.map((taskName: string) => ({
                    name: taskName,
                    category: templateCategory,
                    assignedTo: undefined,
                    dueDate: undefined,
                    status: "pending" as const,
                  }))
                } else if (typeof parsedTasks === "string") {
                  // If it's a single string task
                  finalTasks = [{
                    name: parsedTasks,
                    category: templateCategory,
                    assignedTo: undefined,
                    dueDate: undefined,
                    status: "pending" as const,
                  }]
                }
              } catch (e) {
                // If tasks is not valid JSON, treat it as plain text
                finalTasks = [{
                  name: template.tasks,
                  category: templateCategory,
                  assignedTo: undefined,
                  dueDate: undefined,
                  status: "pending" as const,
                }]
              }
            }
          }
        } catch (error) {
          console.error("Failed to fetch template for tasks:", error)
          // Show warning but continue with submission using existing tasks
          showWarningToast("Failed to fetch template tasks. Using existing tasks if available.")
        }
      }
      // If tasks.length > 0, use the current tasks state which includes user modifications
    
      // Ensure tasks have dueDate and status
    const processedTasks = finalTasks.length > 0 
      ? finalTasks.map(task => ({
          name: task.name,
          category: task.category,
          assignedTo: task.assignedTo || undefined,
            dueDate: task.dueDate || undefined,
            status: task.status || "pending",
        }))
      : undefined

    const formData: any = {
      ...data,
      description: cleanedDescription, // Use cleaned description without tasks
      scheduledDate: data.scheduledDate && data.scheduledDate instanceof Date && !isNaN(data.scheduledDate.getTime()) 
        ? (() => {
            // Create a date string in YYYY-MM-DD format to avoid timezone issues
            const date = data.scheduledDate as Date
            const year = date.getFullYear()
            const month = String(date.getMonth() + 1).padStart(2, '0')
            const day = String(date.getDate()).padStart(2, '0')
            return `${year}-${month}-${day}T12:00:00.000Z`
          })()
        : null,
        endDate: data.noEndDate
          ? null
          : data.endDate && data.endDate instanceof Date && !isNaN(data.endDate.getTime())
          ? (() => {
              // Create a date string in YYYY-MM-DD format to avoid timezone issues
              const date = data.endDate as Date
              const year = date.getFullYear()
              const month = String(date.getMonth() + 1).padStart(2, '0')
              const day = String(date.getDate()).padStart(2, '0')
              return `${year}-${month}-${day}T12:00:00.000Z`
            })()
        : null,
      projectId: data.projectId || undefined,
      assignedTo: data.assignedTo || undefined,
      tasks: processedTasks,
        itemMaintenances: itemMaintenances.length > 0 ? itemMaintenances.map(im => ({
          ...im,
          startDate: im.startDate,
          endDate: im.endDate || null,
        })) : undefined,
    }

    // Include maintenanceTemplateId if template is selected (for all maintenance records)
    if (selectedTemplateId) {
      formData.maintenanceTemplateId = selectedTemplateId
    }

      let result
      if (maintenanceId) {
        result = await updateMaintenance(maintenanceId, formData)
      } else {
        result = await createMaintenance(formData)
      }

      if (result) {
        form.reset()
        setTasks([])
        setItemMaintenances([])
        onSuccess?.()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      // Reset form and clear errors when closing
      form.reset({
        title: "",
        description: "",
        equipmentName: "",
        equipmentLocation: "",
        type: "preventive",
        priority: "medium",
        scheduledDate: undefined,
        endDate: undefined,
        estimatedDuration: undefined,
        notes: "",
        cost: undefined,
        projectId: "",
        assignedTo: "",
      })
      form.clearErrors()
      // Reset auto-regeneration when closing
      setAutoRegenerateEnabled(false)
    }
    onOpenChange(newOpen)
  }

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto w-[95vw]">
        <DialogHeader>
          <DialogTitle>
            {maintenanceId ? "Edit Maintenance Record" : "Schedule New Maintenance"}
          </DialogTitle>
          <DialogDescription>
            {maintenanceId
              ? "Update the maintenance record details."
              : "Create a new maintenance record for HVAC equipment."
            }
          </DialogDescription>
        </DialogHeader>

        {loadingData ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit as any)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Title */}
              <div className="md:col-span-2">
                <Label htmlFor="title">Title <span className="text-red-500">*</span></Label>
                <Input
                  id="title"
                  {...form.register("title")}
                  readOnly
                  className="bg-gray-100"
                  placeholder="e.g., HVAC Filter Replacement"
                />
                {form.formState.errors.title && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.title.message}</p>
                )}
              </div>

              {/* Equipment Name */}
              <div>
                <Label htmlFor="equipmentName">Equipment Name <span className="text-red-500">*</span></Label>
                <Input
                  id="equipmentName"
                  {...form.register("equipmentName")}
                  readOnly
                  className="bg-gray-100"
                  placeholder="e.g., Central AC Unit - Building A"
                />
                {form.formState.errors.equipmentName && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.equipmentName.message}</p>
                )}
              </div>

              {/* Equipment Location */}
              <div>
                <Label htmlFor="equipmentLocation">Equipment Location</Label>
                <Input
                  id="equipmentLocation"
                  {...form.register("equipmentLocation")}
                  placeholder="e.g., Rooftop, Basement"
                />
                {form.formState.errors.equipmentLocation && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.equipmentLocation.message}</p>
                )}
              </div>

              {/* Category (readonly when has inventoryItem) */}
              {(isStockOutMaintenance || (initialData as any)?.inventoryItem) && (
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={category}
                    disabled
                    className="bg-gray-100"
                  />
                </div>
              )}

              {/* Maintenance Template (show for all maintenance records in edit mode) */}
              {maintenanceId && (
                <div>
                  <Label htmlFor="maintenanceTemplate">Maintenance Template</Label>
                  <select
                    id="maintenanceTemplate"
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="">Select a template</option>
                    {maintenanceTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Type */}
              <div>
                <Label htmlFor="type">Maintenance Type</Label>
                <select
                  value={form.watch("type")}
                  onChange={(e: any) => form.setValue("type", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select type</option>
                  <option value="preventive">Preventive Maintenance</option>
                  <option value="corrective">Corrective Maintenance</option>
                  <option value="emergency">Emergency Repair</option>
                  <option value="inspection">Inspection</option>
                </select>
                {form.formState.errors.type && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.type.message}</p>
                )}
              </div>

              {/* Priority */}
              <div>
                <Label htmlFor="priority">Priority</Label>
                <select
                  value={form.watch("priority")}
                  onChange={(e: any) => form.setValue("priority", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select priority</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
                {form.formState.errors.priority && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.priority.message}</p>
                )}
              </div>

              {/* Start Date */}
              <div>
                <Label>{maintenanceId ? "Scheduled Service Date" : "Start Date"} <span className="text-red-500">*</span></Label>
                <DatePicker
                  value={form.watch("scheduledDate") || undefined}
                  onChange={(date) => form.setValue("scheduledDate", date)}
                  disabled={disablePastDates ? (date) => {
                    const today = new Date(); today.setHours(0,0,0,0);
                    return date < today;
                  } : undefined}
                />
                {form.formState.errors.scheduledDate && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.scheduledDate.message}</p>
                )}
              </div>

              {/* End Date (Optional) + No End Date toggle — only for creating new recurring maintenance */}
              {!maintenanceId && <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>End Date (Optional)</Label>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="noEndDate"
                      checked={form.watch("noEndDate") ?? true}
                      onCheckedChange={(checked) => {
                        const value = Boolean(checked)
                        form.setValue("noEndDate", value)
                        if (value) {
                          form.setValue("endDate", undefined)
                        }
                      }}
                    />
                    <Label htmlFor="noEndDate" className="text-xs text-muted-foreground cursor-pointer">
                      No End Date
                    </Label>
                  </div>
                </div>
                <DatePicker
                  value={form.watch("endDate") || undefined}
                  onChange={(date) => form.setValue("endDate", date)}
                  disabled={form.watch("noEndDate") ? true : (disablePastDates ? (date) => {
                    const today = new Date(); today.setHours(0,0,0,0);
                    return date < today;
                  } : undefined)}
                />
                {form.formState.errors.endDate && (
                  <p className="text-sm text-red-600 mt-1">{(form.formState.errors as any).endDate?.message}</p>
                )}
              </div>}

              {/* Project */}
              <div>
                <Label htmlFor="projectId">Project (Optional)</Label>
                <select
                  value={form.watch("projectId")}
                  onChange={(e) => form.setValue("projectId", e.target.value === "none" ? "" : e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select project</option>
                  <option value="none">No Project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assigned To */}
              <div>
                <Label htmlFor="assignedTo">Assign To (Optional)</Label>
                <select
                  value={form.watch("assignedTo")}
                  onChange={(e) => form.setValue("assignedTo", e.target.value === "none" ? "" : e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="" disabled>Select technician</option>
                  <option value="none">Unassigned</option>
                  {Array.isArray(users) && users.map((user: any) => (
                    <option key={user.id} value={user.id}>
                      {user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User'} - {user.role}
                    </option>
                  ))}
                </select>
              </div>

              {/* Estimated Duration */}
              <div>
                <Label htmlFor="estimatedDuration">Estimated Duration (hours)</Label>
                <Input
                  id="estimatedDuration"
                  type="number"
                  step="0.5"
                  min="0"
                  {...form.register("estimatedDuration", { valueAsNumber: true })}
                  placeholder="e.g., 2.5"
                />
                {form.formState.errors.estimatedDuration && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.estimatedDuration.message}</p>
                )}
              </div>

              {/* Cost */}
              <div>
                <Label htmlFor="cost">Estimated Cost ({getCurrencySymbol()})</Label>
                <Input
                  id="cost"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register("cost", { valueAsNumber: true })}
                  placeholder="e.g., 150.00"
                />
                {form.formState.errors.cost && (
                  <p className="text-sm text-red-600 mt-1">{form.formState.errors.cost.message}</p>
                )}
              </div>
            </div>

            {/* Description */}
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...form.register("description")}
                placeholder="Detailed description of the maintenance work..."
                rows={3}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-red-600 mt-1">{form.formState.errors.description.message}</p>
              )}
            </div>

            {/* Item Maintenance Schedules Section — only show when sub-schedules exist */}
            {maintenanceId && itemMaintenances.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex flex-col">
                    <Label>Sub-Schedules</Label>
                    {/* {autoRegenerateEnabled && selectedTemplateDetails && (
                      <p className="text-xs text-green-600 mt-1">
                        ✅ Auto-updating when dates or template change
                      </p>
                    )} */}
                    {!autoRegenerateEnabled && selectedTemplateDetails && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Loading... Auto-regeneration will be enabled shortly
                      </p>
                    )}
                  </div>
                  {selectedTemplateDetails && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRegenerateSchedules}
                      className="text-xs"
                      title="Manually regenerate schedules (preserves existing task statuses)"
                    >
                      Regenerate Now
                    </Button>
                  )}
                </div>
                <ItemMaintenanceTable
                  itemMaintenances={itemMaintenances}
                  onEdit={(index, itemMaintenance) => {
                    setCurrentItemMaintenance(itemMaintenance)
                    setEditingItemMaintenanceIndex(index)
                    setItemMaintenanceDialogOpen(true)
                  }}
                  onDelete={(index) => {
                      // Prevent deleting the last schedule
                      if (itemMaintenances.length <= 1) {
                        showErrorToast("At least one maintenance schedule is required. You cannot delete the last schedule.")
                        return
                      }

                    const updated = [...itemMaintenances]
                    updated.splice(index, 1)
                    setItemMaintenances(updated)
                  }}
                  onAddTask={(itemMaintenanceIndex) => {
                    setEditingTaskInItemMaintenance({ itemMaintenanceIndex, taskIndex: -1 })
                    setCurrentTask({
                      name: "",
                      category: category || "General",
                      assignedTo: "",
                      dueDate: undefined,
                      status: "pending",
                    })
                    setTaskDialogOpen(true)
                  }}
                  onEditTask={(itemMaintenanceIndex, taskIndex, task) => {
                    setEditingTaskInItemMaintenance({ itemMaintenanceIndex, taskIndex })
                    setCurrentTask(task)
                    setTaskDialogOpen(true)
                  }}
                  onDeleteTask={(itemMaintenanceIndex, taskIndex) => {
                    const updated = [...itemMaintenances]
                    const itemMaintenance = updated[itemMaintenanceIndex]
                    if (itemMaintenance && itemMaintenance.tasks) {
                      const tasks = Array.isArray(itemMaintenance.tasks) ? [...itemMaintenance.tasks] : []
                      tasks.splice(taskIndex, 1)
                      updated[itemMaintenanceIndex] = {
                        ...itemMaintenance,
                        tasks: tasks.length > 0 ? tasks : null,
                      }
                      setItemMaintenances(updated)
                    }
                  }}
                  onAssignTask={(itemMaintenanceIndex, taskIndex, task) => {
                    setSelectedTaskForAssign(itemMaintenanceIndex * 1000 + taskIndex) // Use a unique identifier
                    setSelectedItemMaintenanceForTaskAssign({ itemMaintenanceIndex, taskIndex })
                    setSelectedWorkerForTask(task.assignedTo || "")
                    setAssignTaskDialogOpen(true)
                  }}
                  onUpdateTaskStatus={(itemMaintenanceIndex, taskIndex, status) => {
                    handleUpdateTaskStatus(taskIndex, status, itemMaintenanceIndex)
                  }}
                  users={users}
                  updatingTaskStatus={
                    updatingTaskStatus && updatingTaskStatus.itemMaintenanceIndex !== undefined
                      ? {
                          itemMaintenanceIndex: updatingTaskStatus.itemMaintenanceIndex,
                          taskIndex: updatingTaskStatus.taskIndex,
                        }
                      : null
                  }
                />
              </div>
            )}

            {/* Tasks / Checklist Section */}
            {(!maintenanceId || itemMaintenances.length === 0) ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <Label>Service Checklist</Label>
                  {maintenanceId && <p className="text-xs text-muted-foreground mt-0.5">Tasks the technician needs to complete during this service</p>}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddTask}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Task
                </Button>
              </div>
              {tasks.length > 0 ? (
                <div className="border rounded-md overflow-x-auto">
                  <Table className="min-w-full">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Task Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Assigned To</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks.map((task, index) => {
                        const assignedUser = users.find((u: any) => u.id === task.assignedTo)
                        const getStatusBadgeVariant = (status: string) => {
                          switch (status) {
                            case "completed":
                              return "default"
                            case "in_progress":
                              return "secondary"
                            default:
                              return "outline"
                          }
                        }
                        const getStatusColor = (status: string) => {
                          switch (status) {
                            case "completed":
                              return "bg-green-100 text-green-800"
                            case "in_progress":
                              return "bg-blue-100 text-blue-800"
                            case "pending":
                              return "bg-yellow-100 text-yellow-800"
                            case "cancelled":
                              return "bg-red-100 text-red-800"
                            default:
                              return "bg-gray-100 text-gray-800"
                          }
                        }
                        return (
                          <TableRow key={index}>
                            <TableCell className="font-medium">{task.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{task.category || "-"}</Badge>
                            </TableCell>
                            <TableCell>
                              {assignedUser ? `${assignedUser.firstName} ${assignedUser.lastName}` : "-"}
                            </TableCell>
                            <TableCell>
                              {task.dueDate ? formatDate(new Date(task.dueDate)) : "-"}
                            </TableCell>
                            <TableCell>
                              <Badge variant={getStatusBadgeVariant(task.status || "pending")} className={getStatusColor(task.status || "pending")}>
                                {task.status === "in_progress" ? "In Progress" : task.status === "completed" ? "Completed" : "Pending"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                {(() => {
                                  const isUpdating = updatingTaskStatus?.taskIndex === index && updatingTaskStatus?.itemMaintenanceIndex === undefined
                                  
                                  return (
                                    <Select
                                      value={task.status || "pending"}
                                      onValueChange={(value: "pending" | "in_progress" | "completed") => {
                                        handleUpdateTaskStatus(index, value)
                                      }}
                                      disabled={isUpdating}
                                    >
                                      <SelectTrigger className="h-8 w-[120px]">
                                        <SelectValue>
                                          {isUpdating ? (
                                            <div className="flex items-center gap-2">
                                              <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                              <span className="text-xs text-muted-foreground">Updating...</span>
                                            </div>
                                          ) : (
                                            <span>
                                              {task.status === "in_progress" ? "In Progress" : task.status === "completed" ? "Completed" : "Pending"}
                                            </span>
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
                                {maintenanceId && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      handleAssignTask(index)
                                    }}
                                    disabled={assigningTaskIndex === index}
                                  >
                                    {assigningTaskIndex === index ? (
                                      <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Assigning...
                                      </>
                                    ) : (
                                      task.assignedTo ? "Reassign" : "Assign"
                                    )}
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    handleEditTask(index)
                                  }}
                                  title="Edit task"
                                  className="hover:bg-gray-100"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    handleDeleteTask(index)
                                  }}
                                  title="Delete task"
                                  className="hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="border rounded-md p-4 text-center text-muted-foreground text-sm">
                  No tasks added. Click "Add Task" to add maintenance tasks.
                </div>
              )}
            </div>
            ) : null}

            {/* Schedule Preview Section (for new maintenance with template) */}
            {!maintenanceId && selectedTemplateDetails && itemMaintenances.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Schedule Preview</Label>
                  <span className="text-xs text-muted-foreground">
                    Based on {selectedTemplateDetails.frequency} frequency
                  </span>
                </div>
                <ItemMaintenanceTable
                  itemMaintenances={itemMaintenances}
                  readOnly={true}
                />
              </div>
            )}

            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                {...form.register("notes")}
                placeholder="Additional notes or instructions..."
                rows={2}
              />
              {form.formState.errors.notes && (
                <p className="text-sm text-red-600 mt-1">{form.formState.errors.notes.message}</p>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={() => { onOpenChange(false), form.reset() }}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading || submitting}>
                {(loading || submitting) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {maintenanceId ? "Update" : "Create"} Maintenance
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
      </Dialog>

      {/* Task Dialog */}
      <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
        <DialogContent className="max-w-4xl w-[90vw]">
          <DialogHeader>
            <DialogTitle>
              {editingTaskIndex !== null ? "Edit Task" : "Add Task"}
            </DialogTitle>
            <DialogDescription>
              Add a maintenance task with due date and status.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="taskName">Task Name <span className="text-red-500">*</span></Label>
              <Input
                id="taskName"
                value={currentTask.name || ""}
                onChange={(e) => setCurrentTask({ ...currentTask, name: e.target.value })}
                placeholder="e.g., Clean air filters"
              />
            </div>
            <div>
              <Label htmlFor="taskCategory">Category <span className="text-red-500">*</span></Label>
              <select
                id="taskCategory"
                value={currentTask.category || ""}
                onChange={(e) => setCurrentTask({ ...currentTask, category: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select category</option>
                <option value="AC Systems">AC Systems</option>
                <option value="Ductwork">Ductwork</option>
                <option value="Fittings">Fittings</option>
                <option value="Insulation">Insulation</option>
                <option value="Controls">Controls</option>
                <option value="Refrigerants">Refrigerants</option>
                <option value="Equipment">Equipment</option>
                <option value="Tools">Tools</option>
                <option value="Hardware">Hardware</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="taskDueDate">Due Date (Optional)</Label>
                <DatePicker
                  value={currentTask.dueDate ? new Date(currentTask.dueDate + "T12:00:00") : undefined}
                  onChange={(date) => {
                    setCurrentTask({ ...currentTask, dueDate: date ? date.toISOString().split("T")[0] : undefined })
                  }}
                  disabled={(date) => {
                    const today = new Date(); today.setHours(0,0,0,0);
                    return date < today;
                  }}
                />
              </div>
              <div>
                <Label htmlFor="taskStatus">Status</Label>
                <select
                  id="taskStatus"
                  value={currentTask.status || "pending"}
                  onChange={(e) => setCurrentTask({ ...currentTask, status: e.target.value as "pending" | "in_progress" | "completed" })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTaskDialogOpen(false)
                setCurrentTask({
                  name: "",
                  category: "",
                  assignedTo: "",
                  dueDate: undefined,
                  status: "pending",
                })
                setEditingTaskIndex(null)
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveTask}
              disabled={!currentTask.name || !currentTask.category}
            >
              {editingTaskIndex !== null ? "Update" : "Add"} Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Task Dialog */}
      <Dialog open={assignTaskDialogOpen} onOpenChange={setAssignTaskDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Task</DialogTitle>
            <DialogDescription>
              Select a worker to assign to this task.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="worker">Associate</Label>
              <select
                id="worker"
                value={selectedWorkerForTask}
                onChange={(e) => setSelectedWorkerForTask(e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>
                  Select a worker
                </option>
                <option value="">Unassigned</option>
                {Array.isArray(users) && users.map((user: any) => (
                  <option key={user.id} value={user.id}>
                    {user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User'} - {user.role}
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
                setSelectedTaskForAssign(null)
                setSelectedWorkerForTask("")
                setSelectedItemMaintenanceForTaskAssign(null)
              }}
              disabled={assigningTaskIndex !== null}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmAssignTask}
              disabled={assigningTaskIndex !== null}
            >
              {assigningTaskIndex !== null ? (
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

      {/* ItemMaintenance Edit Dialog */}
      <Dialog open={itemMaintenanceDialogOpen} onOpenChange={setItemMaintenanceDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Maintenance Schedule</DialogTitle>
            <DialogDescription>
              Update the maintenance schedule details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="item-maintenance-name">Schedule Name</Label>
              <Input
                id="item-maintenance-name"
                value={currentItemMaintenance.name || ""}
                disabled={true}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="item-maintenance-start-date">Start Date</Label>
                <DatePicker
                  value={currentItemMaintenance.startDate ? new Date(currentItemMaintenance.startDate) : undefined}
                  onChange={() => {}}
                  disabled={true}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="item-maintenance-end-date">End Date</Label>
                <DatePicker
                  value={currentItemMaintenance.endDate ? new Date(currentItemMaintenance.endDate) : undefined}
                  onChange={() => {}}
                  disabled={true}
                />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="item-maintenance-no-end-date"
                checked={currentItemMaintenance.noEndDate || false}
                onCheckedChange={(checked) => {
                  setCurrentItemMaintenance({
                    ...currentItemMaintenance,
                    noEndDate: checked as boolean,
                    endDate: checked ? null : currentItemMaintenance.endDate,
                  })
                }}
                disabled={true}
              />
              <Label htmlFor="item-maintenance-no-end-date">No End Date</Label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="item-maintenance-status">Status</Label>
                <select
                  id="item-maintenance-status"
                  value={currentItemMaintenance.status || "pending"}
                  onChange={(e) => {
                    setCurrentItemMaintenance({
                      ...currentItemMaintenance,
                      status: e.target.value as any,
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
                  value={currentItemMaintenance.priority || ''}
                  onChange={(e) => {
                    setCurrentItemMaintenance({
                      ...currentItemMaintenance,
                      priority: e.target.value || null,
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
                value={currentItemMaintenance.notes || ''}
                onChange={(e) => {
                  setCurrentItemMaintenance({
                    ...currentItemMaintenance,
                    notes: e.target.value || null,
                  })
                }}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setItemMaintenanceDialogOpen(false)
                setCurrentItemMaintenance({
                  name: "",
                  startDate: "",
                  endDate: "",
                  noEndDate: false,
                  status: "pending",
                  priority: null,
                  notes: null,
                  tasks: null,
                })
                setEditingItemMaintenanceIndex(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editingItemMaintenanceIndex !== null && currentItemMaintenance.name) {
                  const updated = [...itemMaintenances]
                  updated[editingItemMaintenanceIndex] = {
                    ...updated[editingItemMaintenanceIndex],
                    ...currentItemMaintenance,
                  } as ItemMaintenance
                  setItemMaintenances(updated)
                  setItemMaintenanceDialogOpen(false)
                  setCurrentItemMaintenance({
                    name: "",
                    startDate: "",
                    endDate: "",
                    noEndDate: false,
                    status: "pending",
                    priority: null,
                    notes: null,
                    tasks: null,
                  })
                  setEditingItemMaintenanceIndex(null)
                }
              }}
              disabled={!currentItemMaintenance.name}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}

"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Plus, Edit, Trash2, ChevronDown, ChevronRight, ArrowLeft, ArrowUpDown, ArrowUp, ArrowDown, Copy, Download, Eye } from "lucide-react"
import { toast } from "sonner"
import { hvacApi } from "@/lib/services/hvac-api"
import { projectService, type Project } from "@/lib/services/project.service"
import type { HvacCalculationResponse } from "@/lib/validations/hvac-calculation"
import { OverallResultsWidget } from "./components"
import { calculateOverallResults } from "./utils"
import { HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants'
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { usePreferences } from '@/lib/contexts/preferences-context'
import { convertStoredAreaToDisplay } from '@/lib/utils/unit-conversion-helpers'
import { getAreaUnitLabel } from '@/lib/utils/unit-utils'
import { useProjectUnitSystem } from '@/hooks/use-project-unit-system'
import api from "@/lib/axios"
import { ScrollableTable } from "@/components/ui/scrollable-table"

// Validation schema for space creation
const createSpaceSchema = z.object({
  spaceName: z.string()
    .min(3, "Space name must be at least 3 characters")
    .max(55, "Space name must not exceed 55 characters")
    .trim(),
  projectId: z.string().min(1, "Please select a project"),
})

interface SpaceData extends HvacCalculationResponse {
  // Add any additional properties if needed
}

// Main component that uses useSearchParams
function HvacSpacesContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const projectId = searchParams.get('projectId')
  const taskId = searchParams.get('taskId')
  const { preferences } = usePreferences()
  const { unitSystem, isLoading: isUnitLoading } = useProjectUnitSystem(projectId)
  const convertArea = (value: number) => convertStoredAreaToDisplay(value, unitSystem)
  const getAreaUnit = () => getAreaUnitLabel(unitSystem)

  const [loading, setLoading] = useState(false)
  const [loadingModal, setLoadingModal] = useState(false)
  const [spaces, setSpaces] = useState<SpaceData[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedSpace, setSelectedSpace] = useState<SpaceData | null>(null)
  const [expandedSpace, setExpandedSpace] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [spaceToDelete, setSpaceToDelete] = useState<string | null>(null)
  const [newSpaceDialog, setNewSpaceDialog] = useState(false)
  const [copyDialogOpen, setCopyDialogOpen] = useState(false)
  const [spaceToCopy, setSpaceToCopy] = useState<SpaceData | null>(null)
  const [copyName, setCopyName] = useState("")
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false)

  // Sorting states
  const [sortField, setSortField] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  // Projects state
  const [projects, setProjects] = useState<Project[]>([])
  const [loadingProjects, setLoadingProjects] = useState(false)

  // Form handling with validation
  const form = useForm<z.infer<typeof createSpaceSchema>>({
    resolver: zodResolver(createSpaceSchema),
    defaultValues: {
      spaceName: "",
      projectId: projectId || "",
    }
  })

  const pageSize = 10
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = startIndex + pageSize

  // Fetch projects for dropdown
  const fetchProjects = async (retryCount = 0) => {
    let timeoutWarning: NodeJS.Timeout | undefined

    try {
      setLoadingProjects(true)

      // Set timeout warning after 8 seconds
      timeoutWarning = setTimeout(() => {
        setShowTimeoutWarning(true)
      }, 8000)

      if (projectId) {
        // If projectId is in URL, fetch only that specific project
        const response: any = await projectService.getProjectById(projectId)


        if (response.success && response.data) {
          // Convert single project to array format for consistency
          setProjects([response.data.data])
        }
      } else {
        // If no projectId, fetch all projects
        const response = await projectService.getProjects({
          page: 1,
          limit: 100, // Get all projects for dropdown
        })

        if (response.success && response.data?.data?.projects) {
          setProjects(response.data.data.projects)
        }
      }
    } catch (error: any) {
      console.error("Error fetching projects:", error)

      // Clear timeout warning on error
      if (timeoutWarning) {
        clearTimeout(timeoutWarning)
        setShowTimeoutWarning(false)
      }

      // Handle timeout errors specifically
      if (error.isTimeout || error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        if (retryCount < 2) {
          toast.error(`Request timed out. Retrying... (${retryCount + 1}/3)`)
          setTimeout(() => fetchProjects(retryCount + 1), 2000) // Retry after 2 seconds
          return
        } else {
          toast.error("Request timed out after multiple attempts. Please check your connection and try again.")
        }
      } else {
        toast.error("Failed to fetch projects")
      }
    } finally {
      // Clear timeout warning
      if (timeoutWarning) {
        clearTimeout(timeoutWarning)
        setShowTimeoutWarning(false)
      }
      setLoadingProjects(false)
    }
  }

  // Fetch spaces data with retry logic
  const fetchSpaces = async (retryCount = 0) => {
    try {
      setLoading(true)
      const response = await hvacApi.getHvacCalculations({
        page: currentPage,
        limit: pageSize,
        projectId: projectId || undefined, // Send projectId to filter spaces
      })

      if (response.success && response.data) {
        setSpaces(response.data.calculations)
        setTotalPages(response.data.pagination.totalPages)
      } else if (response.message) {
        toast.error(response.message)
      }
    } catch (error: any) {
      console.error("Error fetching spaces:", error)

      // Handle timeout errors specifically
      if (error.isTimeout || error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        if (retryCount < 2) {
          toast.error(`Request timed out. Retrying... (${retryCount + 1}/3)`)
          setTimeout(() => fetchSpaces(retryCount + 1), 2000) // Retry after 2 seconds
          return
        } else {
          toast.error("Request timed out after multiple attempts. Please check your connection and try again.")
        }
      } else {
        toast.error("Failed to fetch spaces")
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [projectId])

  useEffect(() => {
    fetchSpaces()
    if (projectId) {
      // Set the current project as selected in the form
      form.setValue("projectId", projectId)
    }
  }, [projectId, currentPage])

  // Sorting functions
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  // Sort spaces
  const sortedSpaces = React.useMemo(() => {
    if (!sortField) return spaces

    return [...spaces].sort((a: any, b: any) => {
      let aValue: any = a[sortField as keyof typeof a]
      let bValue: any = b[sortField as keyof typeof b]

      // Handle different data types
      if (sortField === "createdAt" || sortField === "updatedAt") {
        aValue = aValue ? new Date(aValue).getTime() : 0
        bValue = bValue ? new Date(bValue).getTime() : 0
      } else if (sortField === "project") {
        aValue = a.project?.name || ""
        bValue = b.project?.name || ""
      } else if (sortField === "size") {
        aValue = aValue || 0
        bValue = bValue || 0
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase()
        bValue = (bValue || "").toString().toLowerCase()
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
      return 0
    })
  }, [spaces, sortField, sortDirection])

  // Handle space creation
  const handleCreateSpace = async (data: z.infer<typeof createSpaceSchema>) => {
    try {
      setLoadingModal(true)
      // Use axios service to create a space record (minimal payload)
      const proj = projects.find(p => p.id === data.projectId)
      const response = await hvacApi.createSpace({
        spaceName: data.spaceName,
        projectId: data.projectId,
        projectName: proj?.name,
        height: 0,
        sizeSqrft: 0,
      })

      if (response.success) {
        toast.success("Space created successfully")
        setNewSpaceDialog(false)
        form.reset()
        fetchSpaces()
      } else if (response.error || response.message) {
        toast.error(response.error || response.message)
      }
    } catch (error: any) {
      console.error("Error creating space:", error)
      toast.error(error?.message || "Failed to create space")
    } finally {
      setLoadingModal(false)
    }
  }

  // Handle space deletion
  const handleDeleteSpace = async () => {
    if (!spaceToDelete) return

    try {
      setLoading(true)
      const response = await hvacApi.deleteHvacCalculation(spaceToDelete)

      if (response.success) {
        toast.success("Space deleted successfully")
        setDeleteDialogOpen(false)
        setSpaceToDelete(null)
        fetchSpaces()
      }
    } catch (error) {
      console.error("Error deleting space:", error)
      toast.error("Failed to delete space")
    } finally {
      setLoading(false)
    }
  }

  // Open copy dialog
  const handleCopyClick = (space: SpaceData) => {
    // Find the next available copy number
    let copyNumber = 1
    let suggestedName = `${space.spaceName} (Copy ${copyNumber})`
    
    // Check if suggested name already exists
    while (spaces.some(s => s.spaceName === suggestedName)) {
      copyNumber++
      suggestedName = `${space.spaceName} (Copy ${copyNumber})`
    }
    
    setSpaceToCopy(space)
    setCopyName(suggestedName)
    setCopyDialogOpen(true)
  }

  // Handle space copy with duplicate name handling
  const handleCopySpace = async () => {
    if (!spaceToCopy) return
    
    const space = spaceToCopy
    const spaceName = copyName.trim()

    if (!spaceName || spaceName.length < 3) {
      toast.error("Space name must be at least 3 characters")
      return
    }

    if (spaceName.length > 55) {
      toast.error("Space name must not exceed 55 characters")
      return
    }
    try {
      setLoading(true)
      setCopyDialogOpen(false)

      const spaceInputRaw = space.spaceInput as any
      const spaceOutputRaw = space.spaceOutput as any

      // Parse spaceInput if it's a string
      let parsedSpaceInput = typeof spaceInputRaw === 'string' 
        ? JSON.parse(spaceInputRaw) 
        : (spaceInputRaw || {})

      // Update space_name to the new copy name
      parsedSpaceInput.space_name = spaceName
      parsedSpaceInput.spaceName = spaceName

      const copyData = {
        spaceName: spaceName,
        projectId: space.projectId,
        projectName: space.projectName,
        sizeSqrft: space.sizeSqrft || 0,
        sizeCuft: space.sizeCuft || 0,
        // Use parsed and updated spaceInput
        spaceInput: parsedSpaceInput,
        // Parse spaceOutput if it's a string, or use empty object if pending
        spaceOutput: typeof spaceOutputRaw === 'string' ? 
          (spaceOutputRaw === '{}' ? {} : JSON.parse(spaceOutputRaw)) : 
          (spaceOutputRaw || {}),
      } as any

      const response = await hvacApi.createSpace(copyData)

      if (response.success) {
        toast.success(`Space copied successfully as "${spaceName}"`)
        fetchSpaces()
      } else {
        toast.error(response.error || response.message || "Failed to copy space")
        setCopyDialogOpen(true) // Reopen dialog on error
      }
    } catch (error: any) {
      console.error("Error copying space:", error)
      const errorMessage = error?.response?.data?.error || error?.message || "Failed to copy space"
      toast.error(errorMessage)
      setCopyDialogOpen(true) // Reopen dialog on error
    } finally {
      setLoading(false)
    }
  }

  // Handle space click to expand/collapse details
  const handleSpaceClick = (space: SpaceData) => {
    if (expandedSpace === space.id) {
      setExpandedSpace(null)
      setSelectedSpace(null)
    } else {
      setExpandedSpace(space.id)
      setSelectedSpace(space)
    }
  }

  // Navigate to space detail/edit page
  const handleEditSpace = (spaceId: string) => {
    router.push(`/premium-calculator/space/${spaceId}`)
  }

  // Navigate back
  const handleBack = () => {
    if (projectId) {
      // Navigate to project details page with heat-load-calculation stage active
      router.push(`/projects/${projectId}?tab=stages&stage=heat-load-calculation`)
    } else {
      router.back()
    }
  }

  // Download Summary Excel for this project
  const handleDownloadSummary = async () => {
    if (!projectId) { toast.error('No project selected'); return }
    try {
      toast.success('Preparing Download - Generating Heat Load Summary Excel...')
      const response = await fetch(`/api/projects/${projectId}/hvac/exportSummary`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        const safeName = (spaces[0]?.projectName || 'Project').replace(/[^a-zA-Z0-9]/g, '_')
        a.download = `${safeName}_Heat_Load_Summary_${new Date().toISOString().split('T')[0]}.xlsx`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
        toast.success('Download Started - Heat Load Summary Excel is downloading.')
      } else {
        toast.error('Could not export Heat Load Summary.')
      }
    } catch {
      toast.error('Could not export Heat Load Summary.')
    }
  }

  // Get project name from first space (if available)
  const projectName = spaces[0]?.projectName || "HVAC Spaces"
  const spacesCount = spaces.length

  // Calculate overall results using utility function with unit system
   const overallResults = isUnitLoading ? null : calculateOverallResults(spaces, projectId, unitSystem)
  // Persist overall summary to the linked workflow task (if taskId present)
  useEffect(() => {
    const persistTaskSummary = async () => {
      if (!taskId) return
      try {
        const summaryPayload = {
          projectId,
          spacesCount: spaces.length,
          overallResults,
          updatedAt: new Date().toISOString(),
        }
        
        // Update task with hvacSummary in dedicated field
        // Get current task to check if description needs cleaning
        const taskRes = await api.get(`/api/workflow/tasks/${taskId}`)
        const updateBody: any = {
          hvacSummary: summaryPayload
        }

        if (taskRes.data) {
          const t = taskRes.data
          const currentDescription = t?.data?.description || ''
          // Clean description if it contains [HVAC_SUMMARY] tag
          if (currentDescription.includes('[HVAC_SUMMARY]')) {
            const cleanedDescription = currentDescription.replace(/\n\n\[HVAC_SUMMARY\][\s\S]*$/m, '').trim()
            updateBody.description = cleanedDescription
          }
        }

        await api.post(`/api/workflow/tasks/${taskId}`, updateBody)
      } catch {
        // ignore silently; summary persistence is best-effort
      }
    }
    // Persist whenever spaces or projectId change
    persistTaskSummary()
  }, [taskId, projectId, spaces])

  return (
    <div className="container mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="p-2 hover:bg-gray-100 dark:hover:bg-muted"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-foreground">{projectName}</h1>
              <p className="text-sm text-gray-600 dark:text-muted-foreground mt-1">
                {spacesCount > 0 ? (
                  <>
                    {spacesCount} {spacesCount === 1 ? 'space' : 'spaces'} •
                    {spaces.filter(s => s.spaceOutput && Object.keys(s.spaceOutput).length > 0).length} calculated
                  </>
                ) : (
                  ""
                )}
                {loading && (
                  <span className="ml-2 text-blue-600">
                    • Loading...
                  </span>
                )
                // :<span className="ml-2 text-blue-600">
                //     • {unitSystem}
                //   </span>
                  }
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {spaces.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/premium-calculator/space/summary-preview?projectId=${projectId}`)}
                  className="text-sm"
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Preview Summary
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadSummary}
                  className="text-sm"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Summary Excel
                </Button>
              </>
            )}
          <Dialog open={newSpaceDialog} onOpenChange={(open) => {
            setNewSpaceDialog(open)
            if (!open) {
              form.reset()
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-2" />
                New Space
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Space</DialogTitle>
              </DialogHeader>
              <form onSubmit={form.handleSubmit(handleCreateSpace)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="project">Project <span className="text-red-500">*</span></Label>
                  <select
                    value={form.watch("projectId")}
                    onChange={(e) => form.setValue("projectId", e.target.value)}
                    disabled={loadingProjects || !!projectId} // Disable if projectId is in URL
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} - {project.clientName}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.projectId && (
                    <p className="text-sm text-red-600">{form.formState.errors.projectId.message}</p>
                  )}
                  {projectId && (
                    <p className="text-sm text-blue-600">
                      Project is locked to current selection from URL
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="spaceName">Space Name <span className="text-red-500">*</span></Label>
                  <Input
                    id="spaceName"
                    placeholder="Enter space name"
                    {...form.register("spaceName")}
                    maxLength={55}
                    className={form.formState.errors.spaceName ? "border-red-500" : ""}
                  />
                  {form.formState.errors.spaceName && (
                    <p className="text-sm text-red-600">{form.formState.errors.spaceName.message}</p>
                  )}
                </div>

                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button
                    type="submit"
                    disabled={loadingModal}
                  >
                    {loadingModal ? "Creating..." : "Add"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>
      </div>

      {/* Timeout Warning */}
      {showTimeoutWarning && (
        <div className="mb-4 p-4 bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-200 dark:border-yellow-500/30 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium text-yellow-800 dark:text-yellow-400">
              Slow connection detected. Requests may take longer than usual.
            </span>
          </div>
        </div>
      )}

      {/* Overall Results Widget */}
      <OverallResultsWidget
        data={overallResults}
        projectId={projectId}
        unitSystem={unitSystem}
        isLoadingUnit={isUnitLoading}
      />

      {/* Spaces Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
            HVAC Spaces
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollableTable>
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="bg-gray-50/50 dark:bg-muted/30">
                <TableHead className="w-16 text-center font-semibold">S.No.</TableHead>
                {/* <TableHead 
                  className="font-semibold cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort("project")}
                >
                  <div className="flex items-center gap-2">
                    Project Name
                    {sortField === "project" ? (
                      sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                    ) : (
                      <ArrowUpDown className="h-4 w-4 opacity-50" />
                    )}
                  </div>
                </TableHead> */}
                <TableHead
                  className="font-semibold cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-2">
                    Space Name
                    {sortField === "name" ? (
                      sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                    ) : (
                      <ArrowUpDown className="h-4 w-4 opacity-50" />
                    )}
                  </div>
                </TableHead>
                <TableHead
                  className="font-semibold cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort("size")}
                >
                  <div className="flex items-center gap-2">
                    Size {isUnitLoading ? '(...)' : `(${getAreaUnit()})`}
                    {sortField === "size" ? (
                      sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                    ) : (
                      <ArrowUpDown className="h-4 w-4 opacity-50" />
                    )}
                  </div>
                </TableHead>
                <TableHead
                  className="font-semibold cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-2">
                    Status
                    {sortField === "status" ? (
                      sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                    ) : (
                      <ArrowUpDown className="h-4 w-4 opacity-50" />
                    )}
                  </div>
                </TableHead>
                <TableHead className="w-24 text-center font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      <span className="ml-2">Loading spaces...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : spaces.length > 0 ? (
                <>
                  {sortedSpaces.map((space, index) => (
                    <React.Fragment key={space.id}>
                      <TableRow
                        className="cursor-pointer hover:bg-gray-50/50 dark:hover:bg-muted/30 transition-colors"
                        onClick={() => handleSpaceClick(space)}
                      >
                        <TableCell className="text-center font-medium text-gray-600 dark:text-muted-foreground">
                          {startIndex + index + 1}
                        </TableCell>
                        {/* <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            <span className="text-gray-900">
                              {space.projectName || "Unknown Project"}
                            </span>
                          </div>
                        </TableCell> */}
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {/* {expandedSpace === space.id ? (
                              <ChevronDown className="h-4 w-4 text-blue-600" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-gray-400" />
                            )} */}
                            <span className="text-gray-900 dark:text-foreground hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                              {space.spaceName}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {isUnitLoading ? (
                              <span className="text-gray-400 text-sm">—</span>
                            ) : (
                              <>
                                <span className="font-medium text-gray-900 dark:text-foreground">
                                  {space.sizeSqrft ? formatToPrecision(convertArea(space.sizeSqrft), CalculationType.AREA) : "0.0"}
                                </span>
                                <span className="text-xs text-gray-500 dark:text-muted-foreground">{getAreaUnit()}</span>
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {space.spaceOutput && Object.keys(space.spaceOutput).length > 0 ? (
                              <>
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                <span className="text-sm font-medium text-green-700 dark:text-green-400">Calculated</span>
                              </>
                            ) : (
                              <>
                                <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                                <span className="text-sm font-medium text-yellow-700 dark:text-yellow-400">Pending</span>
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center space-x-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleEditSpace(space.id)
                              }}
                              className="h-8 w-8 p-0 text-blue-600 dark:text-blue-400 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                              title="Edit space"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleCopyClick(space)
                              }}
                              className="h-8 w-8 p-0 text-green-600 dark:text-green-400 hover:text-green-800 hover:bg-green-50 dark:hover:bg-green-500/10"
                              title="Copy space"
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSpaceToDelete(space.id)
                                setDeleteDialogOpen(true)
                              }}
                              className="h-8 w-8 p-0 text-red-600 dark:text-red-400 hover:text-red-800 hover:bg-red-50 dark:hover:bg-red-500/10"
                              title="Delete space"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>

                      {/* Expanded Details */}
                      {expandedSpace === space.id && (
                        <TableRow>
                          <TableCell colSpan={6} className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-0">
                            <div className="p-6">
                              <div className="mb-4">
                                <h4 className="text-lg font-semibold text-gray-900 dark:text-foreground mb-2">Calculation Results</h4>
                                <div className="w-12 h-1 bg-blue-600 rounded"></div>
                              </div>

                              {space.spaceOutput && Object.keys(space.spaceOutput).length > 0 ? (
                                <div className="bg-white dark:bg-card rounded-lg border dark:border-border shadow-sm overflow-hidden">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="bg-gray-100/50 dark:bg-muted/40">
                                        <TableHead className="font-semibold text-gray-700 dark:text-foreground">Parameter</TableHead>
                                        <TableHead className="font-semibold text-gray-700 dark:text-foreground text-center">Summer</TableHead>
                                        <TableHead className="font-semibold text-gray-700 dark:text-foreground text-center">Monsoon</TableHead>
                                        <TableHead className="font-semibold text-gray-700 dark:text-foreground text-center">Winter</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      <TableRow className="hover:bg-gray-50/50 dark:hover:bg-muted/30">
                                        <TableCell className="font-medium text-gray-900 dark:text-foreground">
                                          Cooling Load (TR)
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                                            {(space.spaceOutput as any)?.mainCalculationResult?.TR !== undefined ? formatToPrecision((space.spaceOutput as any).mainCalculationResult.TR, CalculationType.POWER) : "-"}
                                          </span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-500/20 text-green-800 dark:text-green-300">
                                            {(space.spaceOutput as any)?.monsoonCal?.TR !== undefined ? formatToPrecision((space.spaceOutput as any).monsoonCal.TR, CalculationType.POWER) : ((space.spaceOutput as any)?.monsoonCal?.TRmonsoon !== undefined ? formatToPrecision((space.spaceOutput as any).monsoonCal.TRmonsoon, CalculationType.POWER) : "-")}
                                          </span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300">
                                            {space.spaceOutput?.winterCal?.TR ? formatToPrecision(space.spaceOutput.winterCal.TR, CalculationType.POWER) : "-"}
                                          </span>
                                        </TableCell>
                                      </TableRow>
                                      <TableRow className="hover:bg-gray-50/50 dark:hover:bg-muted/30">
                                        <TableCell className="font-medium text-gray-900 dark:text-foreground">
                                          Effective Room Sensible Heat (BTU/hr)
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.mainCalculationResult?.ershResult ?? "-"}
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.monsoonCal?.ershResult ?? (space.spaceOutput as any)?.monsoonCal?.ershResultMonsoon ?? "-"}
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.winterCal?.ershResult ?? (space.spaceOutput as any)?.winterCal?.ershResultWinter ?? "-"}
                                        </TableCell>
                                      </TableRow>
                                      <TableRow className="hover:bg-gray-50/50 dark:hover:bg-muted/30">
                                        <TableCell className="font-medium text-gray-900 dark:text-foreground">
                                          Effective Room Latent Heat (BTU/hr)
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.mainCalculationResult?.effectiveRoomLatentHeatErlh ?? "-"}
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.monsoonCal?.effectiveRoomLatentHeatErlh ?? (space.spaceOutput as any)?.monsoonCal?.effectiveRoomLatentHeatErlhMonsoon ?? "-"}
                                        </TableCell>
                                        <TableCell className="text-center text-sm text-gray-700 dark:text-muted-foreground">
                                          {(space.spaceOutput as any)?.winterCal?.effectiveRoomLatentHeatErlh ?? (space.spaceOutput as any)?.winterCal?.effectiveRoomLatentHeatErlhWinter ?? "-"}
                                        </TableCell>
                                      </TableRow>
                                      <TableRow className="hover:bg-gray-50/50 dark:hover:bg-muted/30 border-t-2 border-gray-200 dark:border-border">
                                        <TableCell className="font-semibold text-gray-900 dark:text-foreground">
                                          Grand Total Heat (BTU/hr)
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="font-semibold text-blue-700 dark:text-blue-400">
                                            {(space.spaceOutput as any)?.mainCalculationResult?.grandTotalHeat ?? "-"}
                                          </span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="font-semibold text-green-700 dark:text-green-400">
                                            {space.spaceOutput?.monsoonCal?.grandTotalHeat || "-"}
                                          </span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                          <span className="font-semibold text-orange-700 dark:text-orange-400">
                                            {space.spaceOutput?.winterCal?.grandTotalHeat || "-"}
                                          </span>
                                        </TableCell>
                                      </TableRow>
                                    </TableBody>
                                  </Table>
                                </div>
                              ) : (
                                <div className="bg-white dark:bg-card rounded-lg border-2 border-dashed border-gray-300 dark:border-border p-8 text-center">
                                  <div className="text-gray-400 mb-2">
                                    <svg
                                      className="w-12 h-12 mx-auto"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={1.5}
                                        d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                                      />
                                    </svg>
                                  </div>
                                  <h5 className="text-lg font-medium text-gray-600 mb-1">No Calculations Available</h5>
                                  <p className="text-gray-500 text-sm">
                                    Click "Edit" to add parameters and perform HVAC calculations.
                                  </p>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </>
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16">
                    <div className="flex flex-col items-center">
                      <div className="text-gray-400 mb-6">
                        <svg
                          className="w-20 h-20"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                          />
                        </svg>
                      </div>
                      <h5 className="text-xl font-semibold text-gray-700 mb-2">
                        No HVAC Spaces Found
                      </h5>
                      <p className="text-gray-500 mb-4 max-w-md text-center">
                        Get started by creating your first HVAC space. You can add calculation parameters and generate heat load reports.
                      </p>
                      <Button
                        onClick={() => setNewSpaceDialog(true)}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        New Space
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </ScrollableTable>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-end items-center p-4 border-t">
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-gray-600">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              You will not be able to recover this space! This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSpace}
              className="bg-red-600 hover:bg-red-700"
            >
              Yes, delete it!
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Copy Space Dialog */}
      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy Space</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="copy-name">
                Space Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="copy-name"
                value={copyName}
                onChange={(e) => setCopyName(e.target.value)}
                placeholder="Enter space name"
                maxLength={55}
                required
              />
              <p className="text-xs text-muted-foreground">
                {copyName.length}/55 characters
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCopyDialogOpen(false)
                setCopyName("")
                setSpaceToCopy(null)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCopySpace}
              disabled={loading || !copyName.trim() || copyName.trim().length < 3 || copyName.trim().length > 55}
            >
              {loading ? "Copying..." : "Copy Space"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Loading component for Suspense fallback
function HvacSpacesLoading() {
  return (
    <div className="container mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-8 h-8 bg-gray-200 rounded animate-pulse"></div>
            <div>
              <div className="w-48 h-8 bg-gray-200 rounded animate-pulse mb-2"></div>
              <div className="w-32 h-4 bg-gray-200 rounded animate-pulse"></div>
            </div>
          </div>
          <div className="w-32 h-10 bg-gray-200 rounded animate-pulse"></div>
        </div>
      </div>

      <div className="bg-white rounded-lg border shadow-sm">
        <div className="p-6 border-b">
          <div className="w-32 h-6 bg-gray-200 rounded animate-pulse"></div>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <div className="w-8 h-4 bg-gray-200 rounded animate-pulse"></div>
                <div className="w-32 h-4 bg-gray-200 rounded animate-pulse"></div>
                <div className="w-24 h-4 bg-gray-200 rounded animate-pulse"></div>
                <div className="w-16 h-4 bg-gray-200 rounded animate-pulse"></div>
                <div className="w-20 h-4 bg-gray-200 rounded animate-pulse"></div>
                <div className="w-16 h-4 bg-gray-200 rounded animate-pulse"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Main page component with Suspense boundary
export default function HvacSpacesPage() {
  return (
    <Suspense fallback={<HvacSpacesLoading />}>
      <HvacSpacesContent />
    </Suspense>
  )
}

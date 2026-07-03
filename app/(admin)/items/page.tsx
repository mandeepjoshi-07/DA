"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NumericInput } from "@/components/ui/numeric-input"
import { Badge } from "@/components/ui/badge"

import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Check, ChevronsUpDown, Plus } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { Search, MoreHorizontal, Edit, Eye, Trash2, Package, X, ChevronUp, ChevronDown, AlertTriangle, ArrowUpDown, ArrowUp, ArrowDown, Download, Upload, Loader2 } from 'lucide-react'
import {
  inventoryItemService,
  type InventoryItem,
} from "@/lib/services/inventory-item.service"
import { maintenanceTemplateService, type MaintenanceTemplate } from "@/lib/services/maintenance-template.service"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { useDebounce } from "@/hooks/use-debounce"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import { cn } from "@/lib/utils"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"

interface PaginationData {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

// Units that must be whole numbers — no decimals allowed
const WHOLE_NUMBER_UNITS = new Set(["pieces", "units", "rolls", "box"])

// Category to unit mapping
const categoryUnitMap: Record<string, string[]> = {
  "AC Systems": ["pieces", "units", "TR"],
  "Ductwork": ["ft", "m", "sq ft", "pieces"],
  "Fittings": ["pieces", "units", "ft", "m"],
  "Insulation": ["sq ft", "m²", "rolls", "pieces", "ft", "m"],
  "Controls": ["pieces", "units", "box"],
  "Refrigerants": ["kg", "lb", "pieces", "units"],
  "Equipment": ["pieces", "units", "TR"],
  "Tools": ["pieces", "units", "box"],
  "Hardware": ["pieces", "units", "box", "kg", "lb"],
  "Returnable": ["pieces", "units"],
}

// Available categories for inventory items and maintenance templates
const availableCategories = [
  "AC Systems",
  "Ductwork",
  "Fittings",
  "Insulation",
  "Controls",
  "Refrigerants",
  "Equipment",
  "Tools",
  "Hardware",
  "Returnable",
]

// Helper function to format unit display names
const formatUnitName = (unit: string): string => {
  const unitMap: Record<string, string> = {
    "TR": "Ton of Refrigeration",
    "m²": "m²",
    "sq ft": "Square Feet",
    "ft": "Feet",
    "m": "Meters",
    "kg": "Kilograms",
    "lb": "Pounds",
    "pieces": "Pieces",
    "units": "Units",
    "rolls": "Rolls",
    "box": "Box",
  }
  return unitMap[unit] || unit.charAt(0).toUpperCase() + unit.slice(1)
}

// Helper to get a descriptive label for the size/capacity field based on unit
const getSizeLabel = (unit: string): string => {
  const labelMap: Record<string, string> = {
    "ft": "Length (Feet)",
    "m": "Length (Meters)",
    "sq ft": "Area (sq ft)",
    "m²": "Area (m²)",
    "kg": "Weight (Kg)",
    "lb": "Weight (lb)",
    "pieces": "Quantity of Units",
    "units": "Quantity of Units",
    "rolls": "Quantity of Units (Rolls)",
    "box": "Quantity of Units (Box)",
  }
  return labelMap[unit] || `Size (${unit})`
}

export default function ItemsPage() {
  const { formatCurrency, formatIndianCurrency, formatDate, preferences } = useFormatting()
  const [items, setItems] = useState<InventoryItem[]>([])
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  })
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [maintenanceTemplates, setMaintenanceTemplates] = useState<MaintenanceTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(false)
  const isInitialLoadRef = React.useRef(true)

  // New template dialog state
  const [isNewTemplateDialogOpen, setIsNewTemplateDialogOpen] = useState(false)
  const [newTemplate, setNewTemplate] = useState({
    name: "",
    description: "",
    frequency: "monthly" as "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom",
    frequencyDays: undefined as number | undefined,
    tasks: "",
    estimatedDuration: undefined as number | undefined,
    priority: "medium" as "low" | "medium" | "high" | "critical",
    type: "preventive" as "preventive" | "corrective" | "inspection",
    serviceType: "free" as "free" | "paid" | "amc",
    servicePrice: undefined as number | undefined,
    category: "",
  })
  const [templateFormErrors, setTemplateFormErrors] = useState<Record<string, string>>({})
  const [templateFormLoading, setTemplateFormLoading] = useState(false)

  // Popover open state for maintenance template dropdowns
  const [isCreateTemplatePopoverOpen, setIsCreateTemplatePopoverOpen] = useState(false)
  const [isEditTemplatePopoverOpen, setIsEditTemplatePopoverOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 1000)
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  // Sorting states
  const [sortField, setSortField] = useState<keyof InventoryItem | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")

  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isPurchasedEditDialogOpen, setIsPurchasedEditDialogOpen] = useState(false)
  const [isPurchasedDeleteDialogOpen, setIsPurchasedDeleteDialogOpen] = useState(false)

  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    getRemainingCount,
    showUpgradeModal,
    loading: limitsLoading,
    refetch,
  } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [bulkUploadLoading, setBulkUploadLoading] = useState(false)
  const [templateLoading, setTemplateLoading] = useState(false)
  const bulkUploadInputRef = React.useRef<HTMLInputElement>(null)
  const [bulkErrorDialog, setBulkErrorDialog] = useState(false)
  const [bulkErrors, setBulkErrors] = useState<Array<{ row: number; message: string }>>([])
  const [bulkErrorSummary, setBulkErrorSummary] = useState("")

  // Selected item
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)

  // Form states
  const [formLoading, setFormLoading] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [newItem, setNewItem] = useState({
    name: "",
    description: "",
    sku: "",
    category: "AC Systems",
    unit: "pieces",
    brand: "",
    model: "",
    specifications: "",
    quantity: 0,
    minStock: 0,
    capacity: undefined as number | undefined,
    location: "",
    status: "active" as const,
    supplierId: "",
    maintenanceTemplateId: "",
  })

  // Editing item state
  const [editingItem, setEditingItem] = useState<Partial<InventoryItem>>({})

  // Fetch items
  const fetchItems = async (page = 1, limit = itemsPerPage, isInitial = false) => {
    try {
      // Use full page loading only for initial load
      if (isInitial || isInitialLoadRef.current) {
        setLoading(true)
        setTableLoading(false)
        isInitialLoadRef.current = false
      } else {
        // Use table loading for filtering and pagination
        setTableLoading(true)
        setLoading(false)
      }

      const response: any = await inventoryItemService.getInventoryItems({
        page,
        limit,
        search: debouncedSearch || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      })

      if (response.success) {
        setItems(response.data.data.items)
        setPagination(response.data.data.pagination)
      } else {
        toast.error(response.error || "Failed to fetch items")
      }
    } catch (error) {
      console.error("Fetch items error:", error)
      toast.error("Failed to fetch items")
    } finally {
      setLoading(false)
      setTableLoading(false)
    }
  }

  // Fetch maintenance templates
  const fetchMaintenanceTemplates = async () => {
    try {
      const response: any = await maintenanceTemplateService.getMaintenanceTemplates({ all: true });

      if (response?.data?.success) {
        setMaintenanceTemplates(response?.data?.data?.templates || [])
      }
    } catch (error) {
      console.error("Fetch maintenance templates error:", error)
    }
  }

  // Filter maintenance templates by category
  const getFilteredTemplates = (category: string): MaintenanceTemplate[] => {
    if (!category) return maintenanceTemplates

    return maintenanceTemplates.filter((template: MaintenanceTemplate) => {
      // Show templates that match the category, or templates with no category (for backward compatibility)
      return !template.category || template.category === category
    })
  }

  // Handle create new template
  const handleCreateTemplate = async () => {
    setTemplateFormErrors({})
    setTemplateFormLoading(true)

    try {
      // Validate form
      const errors: Record<string, string> = {}

      if (!newTemplate.name.trim()) {
        errors.name = "Template name is required"
      }

      if (newTemplate.frequency === "custom" && (!newTemplate.frequencyDays || newTemplate.frequencyDays <= 0)) {
        errors.frequencyDays = "Frequency days is required when frequency is 'custom'"
      }

      if (Object.keys(errors).length > 0) {
        setTemplateFormErrors(errors)
        setTemplateFormLoading(false)
        return
      }

      // Prepare tasks as JSON string if provided
      let tasksString: string | undefined = undefined
      if (newTemplate.tasks.trim()) {
        // Try to parse as JSON array, if not, treat as plain text and convert to array
        try {
          JSON.parse(newTemplate.tasks)
          tasksString = newTemplate.tasks
        } catch {
          // If not valid JSON, convert to array format
          const tasksArray = newTemplate.tasks.split('\n').filter((t: string) => t.trim())
          tasksString = JSON.stringify(tasksArray)
        }
      }

      const templateData = {
        name: newTemplate.name.trim(),
        description: newTemplate.description.trim() || undefined,
        frequency: newTemplate.frequency,
        frequencyDays: newTemplate.frequency === "custom" ? newTemplate.frequencyDays : undefined,
        tasks: tasksString,
        estimatedDuration: newTemplate.estimatedDuration || undefined,
        priority: newTemplate.priority,
        type: newTemplate.type,
        serviceType: newTemplate.serviceType,
        servicePrice: newTemplate.serviceType !== "free" ? (newTemplate.servicePrice || undefined) : undefined,
        category: newTemplate.category || undefined,
      }

      const response: any = await maintenanceTemplateService.createMaintenanceTemplate(templateData)

      if (response?.data?.success) {
        // Refresh templates list
        await fetchMaintenanceTemplates()

        // Select the newly created template
        const newTemplateId = response.data.data.id
        if (isAddDialogOpen) {
          setNewItem({ ...newItem, maintenanceTemplateId: newTemplateId })
        } else if (isEditDialogOpen) {
          setEditingItem({ ...editingItem, maintenanceTemplateId: newTemplateId } as any)
        }

        // Reset form and close dialog
        setNewTemplate({
          name: "",
          description: "",
          frequency: "monthly",
          frequencyDays: undefined,
          tasks: "",
          estimatedDuration: undefined,
          priority: "medium",
          type: "preventive",
          serviceType: "free",
          servicePrice: undefined,
          category: "",
        })
        setTemplateFormErrors({})
        setIsNewTemplateDialogOpen(false)
        toast.success("Maintenance template created successfully")
      } else {
        toast.error(response?.data?.error || "Failed to create maintenance template")
      }
    } catch (error: any) {
      console.error("Create template error:", error)
      if (error?.response?.data?.error) {
        toast.error(error.response.data.error)
      } else {
        toast.error("Failed to create maintenance template")
      }
    } finally {
      setTemplateFormLoading(false)
    }
  }

  // Handle template dropdown change with "Add new" option
  const handleTemplateChange = (value: string, isEdit: boolean = false) => {
    if (value === "__add_new__") {
      setIsNewTemplateDialogOpen(true)
    } else {
      if (isEdit) {
        setEditingItem({ ...editingItem, maintenanceTemplateId: value } as any)
      } else {
        setNewItem({ ...newItem, maintenanceTemplateId: value })
      }
    }
  }

  // Load data on component mount and when filters change
  useEffect(() => {
    // Reset to page 1 when filters change
    // Use isInitialLoadRef to determine if this is the first load
    fetchItems(1, itemsPerPage, isInitialLoadRef.current)
  }, [debouncedSearch, categoryFilter, statusFilter, itemsPerPage])

  useEffect(() => {
    fetchMaintenanceTemplates()
  }, [])

  // Sorting functions
  const handleSort = (field: keyof InventoryItem) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  // Sort items (filtering is done server-side via API)
  const filteredAndSortedItems = React.useMemo(() => {
    // Items are already filtered by the API, so we only need to sort
    let sorted = [...items]

    // Sorting
    if (sortField) {
      sorted.sort((a, b) => {
        let aValue: any = a[sortField]
        let bValue: any = b[sortField]

        // Handle different data types
        if (sortField === "quantity" || sortField === "minStock" || sortField === "unitPrice") {
          aValue = aValue || 0
          bValue = bValue || 0
        } else if (sortField === "createdAt" || sortField === "updatedAt") {
          aValue = aValue ? new Date(aValue).getTime() : 0
          bValue = bValue ? new Date(bValue).getTime() : 0
        } else {
          // String fields
          aValue = (aValue || "")?.toString()?.toLowerCase()
          bValue = (bValue || "")?.toString()?.toLowerCase()
        }

        if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
        if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
        return 0
      })
    }

    return sorted
  }, [items, sortField, sortDirection])

  // Handle pagination
  const handlePageChange = (page: number) => {
    fetchItems(page, itemsPerPage, false)
  }


  // Handle add item button click with limit check
  const handleAddItemClick = async () => {
    // Check for subscription expiry first
    if (!subscription?.isActive) {
      setIsPlanWarningOpen(true)
      return
    }

    if (!(await canCreate(FeatureModule.INVENTORY))) {
      setShowUpgradeModalState(true)
      return
    }
    setIsAddDialogOpen(true)
  }

  // Handle add item
  const handleAddItem = async () => {
    if (!(await canCreate(FeatureModule.INVENTORY))) {
      setShowUpgradeModalState(true)
      return
    }

    if (!validateForm(newItem)) {
      // toast.error("Please fix the validation errors before submitting")
      return
    }

    try {
      setFormLoading(true)
      const itemData = {
        ...newItem,
        sku: newItem.sku?.trim() || undefined,
        capacity: newItem.capacity && newItem.capacity > 0 ? newItem.capacity : undefined,
        supplierId: undefined,
        maintenanceTemplateId: newItem.maintenanceTemplateId || undefined,
      }

      const response: any = await inventoryItemService.createInventoryItem(itemData)

      if (response.success) {
        setItems([response.data.data, ...items])
        setNewItem({
          name: "",
          description: "",
          sku: "",
          category: "AC Systems",
          unit: "pieces",
          brand: "",
          model: "",
          specifications: "",
          quantity: 0,
          minStock: 0,
          capacity: undefined,
          location: "",
          status: "active",
          supplierId: "",
          maintenanceTemplateId: "",
        })
        clearFormErrors()
        setIsAddDialogOpen(false)
        toast.success(response.message)
        await refetch(FeatureModule.INVENTORY)
      } else {
        // Handle specific field errors - check both error and message fields
        const errorMessage = response.error || response.message || "Failed to create item"
        if (errorMessage.includes("Serial number already exists")) {
          setFormErrors({ serialNumber: "Serial number already exists" })
        } else if (errorMessage.includes("SKU already exists")) {
          setFormErrors({ sku: "SKU already exists" })
        } else {
          setFormErrors({ general: errorMessage })
        }
        toast.error(errorMessage)
      }
    } catch (error: any) {
      console.error("Add item error:", error)

      // Handle API errors that might be in the response
      if (error.response?.data) {
        const apiError = error.response.data
        const errorMessage = apiError.error || apiError.message || "Failed to create item"
        if (errorMessage.includes("Serial number already exists")) {
          setFormErrors({ serialNumber: "Serial number already exists" })
        } else if (errorMessage.includes("SKU already exists")) {
          setFormErrors({ sku: "SKU already exists" })
        } else {
          setFormErrors({ general: errorMessage })
        }
        toast.error(errorMessage)
      } else {
        setFormErrors({ general: "Failed to create item" })
        toast.error("Failed to create item")
      }
    } finally {
      setFormLoading(false)
    }
  }

  // Handle edit item
  const handleEditItem = (item: InventoryItem) => {
    setSelectedItem(item)
    setEditingItem({
      ...item,
      maintenanceTemplateId: (item as any).maintenanceTemplateId || "",
    } as any)
    setIsEditDialogOpen(true)
  }

  // Handle save edited item
  const handleSaveEditedItem = async () => {
    if (!selectedItem) {
      toast.error("No item selected")
      return
    }

    if (!validateForm(editingItem)) {
      toast.error("Please fix the validation errors before submitting")
      return
    }

    try {
      setFormLoading(true)
      const updateData = {
        ...editingItem,
        sku: editingItem.sku?.trim() || undefined,
        capacity: editingItem.capacity && editingItem.capacity > 0 ? editingItem.capacity : undefined,
        supplierId: undefined,
        maintenanceTemplateId: (editingItem as any).maintenanceTemplateId === "" ? null : ((editingItem as any).maintenanceTemplateId || undefined),
      }

      const response: any = await inventoryItemService.updateInventoryItem(selectedItem.id, updateData)

      if (response.success) {
        setItems(items.map((i: InventoryItem) => (i.id === selectedItem.id ? response.data.data : i)))
        setIsEditDialogOpen(false)
        setSelectedItem(null)
        setEditingItem({})
        clearFormErrors()
        toast.success(response.message)
      } else {
        // Handle specific field errors - check both error and message fields
        const errorMessage = response.error || response.message || "Failed to update item"
        if (errorMessage.includes("Serial number already exists")) {
          setFormErrors({ serialNumber: "Serial number already exists" })
        } else if (errorMessage.includes("SKU already exists")) {
          setFormErrors({ sku: "SKU already exists" })
        } else if (errorMessage.includes("Item name cannot be modified")) {
          setFormErrors({ name: "Item name cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else if (errorMessage.includes("SKU cannot be modified")) {
          setFormErrors({ sku: "SKU cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else if (errorMessage.includes("Category cannot be modified")) {
          setFormErrors({ category: "Category cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else {
          setFormErrors({ general: errorMessage })
          toast.error(errorMessage)
        }
      }
    } catch (error: any) {
      console.error("Update item error:", error)

      // Handle API errors that might be in the response
      if (error.response?.data) {
        const apiError = error.response.data
        const errorMessage = apiError.error || apiError.message || "Failed to update item"
        if (errorMessage.includes("Serial number already exists")) {
          setFormErrors({ serialNumber: "Serial number already exists" })
        } else if (errorMessage.includes("SKU already exists")) {
          setFormErrors({ sku: "SKU already exists" })
        } else if (errorMessage.includes("Item name cannot be modified")) {
          setFormErrors({ name: "Item name cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else if (errorMessage.includes("SKU cannot be modified")) {
          setFormErrors({ sku: "SKU cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else if (errorMessage.includes("Category cannot be modified")) {
          setFormErrors({ category: "Category cannot be modified for purchased items" })
          toast.error(errorMessage)
        } else {
          setFormErrors({ general: errorMessage })
          toast.error(errorMessage)
        }
      } else {
        setFormErrors({ general: "Failed to update item" })
        toast.error("Failed to update item")
      }
    } finally {
      setFormLoading(false)
    }
  }

  // Handle view item
  const handleViewItem = (item: InventoryItem) => {
    setSelectedItem(item)
    setIsViewDialogOpen(true)
  }

  // Handle delete item
  const handleDeleteItem = (item: InventoryItem) => {
    // Check if item has been purchased
    if (item.isPurchased) {
      setSelectedItem(item)
      setIsPurchasedDeleteDialogOpen(true)
      return
    }

    setSelectedItem(item)
    setIsDeleteDialogOpen(true)
  }

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!selectedItem) return

    try {
      setFormLoading(true)
      const response: any = await inventoryItemService.deleteInventoryItem(selectedItem.id)

      if (response.success) {
        setItems(items.filter((i: InventoryItem) => i.id !== selectedItem.id))
        setIsDeleteDialogOpen(false)
        setSelectedItem(null)
        toast.success(response.message)
        await refetch(FeatureModule.INVENTORY)
      }
    } catch (error) {
      console.error("Delete item error:", error)

    } finally {
      setFormLoading(false)
    }
  }

  // Download Excel template
  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true)
      const res = await fetch("/api/inventory-items/template", { credentials: "include" })
      if (!res.ok) throw new Error("Failed to download template")
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "inventory_items_template.xlsx"
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Template downloaded")
    } catch {
      toast.error("Failed to download template")
    } finally {
      setTemplateLoading(false)
    }
  }

  // Bulk upload Excel — defer click so OS file dialog opens without hanging
  const handleBulkUploadClick = () => {
    if (!subscription?.isActive) {
      setIsPlanWarningOpen(true)
      return
    }
    const input = bulkUploadInputRef.current
    if (!input) return
    // Defer to next tick so the file picker doesn't show "Working on it..." / freeze
    setTimeout(() => {
      input.click()
    }, 0)
  }

  const handleBulkUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    const name = (file.name || "").toLowerCase()
    if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
      toast.error("Please select an Excel file (.xlsx or .xls)")
      return
    }
    // Check feature limit before uploading — same logic as Add Item button
    if (!(await canCreate(FeatureModule.INVENTORY))) {
      setShowUpgradeModalState(true)
      return
    }

    if (file.size > 500 * 1024) {
      toast.error("File must be under 500 KB (use fewer rows to avoid timeout)")
      return
    }
    try {
      setBulkUploadLoading(true)
      const formData = new FormData()
      formData.append("file", file)
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 120000)
      const res = await fetch("/api/inventory-items/bulk-upload", {
        method: "POST",
        credentials: "include",
        body: formData,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        // Handle plan limit errors specially
        if (res.status === 403 && data?.data?.limit !== undefined) {
          const { limit, current, remaining, attemptedToCreate } = data.data || {}
          setShowUpgradeModalState(true)
          toast.error(
            `Items limit reached. Current usage: ${current} of ${limit} items. ` +
            `You tried to create ${attemptedToCreate} new items, but only ${remaining} slots are available.`
          )
          return
        }

        const msg = data.error || "Bulk upload failed"
        const errors = data.errors as Array<{ row: number; message: string }> | undefined
        if (errors?.length) {
          setBulkErrors(errors)
          setBulkErrorSummary(msg)
          setBulkErrorDialog(true)
        } else {
          toast.error(msg)
        }
        return
      }
      const { created = 0, updated = 0 } = data.data || {}
      toast.success(data.message || `Bulk upload complete: ${created} created, ${updated} updated.`)
      fetchItems(1, itemsPerPage, false)
      await refetch(FeatureModule.INVENTORY)
    } catch (err: any) {
      if (err?.name === "AbortError") {
        toast.error("Upload timed out. Try a smaller file or fewer rows.")
      } else {
        toast.error("Bulk upload failed")
      }
    } finally {
      setBulkUploadLoading(false)
    }
  }

  const handleDownloadBulkErrors = () => {
    const lines: string[] = []
    lines.push("=".repeat(60))
    lines.push("  BULK UPLOAD ERROR REPORT — INVENTORY ITEMS")
    lines.push("=".repeat(60))
    lines.push(`  Generated : ${formatDate(new Date().toISOString())}`)
    lines.push(`  Summary   : ${bulkErrorSummary}`)
    lines.push(`  Total Errors: ${bulkErrors.length}`)
    lines.push("=".repeat(60))
    lines.push("")

    const byRow = new Map<number, string[]>()
    for (const e of bulkErrors) {
      if (!byRow.has(e.row)) byRow.set(e.row, [])
      byRow.get(e.row)!.push(e.message)
    }

    for (const [row, messages] of Array.from(byRow.entries()).sort((a, b) => a[0] - b[0])) {
      lines.push(`ROW ${row}:`)
      messages.forEach((m, i) => lines.push(`  ${i + 1}. ${m}`))
      lines.push("")
    }

    lines.push("-".repeat(60))
    lines.push("  HOW TO FIX:")
    lines.push("  1. Open your Excel file.")
    lines.push("  2. Go to each row listed above and fix the issue.")
    lines.push("  3. Save the file and re-upload.")
    lines.push("-".repeat(60))

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `bulk_upload_errors_${Date.now()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Form validation
  const validateForm = (itemData: any) => {
    const errors: Record<string, string> = {}

    if (!itemData.name?.trim()) {
      errors.name = "Item name is required"
    }

    if (!itemData.category?.trim()) {
      errors.category = "Category is required"
    }

    if (!itemData.unit?.trim()) {
      errors.unit = "Unit is required"
    }

    if (itemData.quantity < 0) {
      errors.quantity = "Quantity cannot be negative"
    }

    if (itemData.minStock < 0) {
      errors.minStock = "Minimum stock cannot be negative"
    }

    if (WHOLE_NUMBER_UNITS.has(itemData.unit?.toLowerCase())) {
      const qty = itemData.quantity != null ? Number(itemData.quantity) : 0
      const minStk = itemData.minStock != null ? Number(itemData.minStock) : 0
      if (!Number.isInteger(qty)) {
        errors.quantity = `${formatUnitName(itemData.unit)} cannot have decimal values. Please enter a whole number.`
      }
      if (!Number.isInteger(minStk)) {
        errors.minStock = `${formatUnitName(itemData.unit)} cannot have decimal values. Please enter a whole number.`
      }
      if (itemData.capacity != null && !Number.isInteger(Number(itemData.capacity))) {
        errors.capacity = `${formatUnitName(itemData.unit)} cannot have decimal values. Please enter a whole number.`
      }
    }

    // Validate SKU format (no spaces allowed)
    if (itemData.sku?.trim()) {
      if (itemData.sku.includes(' ')) {
        errors.sku = "SKU cannot contain spaces"
      }
    } else {
      // Clear SKU error if field is empty
      delete errors.sku
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const clearFormErrors = () => {
    setFormErrors({})
  }

  const clearFieldError = (field: string) => {
    setFormErrors((prev: Record<string, string>) => {
      const newErrors = { ...prev }
      delete newErrors[field]
      return newErrors
    })
  }

  // Handle SKU input to prevent spaces
  const handleSkuChange = (value: string, isEdit = false) => {
    // Remove any spaces from the input
    const cleanValue = value.replace(/\s/g, '')

    if (isEdit) {
      setEditingItem({ ...editingItem, sku: cleanValue })
    } else {
      setNewItem({ ...newItem, sku: cleanValue })
    }
    clearFieldError('sku')
  }

  // Handle SKU paste to prevent spaces
  const handleSkuPaste = (e: React.ClipboardEvent, isEdit = false) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text')
    const cleanValue = pastedText.replace(/\s/g, '')

    if (isEdit) {
      setEditingItem({ ...editingItem, sku: cleanValue })
    } else {
      setNewItem({ ...newItem, sku: cleanValue })
    }
    clearFieldError('sku')
  }

  // Get unique categories
  const categories = Array.from(new Set(items.map((item) => item.category).filter(Boolean)))



  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Inventory Items</h1>
            <PageInfoTooltip pageKey="items" />
          </div>
          <p className="text-muted-foreground">
            Manage your inventory items with detailed tracking and supplier information.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleDownloadTemplate} disabled={templateLoading}>
            {templateLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {templateLoading ? "Downloading…" : "Download template"}
          </Button>
          <input
            ref={bulkUploadInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleBulkUploadFile}
          />
          <Button variant="outline" onClick={handleBulkUploadClick} disabled={bulkUploadLoading}>
            {bulkUploadLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {bulkUploadLoading ? "Uploading…" : "Bulk upload"}
          </Button>
          <Button onClick={handleAddItemClick}>
            <Plus className="h-4 w-4" />
            Add Item
          </Button>
        </div>
      </div>

      <Card>

        <CardContent>
          <div className="flex flex-col gap-4 mb-6 mt-6">
            <div className="flex flex-wrap gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, description, SKU, brand, or model..."
                    value={searchTerm}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>
              <select value={categoryFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCategoryFilter(e.target.value)} className="w-48 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Categories</option>
                {/* {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))} */}
                <option value="AC Systems">AC Systems</option>
                <option value="Ductwork">Ductwork</option>
                <option value="Fittings">Fittings</option>
                <option value="Insulation">Insulation</option>
                <option value="Controls">Controls</option>
                <option value="Refrigerants">Refrigerants</option>
                <option value="Equipment">Equipment</option>
                <option value="Tools">Tools</option>
                <option value="Hardware">Hardware</option>
                <option value="Returnable">Returnable</option>
              </select>
              <select value={statusFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setStatusFilter(e.target.value)} className="w-32 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="discontinued">Discontinued</option>
              </select>
              {(searchTerm || categoryFilter !== "all" || statusFilter !== "all") && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchTerm("")
                    setCategoryFilter("all")
                    setStatusFilter("all")
                  }}
                >
                  <X className="mr-2 h-4 w-4" />
                  Clear Filters
                </Button>
              )}
            </div>

            {/* Active Filters Display */}
            {/* {(searchTerm || categoryFilter !== "all" || statusFilter !== "all" || supplierFilter !== "all") && (
              <div className="flex flex-wrap gap-2">
                {searchTerm && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Search: {searchTerm}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setSearchTerm("")} />
                  </Badge>
                )}
                {categoryFilter !== "all" && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Category: {categoryFilter}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setCategoryFilter("all")} />
                  </Badge>
                )}
                {statusFilter !== "all" && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Status: {statusFilter}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setStatusFilter("all")} />
                  </Badge>
                )}
                {supplierFilter !== "all" && (
                  <Badge variant="secondary" className="flex items-center gap-1">
                    Supplier: {suppliers.find((s) => s.id === supplierFilter)?.name}
                    <X className="h-3 w-3 cursor-pointer" onClick={() => setSupplierFilter("all")} />
                  </Badge>
                )}
              </div>
            )} */}
          </div>

          <ScrollableTable className="rounded-md border relative">
            {(tableLoading || loading) && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                <div className="flex flex-col items-center gap-2">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  <p className="text-sm text-muted-foreground">Loading...</p>
                </div>
              </div>
            )}
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort("name")}
                  >
                    <div className="flex items-center gap-2">
                      Item Details
                      {sortField === "name" ? (
                        sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                      ) : (
                        <ArrowUpDown className="h-4 w-4 opacity-50" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleSort("category")}
                  >
                    <div className="flex items-center gap-2">
                      Category
                      {sortField === "category" ? (
                        sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                      ) : (
                        <ArrowUpDown className="h-4 w-4 opacity-50" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead>Brand & Model</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[70px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableLoading || loading) ? (
                  // Show skeleton rows while loading
                  Array.from({ length: 5 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-32"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-28"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-16"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-16"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-8"></div></TableCell>
                    </TableRow>
                  ))
                ) : (
                  filteredAndSortedItems.map((item: InventoryItem) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{item.name}</div>
                          <div className="text-sm text-muted-foreground line-clamp-2">{item.description}</div>
                          {item.sku && <div className="text-xs text-muted-foreground">SKU: {item.sku}</div>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>{item.category}</div>
                      </TableCell>
                      <TableCell>
                        <div>
                          {item.brand && <div className="font-medium">{item.brand}</div>}
                          {item.model && <div className="text-sm text-muted-foreground">{item.model}</div>}
                          {!item.brand && !item.model && <span className="text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.capacity ? (
                          <div className="text-sm font-medium">{item.capacity} {item.unit || "TR"}</div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            item.status === "active"
                              ? "bg-green-100 text-green-800"
                              : item.status === "inactive"
                                ? "bg-gray-100 text-gray-800"
                                : item.status === "discontinued"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-gray-100 text-gray-800"
                          }
                        >
                          {item?.status == "active" ? "Active" : item?.status == "inactive" ? "Inactive" : item?.status == "discontinued" ? "Discontinued" : item?.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewItem(item)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleEditItem(item)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit Item
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDeleteItem(item)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollableTable>

          {filteredAndSortedItems.length === 0 && !tableLoading && !loading && (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No items found</h3>
              <p>Try adjusting your search criteria or add a new item to the inventory.</p>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of{" "}
                {pagination.totalCount} items
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={!pagination.hasPrev}
                >
                  Previous
                </Button>
                <span className="text-sm">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={!pagination.hasNext}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Item Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open: boolean) => {
        setIsAddDialogOpen(open)
        if (!open) {
          setNewItem({
            name: "",
            description: "",
            sku: "",
            category: "AC Systems",
            unit: "pieces",
            brand: "",
            model: "",
            specifications: "",
            quantity: 0,
            minStock: 0,
            capacity: undefined,
            location: "",
            status: "active" as const,
            supplierId: "",
            maintenanceTemplateId: "",
          })
          clearFormErrors()
        }
      }}>
        <DialogContent className="max-w-4xl flex flex-col max-h-[90vh] p-0 gap-0">
          <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
            <DialogTitle>Add New Inventory Item</DialogTitle>
            <DialogDescription>Add a new item to your inventory with detailed information.</DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 px-6 py-5">
          {formErrors.general && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-4">
              <p className="text-sm text-red-600">{formErrors.general}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="item-name">Item Name <span className="text-red-500">*</span></Label>
              <Input
                id="item-name"
                value={newItem.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem({ ...newItem, name: e.target.value })}
                placeholder="e.g., VRV IV-S Series AC Unit"
                className={formErrors.name ? "border-red-500" : ""}
              />
              {formErrors.name && <p className="text-sm text-red-500">{formErrors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-sku">SKU</Label>
              <Input
                id="item-sku"
                value={newItem.sku}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleSkuChange(e.target.value, false)}
                onPaste={(e: React.ClipboardEvent<HTMLInputElement>) => handleSkuPaste(e, false)}
                placeholder="e.g., AC-VRV-001"
                className={formErrors.sku ? "border-red-500" : ""}
              />
              {formErrors.sku && <p className="text-sm text-red-500">{formErrors.sku}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-category">Category <span className="text-red-500">*</span></Label>
              <select
                value={newItem.category}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const newCategory = e.target.value
                  const availableUnits = categoryUnitMap[newCategory] || ["pieces"]
                  setNewItem({
                    ...newItem,
                    category: newCategory,
                    unit: availableUnits.includes(newItem.unit) ? newItem.unit : availableUnits[0],
                    ...(!["AC Systems", "Controls", "Equipment", "Ductwork"].includes(newCategory) ? { maintenanceTemplateId: "" } : {}),
                  })
                }}
                id="item-category"
                className={`flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${formErrors.category ? "border-red-500" : "border-gray-300"} bg-white`}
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
                <option value="Returnable">Returnable</option>
              </select>
              {formErrors.category && <p className="text-sm text-red-500">{formErrors.category}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-unit">Unit <span className="text-red-500">*</span></Label>
              <select
                value={newItem.unit}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewItem({ ...newItem, unit: e.target.value, capacity: undefined })}
                id="item-unit"
                className={`flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${formErrors.unit ? "border-red-500" : "border-gray-300"} bg-white`}
              >
                <option value="" disabled>Select unit</option>
                {(categoryUnitMap[newItem.category] || ["pieces"]).map((unit) => (
                  <option key={unit} value={unit}>
                    {formatUnitName(unit)}
                  </option>
                ))}
              </select>
              {formErrors.unit && <p className="text-sm text-red-500">{formErrors.unit}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-brand">Brand</Label>
              <Input
                id="item-brand"
                value={newItem.brand}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem({ ...newItem, brand: e.target.value })}
                placeholder="e.g., Daikin"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-model">Model</Label>
              <Input
                id="item-model"
                value={newItem.model}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem({ ...newItem, model: e.target.value })}
                placeholder="e.g., RXYMQ72PVJU"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="item-min-stock">Minimum Stock</Label>
              <NumericInput
                id="item-min-stock"
                value={newItem.minStock}
                onChange={(value: number) => setNewItem({ ...newItem, minStock: value })}
                min={0}
                allowEmpty={false}
                precision={WHOLE_NUMBER_UNITS.has(newItem.unit?.toLowerCase()) ? 0 : 2}
                className={formErrors.minStock ? "border-red-500" : ""}
              />
              {formErrors.minStock && <p className="text-sm text-red-500">{formErrors.minStock}</p>}
            </div>

            {newItem.unit === "TR" ? (
              <div className="space-y-2">
                <Label htmlFor="item-capacity">Capacity (TR)</Label>
                <select
                  value={newItem.capacity?.toString() || ""}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewItem({ ...newItem, capacity: e.target.value ? parseFloat(e.target.value) : undefined })}
                  id="item-capacity"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Not applicable</option>
                  <option value="0.8">0.8 TR</option>
                  <option value="1">1.0 TR</option>
                  <option value="1.5">1.5 TR</option>
                  <option value="1.6">1.6 TR</option>
                  <option value="1.9">1.9 TR</option>
                  <option value="2">2.0 TR</option>
                  <option value="2.1">2.1 TR</option>
                  <option value="2.2">2.2 TR</option>
                  <option value="2.5">2.5 TR</option>
                  <option value="3">3.0 TR</option>
                  <option value="3.5">3.5 TR</option>
                  <option value="4">4.0 TR</option>
                  <option value="5">5.0 TR</option>
                  <option value="5.5">5.5 TR</option>
                  <option value="6">6 TR</option>
                  <option value="8">8 TR</option>
                  <option value="8.5">8.5 TR</option>
                  <option value="10">10 TR</option>
                  <option value="11">11.0 TR</option>
                  <option value="12">12 TR</option>
                  <option value="16">16 TR</option>
                  <option value="16.5">16.5 TR</option>
                  <option value="20">20 TR</option>
                  <option value="22">22.0 TR</option>
                </select>
              </div>
            ) : newItem.unit ? (
              <div className="space-y-2">
                <Label htmlFor="item-capacity">{getSizeLabel(newItem.unit)}</Label>
                <Input
                  id="item-capacity"
                  type="number"
                  min="0"
                  step={WHOLE_NUMBER_UNITS.has(newItem.unit.toLowerCase()) ? "1" : "any"}
                  value={newItem.capacity?.toString() || ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const val = e.target.value
                    const parsed = WHOLE_NUMBER_UNITS.has(newItem.unit.toLowerCase())
                      ? (val ? parseInt(val) : undefined)
                      : (val ? parseFloat(val) : undefined)
                    setNewItem({ ...newItem, capacity: parsed })
                  }}
                  placeholder={`Enter ${getSizeLabel(newItem.unit).toLowerCase()}`}
                  className={formErrors.capacity ? "border-red-500" : ""}
                />
                {formErrors.capacity && <p className="text-sm text-red-500">{formErrors.capacity}</p>}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="item-location">Location</Label>
              <Input
                id="item-location"
                value={newItem.location}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem({ ...newItem, location: e.target.value })}
                placeholder="e.g., Warehouse A, Shelf 1"
              />
            </div>

            {["AC Systems", "Controls", "Equipment", "Ductwork"].includes(newItem.category) && (
            <div className="space-y-2">
              <Label htmlFor="item-maintenance-template">Maintenance Template</Label>
              <Popover open={isCreateTemplatePopoverOpen} onOpenChange={setIsCreateTemplatePopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between h-10 text-sm font-normal"
                  >
                    {newItem.maintenanceTemplateId
                      ? maintenanceTemplates.find((template: MaintenanceTemplate) => template.id === newItem.maintenanceTemplateId)?.name || "Select template..."
                      : "No maintenance template"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 " align="start">
                  <Command
                    shouldFilter={true}
                    filter={(value: string, search: string) => {
                      // Always show "Add New Template" option
                      if (value.includes("add new template")) {
                        return 1
                      }
                      // Default filtering for other items
                      if (!search) return 1
                      const searchLower = search.toLowerCase()
                      return value.toLowerCase().includes(searchLower) ? 1 : 0
                    }}
                    className="max-h-[400px] flex flex-col overflow-visible"
                  >
                    <CommandInput placeholder="Search templates..." />
                    <CommandList className="max-h-[300px] overflow-y-auto overflow-x-hidden flex-1 min-h-0" style={{ overscrollBehavior: "contain" }}>
                      <CommandEmpty>
                        <div className="py-6 text-center text-sm">
                          <p className="mb-4 text-muted-foreground">No templates found.</p>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setIsCreateTemplatePopoverOpen(false)
                              setIsNewTemplateDialogOpen(true)
                            }}
                            className="text-blue-600 font-semibold hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Plus className="mr-2 h-4 w-4" />
                            Add New Template
                          </Button>
                        </div>
                      </CommandEmpty>
                      <CommandGroup className="overflow-visible">
                        <CommandItem
                          value="no maintenance template"
                          onSelect={() => {
                            setNewItem({ ...newItem, maintenanceTemplateId: "" })
                            setIsCreateTemplatePopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              newItem.maintenanceTemplateId === "" ? "opacity-100" : "opacity-0"
                            )}
                          />
                          No maintenance template
                        </CommandItem>
                        {getFilteredTemplates(newItem.category).map((template: MaintenanceTemplate) => (
                          <CommandItem
                            key={template.id}
                            value={`${template.name} ${template.frequency}`}
                            onSelect={() => {
                              setNewItem({ ...newItem, maintenanceTemplateId: template.id })
                              setIsCreateTemplatePopoverOpen(false)
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                newItem.maintenanceTemplateId === template.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {template.name} ({template.frequency})
                          </CommandItem>
                        ))}
                        <CommandItem
                          value="add new template"
                          onSelect={() => {
                            setIsCreateTemplatePopoverOpen(false)
                            setIsNewTemplateDialogOpen(true)
                          }}
                          className="text-blue-600 font-semibold"
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add New Template
                        </CommandItem>
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">
                When this item is added to a project, maintenance records will be automatically created based on the template.
              </p>
            </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="item-status">Status</Label>
              <select
                value={newItem.status}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewItem({ ...newItem, status: e.target.value as any })}
                id="item-status"
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>

            <div className="space-y-2 col-span-1 md:col-span-2">
              <Label htmlFor="item-description">Description</Label>
              <Textarea
                id="item-description"
                value={newItem.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewItem({ ...newItem, description: e.target.value })}
                placeholder="Detailed description of the item..."
                rows={3}
              />
            </div>

            <div className="space-y-2 col-span-1 md:col-span-2">
              <Label htmlFor="item-specifications">Specifications</Label>
              <Textarea
                id="item-specifications"
                value={newItem.specifications}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewItem({ ...newItem, specifications: e.target.value })}
                placeholder="Technical specifications, dimensions, ratings, etc..."
                rows={3}
              />
            </div>
          </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => {
              setIsAddDialogOpen(false)
              setNewItem({
                name: "",
                description: "",
                sku: "",
                category: "AC Systems",
                unit: "pieces",
                brand: "",
                model: "",
                specifications: "",
                quantity: 0,
                minStock: 0,
                capacity: undefined,
                location: "",
                status: "active" as const,
                supplierId: "",
                maintenanceTemplateId: "",
              })
              clearFormErrors()
            }
            } disabled={formLoading}>
              Cancel
            </Button>
            <Button onClick={handleAddItem} disabled={formLoading}>
              {formLoading ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open: boolean) => {
        setIsEditDialogOpen(open)
        if (!open) {
          setSelectedItem(null)
          setEditingItem({})
          clearFormErrors()
        }
      }}>
        <DialogContent className="max-w-4xl flex flex-col max-h-[90vh] p-0 gap-0">
          <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
            <DialogTitle>Edit Inventory Item</DialogTitle>
            <DialogDescription>Update the details of the selected item.</DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 px-6 py-5">
          {formErrors.general && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-4">
              <p className="text-sm text-red-600">{formErrors.general}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-item-name">Item Name <span className="text-red-500">*</span></Label>
              <Input
                id="edit-item-name"
                value={editingItem.name || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingItem({ ...editingItem, name: e.target.value })}
                className={formErrors.name ? "border-red-500" : ""}
              />
              {formErrors.name && <p className="text-sm text-red-500">{formErrors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-sku">SKU</Label>
              <Input
                id="edit-item-sku"
                value={editingItem.sku || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleSkuChange(e.target.value, true)}
                onPaste={(e: React.ClipboardEvent<HTMLInputElement>) => handleSkuPaste(e, true)}
                disabled={selectedItem?.isPurchased}
                readOnly={selectedItem?.isPurchased}
                className={formErrors.sku ? "border-red-500" : ""}
              />
              {formErrors.sku && <p className="text-sm text-red-500">{formErrors.sku}</p>}
              {selectedItem?.isPurchased && (
                <p className="text-xs text-muted-foreground">This field cannot be modified for purchased items</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-category">Category <span className="text-red-500">*</span></Label>
              <select
                value={editingItem.category || "AC Systems"}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const newCategory = e.target.value
                  const availableUnits = categoryUnitMap[newCategory] || ["pieces"]

                  const isServiceable = ["AC Systems", "Controls", "Equipment", "Ductwork"].includes(newCategory)
                  const currentTemplateId = (editingItem as any).maintenanceTemplateId
                  const currentTemplate = maintenanceTemplates.find((t: MaintenanceTemplate) => t.id === currentTemplateId)
                  const filteredTemplates = getFilteredTemplates(newCategory)
                  const templateStillValid = isServiceable && currentTemplate && filteredTemplates.some((t: MaintenanceTemplate) => t.id === currentTemplate.id)

                  setEditingItem({
                    ...editingItem,
                    category: newCategory,
                    unit: availableUnits.includes(editingItem.unit || "") ? editingItem.unit : availableUnits[0],
                    maintenanceTemplateId: templateStillValid ? currentTemplateId : ""
                  } as any)
                }}
                disabled={selectedItem?.isPurchased}
                id="edit-item-category"
                className={`flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${formErrors.category ? "border-red-500" : "border-gray-300"} bg-white`}
              >
                <option value="AC Systems">AC Systems</option>
                <option value="Ductwork">Ductwork</option>
                <option value="Fittings">Fittings</option>
                <option value="Insulation">Insulation</option>
                <option value="Controls">Controls</option>
                <option value="Refrigerants">Refrigerants</option>
                <option value="Equipment">Equipment</option>
                <option value="Tools">Tools</option>
                <option value="Hardware">Hardware</option>
                <option value="Returnable">Returnable</option>
              </select>
              {formErrors.category && <p className="text-sm text-red-500">{formErrors.category}</p>}
              {selectedItem?.isPurchased && (
                <p className="text-xs text-muted-foreground">This field cannot be modified for purchased items</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-unit">Unit <span className="text-red-500">*</span></Label>
              <select
                value={editingItem.unit || "pieces"}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingItem({ ...editingItem, unit: e.target.value, capacity: undefined })}
                id="edit-item-unit"
                className={`flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${formErrors.unit ? "border-red-500" : "border-gray-300"} bg-white`}
              >
                <option value="" disabled>Select unit</option>
                {(categoryUnitMap[editingItem.category || "AC Systems"] || ["pieces"]).map((unit) => (
                  <option key={unit} value={unit}>
                    {formatUnitName(unit)}
                  </option>
                ))}
              </select>
              {formErrors.unit && <p className="text-sm text-red-500">{formErrors.unit}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-brand">Brand</Label>
              <Input
                id="edit-item-brand"
                value={editingItem.brand || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingItem({ ...editingItem, brand: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-model">Model</Label>
              <Input
                id="edit-item-model"
                value={editingItem.model || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingItem({ ...editingItem, model: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-item-min-stock">Minimum Stock</Label>
              <NumericInput
                id="edit-item-min-stock"
                value={editingItem.minStock || 0}
                onChange={(value: number) => setEditingItem({ ...editingItem, minStock: value })}
                min={0}
                allowEmpty={false}
                precision={WHOLE_NUMBER_UNITS.has((editingItem.unit || "pieces").toLowerCase()) ? 0 : 2}
                className={formErrors.minStock ? "border-red-500" : ""}
              />
              {formErrors.minStock && <p className="text-sm text-red-500">{formErrors.minStock}</p>}
            </div>

            {editingItem.unit === "TR" ? (
              <div className="space-y-2">
                <Label htmlFor="edit-item-capacity">Capacity (TR)</Label>
                <select
                  value={editingItem.capacity?.toString() || ""}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingItem({ ...editingItem, capacity: e.target.value ? parseFloat(e.target.value) : undefined })}
                  id="edit-item-capacity"
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Not applicable</option>
                  <option value="0.8">0.8 TR</option>
                  <option value="1">1.0 TR</option>
                  <option value="1.5">1.5 TR</option>
                  <option value="1.6">1.6 TR</option>
                  <option value="1.9">1.9 TR</option>
                  <option value="2">2.0 TR</option>
                  <option value="2.1">2.1 TR</option>
                  <option value="2.2">2.2 TR</option>
                  <option value="2.5">2.5 TR</option>
                  <option value="3">3.0 TR</option>
                  <option value="3.5">3.5 TR</option>
                  <option value="4">4.0 TR</option>
                  <option value="5">5.0 TR</option>
                  <option value="5.5">5.5 TR</option>
                  <option value="6">6 TR</option>
                  <option value="8">8 TR</option>
                  <option value="8.5">8.5 TR</option>
                  <option value="10">10 TR</option>
                  <option value="11">11.0 TR</option>
                  <option value="12">12 TR</option>
                  <option value="16">16 TR</option>
                  <option value="16.5">16.5 TR</option>
                  <option value="20">20 TR</option>
                  <option value="22">22.0 TR</option>
                </select>
              </div>
            ) : editingItem.unit ? (
              <div className="space-y-2">
                <Label htmlFor="edit-item-capacity">{getSizeLabel(editingItem.unit)}</Label>
                <Input
                  id="edit-item-capacity"
                  type="number"
                  min="0"
                  step={WHOLE_NUMBER_UNITS.has(editingItem.unit.toLowerCase()) ? "1" : "any"}
                  value={editingItem.capacity?.toString() || ""}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const val = e.target.value
                    const parsed = WHOLE_NUMBER_UNITS.has(editingItem.unit!.toLowerCase())
                      ? (val ? parseInt(val) : undefined)
                      : (val ? parseFloat(val) : undefined)
                    setEditingItem({ ...editingItem, capacity: parsed })
                  }}
                  placeholder={`Enter ${getSizeLabel(editingItem.unit).toLowerCase()}`}
                  className={formErrors.capacity ? "border-red-500" : ""}
                />
                {formErrors.capacity && <p className="text-sm text-red-500">{formErrors.capacity}</p>}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="edit-item-location">Location</Label>
              <Input
                id="edit-item-location"
                value={editingItem.location || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingItem({ ...editingItem, location: e.target.value })}
              />
            </div>

            {["AC Systems", "Controls", "Equipment", "Ductwork"].includes(editingItem.category || "") && (
            <div className="space-y-2">
              <Label htmlFor="edit-item-maintenance-template">Maintenance Template</Label>
              <Popover open={isEditTemplatePopoverOpen} onOpenChange={setIsEditTemplatePopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between h-10 text-sm font-normal"
                  >
                    {(editingItem as any).maintenanceTemplateId
                      ? maintenanceTemplates.find((template: MaintenanceTemplate) => template.id === (editingItem as any).maintenanceTemplateId)?.name || "Select template..."
                      : "No maintenance template"}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command
                    shouldFilter={true}
                    filter={(value: string, search: string) => {
                      // Always show "Add New Template" option
                      if (value.includes("add new template")) {
                        return 1
                      }
                      // Default filtering for other items
                      if (!search) return 1
                      const searchLower = search.toLowerCase()
                      return value.toLowerCase().includes(searchLower) ? 1 : 0
                    }}
                    className="max-h-[400px] flex flex-col overflow-visible"
                  >
                    <CommandInput placeholder="Search templates..." />
                    <CommandList className="max-h-[300px] overflow-y-auto overflow-x-hidden flex-1 min-h-0" style={{ overscrollBehavior: "contain" }}>
                      <CommandEmpty>
                        <div className="py-6 text-center text-sm">
                          <p className="mb-4 text-muted-foreground">No templates found.</p>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setIsEditTemplatePopoverOpen(false)
                              // Pre-fill category from current item
                              setNewTemplate({
                                ...newTemplate,
                                category: editingItem.category || "",
                              })
                              setIsNewTemplateDialogOpen(true)
                            }}
                            className="text-blue-600 font-semibold hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Plus className="mr-2 h-4 w-4" />
                            Add New Template
                          </Button>
                        </div>
                      </CommandEmpty>
                      <CommandGroup className="overflow-visible">
                        <CommandItem
                          value="no maintenance template"
                          onSelect={() => {
                            setEditingItem({ ...editingItem, maintenanceTemplateId: "" } as any)
                            setIsEditTemplatePopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              !(editingItem as any).maintenanceTemplateId ? "opacity-100" : "opacity-0"
                            )}
                          />
                          No maintenance template
                        </CommandItem>
                        {getFilteredTemplates(editingItem.category || "").map((template: MaintenanceTemplate) => (
                          <CommandItem
                            key={template.id}
                            value={`${template.name} ${template.frequency}`}
                            onSelect={() => {
                              setEditingItem({ ...editingItem, maintenanceTemplateId: template.id } as any)
                              setIsEditTemplatePopoverOpen(false)
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                (editingItem as any).maintenanceTemplateId === template.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {template.name} ({template.frequency})
                          </CommandItem>
                        ))}
                        <CommandItem
                          value="add new template"
                          onSelect={() => {
                            setIsEditTemplatePopoverOpen(false)
                            // Pre-fill category from current item
                            setNewTemplate({
                              ...newTemplate,
                              category: editingItem.category || "",
                            })
                            setIsNewTemplateDialogOpen(true)
                          }}
                          className="text-blue-600 font-semibold"
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Add New Template
                        </CommandItem>
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">
                When this item is added to a project, maintenance records will be automatically created based on the template.
              </p>
            </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="edit-item-status">Status</Label>
              <select
                value={editingItem.status || "active"}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingItem({ ...editingItem, status: e.target.value as any })}
                id="edit-item-status"
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>

            <div className="space-y-2 col-span-1 md:col-span-2">
              <Label htmlFor="edit-item-description">Description</Label>
              <Textarea
                id="edit-item-description"
                value={editingItem.description || ""}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingItem({ ...editingItem, description: e.target.value })}
                rows={3}
              />
            </div>

            <div className="space-y-2 col-span-1 md:col-span-2">
              <Label htmlFor="edit-item-specifications">Specifications</Label>
              <Textarea
                id="edit-item-specifications"
                value={editingItem.specifications || ""}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingItem({ ...editingItem, specifications: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} disabled={formLoading}>
              Cancel
            </Button>
            <Button onClick={handleSaveEditedItem} disabled={formLoading}>
              {formLoading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Item Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={(open: any) => {
        setIsViewDialogOpen(open)
        if (!open) {
          setSelectedItem(null)
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Item Details</DialogTitle>
            {/* <DialogDescription>Complete information about {selectedItem?.name}</DialogDescription> */}
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {/* <div className="space-y-4"> */}
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Item Name</Label>
                  <div className="text-sm">{selectedItem.name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">SKU</Label>
                  <div className="text-sm">{selectedItem.sku || "-"}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground me-3">Category</Label>
                  <div className="text-sm">
                    {selectedItem.category}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground me-3">Unit</Label>
                  <div className="text-sm">
                    {selectedItem.unit ? selectedItem.unit.charAt(0).toUpperCase() + selectedItem.unit.slice(1) : "-"}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Brand</Label>
                  <div className="text-sm">{selectedItem.brand || "-"}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Model</Label>
                  <div className="text-sm">{selectedItem.model || "-"}</div>
                </div>
                {/* </div>
                <div className="space-y-4"> */}
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Minimum Stock</Label>
                  <div className="text-sm"> {selectedItem.minStock} {selectedItem.unit} </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Capacity</Label>
                  <div className="text-sm">{selectedItem.capacity ? `${selectedItem.capacity} TR` : "-"}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Location</Label>
                  <div className="text-sm">{selectedItem.location || "-"}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground me-3">Status</Label>
                  <div className="text-sm">
                    {selectedItem?.status ? selectedItem.status.charAt(0).toUpperCase() + selectedItem.status.slice(1) : "-"}
                  </div>
                </div>
                {/* </div> */}
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Created</Label>
                  <div className="text-sm">{formatDate(selectedItem.createdAt)}</div>
                </div>
                {selectedItem.description && (
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Description</Label>
                    <div className="text-sm">{selectedItem.description}</div>
                  </div>
                )}

                {selectedItem.specifications && (
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Specifications</Label>
                    <div className="text-sm">{selectedItem.specifications}</div>
                  </div>
                )}


              </div>


            </div>
          )}
          {/* <DialogFooter>
            <Button onClick={() => setIsViewDialogOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={(open: boolean) => {
        setIsDeleteDialogOpen(open)
        if (!open) {
          setSelectedItem(null)
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <span className="font-semibold">{selectedItem?.name}</span>? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <div className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-4 w-4" />
                <span className="font-medium">This will permanently remove the item from your inventory</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={formLoading}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete} disabled={formLoading}>
              {formLoading ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Purchased Item Edit Restriction Dialog */}
      <Dialog open={isPurchasedEditDialogOpen} onOpenChange={(open: boolean) => {
        setIsPurchasedEditDialogOpen(open)
        if (!open) {
          setSelectedItem(null)
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Cannot Edit Item
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-900 mb-1">
                    Item: <span className="font-semibold">{selectedItem?.name}</span>
                  </p>
                  <p className="text-sm text-amber-800">
                    Items that are part of purchase orders cannot be modified to maintain data integrity and prevent discrepancies in purchase records.
                  </p>
                </div>
              </div>
            </div>
          </div>
          {/* <DialogFooter>
            <Button onClick={() => setIsPurchasedEditDialogOpen(false)}>
              Ok
            </Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Purchased Item Delete Restriction Dialog */}
      <Dialog open={isPurchasedDeleteDialogOpen} onOpenChange={(open: boolean) => {
        setIsPurchasedDeleteDialogOpen(open)
        if (!open) {
          setSelectedItem(null)
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Cannot Delete Item
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-900 mb-1">
                    Item: <span className="font-semibold">{selectedItem?.name}</span>
                  </p>
                  <p className="text-sm text-amber-800">
                    Items that are part of purchase orders cannot be deleted to maintain data integrity and prevent discrepancies in purchase records.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsPurchasedDeleteDialogOpen(false)}>
              Understood
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Items"
        currentCount={getCurrentCount(FeatureModule.INVENTORY)}
        limit={getLimit(FeatureModule.INVENTORY)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Items')
        }}
      />

      {/* New Maintenance Template Dialog */}
      <Dialog open={isNewTemplateDialogOpen} onOpenChange={setIsNewTemplateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Maintenance Template</DialogTitle>
            <DialogDescription>
              Create a new maintenance template that can be assigned to inventory items.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="template-name">Template Name <span className="text-red-500">*</span></Label>
              <Input
                id="template-name"
                value={newTemplate.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setNewTemplate({ ...newTemplate, name: e.target.value })
                  if (templateFormErrors.name) {
                    setTemplateFormErrors({ ...templateFormErrors, name: "" })
                  }
                }}
                placeholder="e.g., Monthly AC Inspection"
                className={templateFormErrors.name ? "border-red-500" : ""}
              />
              {templateFormErrors.name && <p className="text-sm text-red-500">{templateFormErrors.name}</p>}
            </div>


            <div className="space-y-2">
              <Label htmlFor="template-category">Category</Label>
              <select
                id="template-category"
                value={newTemplate.category}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  setNewTemplate({ ...newTemplate, category: e.target.value })
                  if (templateFormErrors.category) {
                    setTemplateFormErrors({ ...templateFormErrors, category: "" })
                  }
                }}
                className="flex h-10 w-full rounded-md border px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 border-gray-300 bg-white"
              >
                <option value="">Select category (optional)</option>
                {availableCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {templateFormErrors.category && <p className="text-sm text-red-500">{templateFormErrors.category}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="template-description">Description</Label>
              <Textarea
                id="template-description"
                value={newTemplate.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewTemplate({ ...newTemplate, description: e.target.value })}
                placeholder="Describe what this maintenance template covers..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="template-frequency">Frequency <span className="text-red-500">*</span></Label>
                <select
                  id="template-frequency"
                  value={newTemplate.frequency}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                    setNewTemplate({
                      ...newTemplate,
                      frequency: e.target.value as any,
                      frequencyDays: e.target.value === "custom" ? newTemplate.frequencyDays : undefined
                    })
                    if (templateFormErrors.frequencyDays) {
                      setTemplateFormErrors({ ...templateFormErrors, frequencyDays: "" })
                    }
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              {newTemplate.frequency === "custom" && (
                <div className="space-y-2">
                  <Label htmlFor="template-frequency-days">Frequency Days <span className="text-red-500">*</span></Label>
                  <NumericInput
                    id="template-frequency-days"
                    value={newTemplate.frequencyDays || 0}
                    onChange={(value: number) => {
                      setNewTemplate({ ...newTemplate, frequencyDays: value })
                      if (templateFormErrors.frequencyDays) {
                        setTemplateFormErrors({ ...templateFormErrors, frequencyDays: "" })
                      }
                    }}
                    min={1}
                    allowEmpty={false}
                    className={templateFormErrors.frequencyDays ? "border-red-500" : ""}
                  />
                  {templateFormErrors.frequencyDays && (
                    <p className="text-sm text-red-500">{templateFormErrors.frequencyDays}</p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="template-priority">Priority</Label>
                <select
                  id="template-priority"
                  value={newTemplate.priority}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewTemplate({ ...newTemplate, priority: e.target.value as any })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="template-type">Type</Label>
                <select
                  id="template-type"
                  value={newTemplate.type}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewTemplate({ ...newTemplate, type: e.target.value as any })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="preventive">Preventive</option>
                  <option value="corrective">Corrective</option>
                  <option value="inspection">Inspection</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="template-service-type">Service Type</Label>
                <select
                  id="template-service-type"
                  value={newTemplate.serviceType}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewTemplate({ ...newTemplate, serviceType: e.target.value as any, servicePrice: e.target.value === "free" ? undefined : newTemplate.servicePrice })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="free">Free</option>
                  <option value="paid">Paid</option>
                  <option value="amc">AMC (Annual Maintenance Contract)</option>
                </select>
              </div>

              {newTemplate.serviceType !== "free" && (
                <div className="space-y-2">
                  <Label htmlFor="template-service-price">Service Price (₹)</Label>
                  <NumericInput
                    id="template-service-price"
                    value={newTemplate.servicePrice || 0}
                    onChange={(value: number) => setNewTemplate({ ...newTemplate, servicePrice: value || undefined })}
                    min={0}
                    allowEmpty={true}
                    placeholder="e.g., 1500"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="template-tasks">Tasks (one per line or JSON array)</Label>
              <Textarea
                id="template-tasks"
                value={newTemplate.tasks}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewTemplate({ ...newTemplate, tasks: e.target.value })}
                placeholder="Enter tasks, one per line:&#10;1. Check filters&#10;2. Inspect coils&#10;3. Test operation"
                rows={5}
              />
              <p className="text-xs text-muted-foreground">
                Enter tasks one per line, or provide a JSON array. Tasks will be automatically formatted.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="template-duration">Estimated Duration (minutes)</Label>
              <NumericInput
                id="template-duration"
                value={newTemplate.estimatedDuration || 0}
                onChange={(value: number) => setNewTemplate({ ...newTemplate, estimatedDuration: value || undefined })}
                min={0}
                allowEmpty={true}
                placeholder="e.g., 120"
              />
            </div>


          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsNewTemplateDialogOpen(false)
                setNewTemplate({
                  name: "",
                  description: "",
                  frequency: "monthly",
                  frequencyDays: undefined,
                  tasks: "",
                  estimatedDuration: undefined,
                  priority: "medium",
                  type: "preventive",
                  serviceType: "free",
                  servicePrice: undefined,
                  category: "",
                })
                setTemplateFormErrors({})
              }}
              disabled={templateFormLoading}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateTemplate} disabled={templateFormLoading}>
              {templateFormLoading ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Bulk Upload Error Dialog */}
      <Dialog open={bulkErrorDialog} onOpenChange={setBulkErrorDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Bulk Upload Failed — {bulkErrors.length} Error{bulkErrors.length !== 1 ? "s" : ""} Found
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-600 dark:text-muted-foreground">
              {bulkErrorSummary}. Fix the issues listed below in your Excel file and re-upload.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto border rounded-lg divide-y dark:border-border dark:divide-border">
            {Array.from(
              bulkErrors.reduce((map, e) => {
                if (!map.has(e.row)) map.set(e.row, [])
                map.get(e.row)!.push(e.message)
                return map
              }, new Map<number, string[]>())
            )
              .sort(([a], [b]) => a - b)
              .map(([row, messages]) => (
                <div key={row} className="px-4 py-3">
                  <p className="text-xs font-bold text-red-600 dark:text-red-400 mb-1">Row {row}</p>
                  <ul className="space-y-0.5">
                    {messages.map((msg, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-foreground">
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                        {msg}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Please download the error report, read each issue carefully, fix your Excel file, then re-upload.
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setBulkErrorDialog(false)} className="w-full sm:w-auto">
              Close
            </Button>
            <Button onClick={handleDownloadBulkErrors} className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 text-white">
              <Download className="h-4 w-4" />
              Download Error Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.INVENTORY}
        action="add a new inventory item"
      />
    </div>
  )
}

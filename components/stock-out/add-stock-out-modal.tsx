"use client"

import React, { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Loader2, Check, ChevronsUpDown, AlertCircle, Hash, Edit, Info, Search, ChevronDown } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip"
import api from "@/lib/axios"
import { ReceiptUpload } from "./receipt-upload"

interface Project {
  id: string
  name: string
  label: string
  clientName: string
  status: string
}

interface Supplier {
  id: string
  name: string
}

interface InventoryRecord {
  id: string
  quantity: number
  inventoryItem: {
    id: string
    name: string
    category: string
    unit: string
  }
  supplier?: {
    id: string
    name: string
  } | null
  serialNumbers?: Array<{
    id: string
    serialNumber: string
  }>
}

interface ProcurementItem {
  id: string
  procurementId: string
  inventoryItemId: string | null
  inventoryId: string | null
  itemCategory: string
  itemName: string
  requiredQuantity: number
  availableQuantity: number
  usedQuantity: number
  quantityIssued: number
  remainingQuantity: number
  blockedQuantity: number
  unit: string
  notes: string | null
  status: string
  inventoryItem: {
    id: string
    name: string
    category: string
    unit: string
  } | null
  inventoryRecords: InventoryRecord[]
}

interface StockOutItemForm {
  procurementItemId: string | null
  inventoryId: string | null // Optional now - will be set when serial numbers are selected or distributed
  inventoryItemId: string | null // Store inventoryItemId to aggregate all records
  allInventoryRecords: InventoryRecord[] // Store all available inventory records for this item
  quantityToIssue: number
  serialNumbers: string[] // Array of serial numbers based on quantity
  supplierId: string | null
  remarks: string
  itemCategory: string
  itemName: string
  requiredQuantity: number
  availableQuantity: number // Total available from all records
  quantityIssued: number
  remainingQuantity: number
  blockedQuantity: number
  unit: string
  templateId?: string | null
  templateName?: string | null
}

interface CompanyUser {
  id: string
  firstName: string
  lastName: string
  email: string
}

interface ExtraStockOutItem {
  inventoryId: string
  inventoryItemId: string
  itemName: string
  itemCategory: string
  unit: string
  availableQty: number
  quantityToIssue: number
  remarks: string
  templateId?: string | null
  templateName?: string | null
  serialNumber: string | null        // from inventory record (null = no serial)
  serialNumbers: string[]            // selected serials (filled by user)
}

interface InventorySearchResult {
  id: string
  inventoryItemId: string
  name: string
  category: string
  unit: string
  quantity: number
  serialNumber: string | null
}

interface AddStockOutModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function AddStockOutModal({ open, onOpenChange, onSuccess }: AddStockOutModalProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [procurementItems, setProcurementItems] = useState<ProcurementItem[]>([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [formItems, setFormItems] = useState<StockOutItemForm[]>([])
  const [unavailableFormItems, setUnavailableFormItems] = useState<StockOutItemForm[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<number, Record<string, string>>>({})
  const [serialNumberModalOpen, setSerialNumberModalOpen] = useState(false)
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null)
  const [serialDropdownOpen, setSerialDropdownOpen] = useState<Record<number, boolean>>({})
  const [serialSearchValues, setSerialSearchValues] = useState<Record<number, string>>({})
  const [selectedReceiptFiles, setSelectedReceiptFiles] = useState<File[]>([])
  const [createdStockOutId, setCreatedStockOutId] = useState<string | null>(null)
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([])
  const [selectedAssignee, setSelectedAssignee] = useState<CompanyUser | null>(null)
  const [assigneeOpen, setAssigneeOpen] = useState(false)
  const [extraItems, setExtraItems] = useState<ExtraStockOutItem[]>([])
  const [invSearch, setInvSearch] = useState("")
  const [allInventoryItems, setAllInventoryItems] = useState<InventorySearchResult[]>([])
  const [invLoading, setInvLoading] = useState(false)
  const [extraSerialModalIdx, setExtraSerialModalIdx] = useState<number | null>(null)
  const [extraSerialDropdownOpen, setExtraSerialDropdownOpen] = useState<Record<number, boolean>>({})
  const [extraSerialSearchValues, setExtraSerialSearchValues] = useState<Record<number, string>>({})
  const [templates, setTemplates] = useState<any[]>([])

  // Fetch projects + templates
  useEffect(() => {
    if (open) {
      fetchProjects()
      fetchSuppliers()
      fetchCompanyUsers()
      api.get("/api/maintenance-templates?all=true", { suppressErrorToast: true } as any)
        .then(r => {
          const d = r.data?.data
          setTemplates(Array.isArray(d) ? d : d?.items ?? d?.templates ?? [])
        })
        .catch(() => {})
    }
  }, [open])

  // Fetch procurement items + all inventory when project is selected
  useEffect(() => {
    if (selectedProject && open) {
      fetchProcurementItems(selectedProject.id)
      fetchAllInventory()
    } else {
      setProcurementItems([])
      setFormItems([])
      setUnavailableFormItems([])
      setAllInventoryItems([])
    }
  }, [selectedProject, open])

  const fetchProjects = async () => {
    try {
      const response = await api.get("/api/projects/dropdown")
      if (response.data?.success) {
        setProjects(response.data.data)
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
      toast.error("Failed to fetch projects")
    }
  }

  const fetchSuppliers = async () => {
    try {
      const response = await api.get("/api/suppliers/dropdown")
      if (response.data?.success) {
        setSuppliers(response.data.data)
      }
    } catch (error) {
      console.error("Error fetching suppliers:", error)
    }
  }

  const fetchCompanyUsers = async () => {
    try {
      const res = await api.get("/api/users?limit=200", { suppressErrorToast: true })
      if (res.data?.success) setCompanyUsers(res.data.data?.users || res.data.data || [])
    } catch {}
  }

  const fetchAllInventory = async () => {
    setInvLoading(true)
    try {
      const res = await api.get(`/api/inventory?limit=200&tab=all`, { suppressErrorToast: true } as any)
      if (res.data?.success) {
        const items: InventorySearchResult[] = (res.data.data?.items || res.data.data || [])
          .filter((i: any) => (i.quantity || 0) > 0)
          .map((i: any) => ({
            id: i.id,
            inventoryItemId: i.inventoryItemId || i.id,
            name: i.name,
            category: i.category || "General",
            unit: i.unit || "pcs",
            quantity: i.quantity || 0,
            serialNumber: i.serialNumber || null,
          }))
        setAllInventoryItems(items)
      }
    } catch {}
    finally { setInvLoading(false) }
  }

  const fetchProcurementItems = async (projectId: string) => {
    try {
      setLoadingItems(true)
      const response = await api.get(`/api/procurement/project/${projectId}/items`)
      console.log("[Stock Out] API Response:", response.data)
      if (response.data?.success) {
        const items = Array.isArray(response.data.data) ? response.data.data : []
        console.log("[Stock Out] Items received:", items.length)
        setProcurementItems(items)
        // Initialize form items with first available inventory record for each procurement item
        // Show items that have either:
        // 1. Remaining required quantity (quantityIssued < requiredQuantity), OR
        // 2. Available quantity in inventory (availableQuantity > 0)
        const allItems = items
          .filter((item: ProcurementItem) => {
            // Show items if they have remaining required quantity OR available quantity in inventory
            // This allows issuing additional items even if required quantity is already met
            const hasRemainingRequiredQuantity = item.quantityIssued < item.requiredQuantity
            const hasAvailableQuantity = (item.availableQuantity || 0) > 0
            return hasRemainingRequiredQuantity || hasAvailableQuantity
          })
          .map((item: ProcurementItem) => {
            // Use availableQuantity directly from API response
            // API already calculates it as: totalQuantity - procurementBlockedQty (excluding current project)
            const availableQuantity = item.availableQuantity || 0

            // Collect all serial numbers from all inventory records
            const allSerialNumbers: Array<{ id: string; serialNumber: string; inventoryId: string }> = []
            if (item.inventoryRecords && item.inventoryRecords.length > 0) {
              item.inventoryRecords.forEach((inv) => {
                if (inv.serialNumbers && inv.serialNumbers.length > 0) {
                  inv.serialNumbers.forEach((sn) => {
                    allSerialNumbers.push({
                      id: sn.id,
                      serialNumber: sn.serialNumber,
                      inventoryId: inv.id,
                    })
                  })
                }
              })
            }

            // Get inventoryItemId from the first record (all should have same inventoryItemId)
            // Fallback to item.inventoryItemId if no records exist
            const inventoryItemId = item.inventoryRecords?.[0]?.inventoryItem?.id || item.inventoryItemId || null

            return {
              procurementItemId: item.id,
              inventoryId: null, // Will be set when serial numbers are selected or distributed
              inventoryItemId: inventoryItemId,
              allInventoryRecords: item.inventoryRecords || [], // Store all records (empty array if none)
              quantityToIssue: 0,
              serialNumbers: [], // Array of serial numbers
              supplierId: item.inventoryRecords?.[0]?.supplier?.id || null, // Use first supplier as default
              remarks: "",
              itemCategory: item.itemCategory,
              itemName: item.itemName,
              requiredQuantity: item.requiredQuantity,
              availableQuantity: availableQuantity, // Use from API - already calculated correctly
              quantityIssued: item.quantityIssued,
              remainingQuantity: item.remainingQuantity || (item.requiredQuantity - item.quantityIssued),
              blockedQuantity: item.blockedQuantity || 0,
              unit: item.unit,
            }
          })

        // Separate items into available (quantity > 0) and unavailable (quantity = 0)
        const availableItems = allItems.filter((item: any) => item.availableQuantity > 0)
        const unavailableItems = allItems.filter((item: any) => item.availableQuantity === 0)

        console.log("[Stock Out] Available items:", availableItems.length)
        console.log("[Stock Out] Unavailable items:", unavailableItems.length)
        console.log("[Stock Out] All items (after filter):", allItems.length)
        
        setFormItems(availableItems)
        setUnavailableFormItems(unavailableItems)
      } else {
        console.error("[Stock Out] API response not successful:", response.data)
        setProcurementItems([])
        setFormItems([])
        setUnavailableFormItems([])
        toast.error(response.data?.error || "Failed to fetch procurement items")
      }
    } catch (error) {
      console.error("[Stock Out] Error fetching procurement items:", error)
      setProcurementItems([])
      setFormItems([])
      setUnavailableFormItems([])
      toast.error("Failed to fetch procurement items")
    } finally {
      setLoadingItems(false)
    }
  }

  const updateFormItem = (index: number, field: keyof StockOutItemForm | "serialNumber", value: any) => {
    // Clear error for this field
    if (errors[index]) {
      const newErrors = { ...errors }
      delete newErrors[index][field]
      if (Object.keys(newErrors[index]).length === 0) {
        delete newErrors[index]
      }
      setErrors(newErrors)
    }

    setFormItems((prev) => {
      const updatedItems = [...prev]
      const item = { ...updatedItems[index] }
      updatedItems[index] = item

      if (field === "inventoryId") {
        item.inventoryId = value || null
      } else if (field === "quantityToIssue") {
        const qty = Number.parseFloat(value) || 0
        const oldQty = item.quantityToIssue
        item.quantityToIssue = qty

        const allSerialNumbers: Array<{ id: string; serialNumber: string; inventoryId: string }> = []
        item.allInventoryRecords.forEach((inv) => {
          if (inv.serialNumbers && inv.serialNumbers.length > 0) {
            inv.serialNumbers.forEach((sn) => {
              allSerialNumbers.push({ id: sn.id, serialNumber: sn.serialNumber, inventoryId: inv.id })
            })
          }
        })

        const availableSerialCount = allSerialNumbers.length
        const maxSerialSlots = availableSerialCount > 0 ? Math.min(qty, availableSerialCount) : qty
        const serialNumbers = [...item.serialNumbers]

        if (qty > oldQty) {
          while (serialNumbers.length < maxSerialSlots) serialNumbers.push("")
        } else if (qty < oldQty) {
          serialNumbers.splice(maxSerialSlots)
        } else if (availableSerialCount > 0 && serialNumbers.length > availableSerialCount) {
          serialNumbers.splice(maxSerialSlots)
        }
        item.serialNumbers = serialNumbers
      } else if (field === "serialNumber") {
        const { index: serialIndex, value: serialValue } = value as any
        if (serialIndex !== undefined && serialIndex >= 0) {
          const serialNumbers = [...item.serialNumbers]
          while (serialNumbers.length <= serialIndex) serialNumbers.push("")
          serialNumbers[serialIndex] = serialValue
          item.serialNumbers = serialNumbers
        }
      } else {
        ;(item as any)[field] = value
      }

      return updatedItems
    })
  }

  const validateForm = (): boolean => {
    const newErrors: Record<number, Record<string, string>> = {}
    let isValid = true

    formItems.forEach((item, index) => {
      const itemErrors: Record<string, string> = {}

      // Validate procurementItemId is set (should always be present for procurement items)
      if (!item.procurementItemId) {
        itemErrors.procurementItemId = "Procurement item ID is required"
        isValid = false
        console.error("Error: procurementItemId is missing for form item at index", index, item)
      }

      // Only validate items where quantityToIssue > 0
      if (item.quantityToIssue > 0) {
        // Cap 1: cannot exceed available stock
        if (item.quantityToIssue > item.availableQuantity) {
          itemErrors.quantityToIssue = `Cannot exceed available quantity (${item.availableQuantity} ${item.unit})`
          isValid = false
        }

        // Cap 2: cannot exceed what is still needed (only when requiredQuantity is set)
        const remainingNeeded = item.requiredQuantity > 0
          ? Math.max(0, item.requiredQuantity - item.quantityIssued)
          : Infinity
        if (item.requiredQuantity > 0 && item.quantityToIssue > remainingNeeded) {
          itemErrors.quantityToIssue = `Cannot exceed remaining required quantity (${remainingNeeded} ${item.unit})`
          isValid = false
        }

        // Already fulfilled — should not be issuing anything
        if (item.requiredQuantity > 0 && item.quantityIssued >= item.requiredQuantity) {
          itemErrors.quantityToIssue = `This item is already fully fulfilled`
          isValid = false
        }
      }

      // Validate serial numbers only if they are available for this inventory
      if (item.quantityToIssue > 0) {
        // Get all available serial numbers from all inventory records
        const allSerialNumbers: Array<{ id: string; serialNumber: string; inventoryId: string }> = []
        item.allInventoryRecords.forEach((inv) => {
          if (inv.serialNumbers && inv.serialNumbers.length > 0) {
            inv.serialNumbers.forEach((sn) => {
              allSerialNumbers.push({
                id: sn.id,
                serialNumber: sn.serialNumber,
                inventoryId: inv.id,
              })
            })
          }
        })

        const hasSerialNumbers = allSerialNumbers.length > 0
        const availableSerialCount = allSerialNumbers.length

        // Only validate serial numbers if they are available
        if (hasSerialNumbers) {
          // Expected serial numbers = min(quantityToIssue, availableSerialCount)
          const expectedSerialCount = Math.min(item.quantityToIssue, availableSerialCount)

          if (item.serialNumbers.length !== expectedSerialCount) {
            itemErrors.serialNumbers = `Please select ${expectedSerialCount} serial number(s) (only ${availableSerialCount} available)`
            isValid = false
          } else {
            // Check each serial number is filled
            const emptySerials = item.serialNumbers.filter((sn) => !sn || sn.trim() === "")
            if (emptySerials.length > 0) {
              itemErrors.serialNumbers = "All serial numbers are required"
              isValid = false
            }
            // Check for duplicate serial numbers within this item
            const uniqueSerials = new Set(item.serialNumbers.filter((sn) => sn && sn.trim() !== ""))
            if (uniqueSerials.size !== item.serialNumbers.filter((sn) => sn && sn.trim() !== "").length) {
              itemErrors.serialNumbers = "Duplicate serial numbers are not allowed within this item"
              isValid = false
            }
          }
        }
        // If serial numbers are not available, allow saving without serial number validation
      }

      if (Object.keys(itemErrors).length > 0) {
        newErrors[index] = itemErrors
      }
    })

    // Check if at least one item has quantity > 0 (procurement items OR extra items)
    const hasValidItem = formItems.some((item) => item.quantityToIssue > 0)
                      || extraItems.some((item) => item.quantityToIssue > 0)
    if (!hasValidItem) {
      toast.error("Please enter quantity to issue for at least one item")
      isValid = false
    }

    // Check for duplicate serial numbers across all items (only if serial numbers are provided)
    const allSerialNumbers: string[] = []
    formItems.forEach((item) => {
      // Check if this item has serial numbers available from all inventory records
      const hasSerialNumbers = item.allInventoryRecords.some((inv) => {
        return inv.serialNumbers && inv.serialNumbers.length > 0
      })

      if (hasSerialNumbers) {
        item.serialNumbers.forEach((sn) => {
          if (sn && sn.trim() !== "") {
            allSerialNumbers.push(sn.trim())
          }
        })
      }
    })

    const duplicateSerials = allSerialNumbers.filter(
      (sn, index) => allSerialNumbers.indexOf(sn) !== index
    )
    const uniqueDuplicates = Array.from(new Set(duplicateSerials))

    if (uniqueDuplicates.length > 0) {
      // Find which items have duplicate serial numbers
      formItems.forEach((item, index) => {
        // Check if this item has serial numbers available from all inventory records
        const hasSerialNumbers = item.allInventoryRecords.some((inv) => {
          return inv.serialNumbers && inv.serialNumbers.length > 0
        })

        if (hasSerialNumbers) {
          const itemDuplicates = item.serialNumbers.filter(
            (sn) => sn && sn.trim() !== "" && uniqueDuplicates.includes(sn.trim())
          )
          if (itemDuplicates.length > 0) {
            if (!newErrors[index]) {
              newErrors[index] = {}
            }
            newErrors[index].serialNumbers = `Duplicate serial numbers detected: ${itemDuplicates.join(", ")}. Each serial number can only be used once across all items.`
            isValid = false
          }
        }
      })
    }

    setErrors(newErrors)
    return isValid
  }

  const handleSubmit = async () => {
    if (!selectedProject) {
      toast.error("Please select a project")
      return
    }

    if (!validateForm()) {
      return
    }

    const hasItems = formItems.some(i => i.availableQuantity > 0 && i.quantityToIssue > 0)
    const hasExtraItems = extraItems.some(i => i.quantityToIssue > 0)
    if (!hasItems && !hasExtraItems) {
      toast.error("Please add at least one item with quantity to issue")
      return
    }

    // Group items by procurementItemId to create single stock out entry per procurement item
    const itemsByProcurement = new Map<string, StockOutItemForm[]>()

    formItems
      .filter((item) => item.availableQuantity > 0 && item.quantityToIssue > 0)
      .filter((item) => !(item.requiredQuantity > 0 && item.quantityIssued >= item.requiredQuantity))
      .forEach((item) => {
        const key = item.procurementItemId || 'no-procurement'
        if (!itemsByProcurement.has(key)) {
          itemsByProcurement.set(key, [])
        }
        itemsByProcurement.get(key)!.push(item)
      })

    // Build items to submit - one per procurement item
    const itemsToSubmit: Array<{
      procurementItemId: string | null
      inventoryId: string
      quantity: number
      serialNumber: string // Comma-separated serial numbers
      supplierId: string | null
      remarks: string | null
    }> = []

    for (const [procurementItemId, items] of itemsByProcurement.entries()) {
      // Calculate total quantity for this procurement item
      const totalQuantity = items.reduce((sum, item) => sum + item.quantityToIssue, 0)

      // Collect all serial numbers from all items
      const allSerialNumbers: string[] = []
      items.forEach((item) => {
        if (item.serialNumbers && item.serialNumbers.length > 0) {
          const validSerials = item.serialNumbers.filter((sn) => sn && sn.trim() !== "")
          allSerialNumbers.push(...validSerials)
        }
      })

      // Get first inventory record for inventoryId (or use first item's inventoryId)
      const firstInventoryId = items[0].allInventoryRecords[0]?.id || items[0].inventoryId || ""
      if (!firstInventoryId) {
        console.warn(`[Stock Out] No inventoryId found for procurement item ${procurementItemId}`)
        continue
      }

      const supplierId = items[0].supplierId
      const remarks = items[0].remarks

      // Create single item for this procurement item
      itemsToSubmit.push({
        procurementItemId: procurementItemId !== 'no-procurement' ? procurementItemId : null,
        inventoryId: firstInventoryId,
        quantity: totalQuantity,
        serialNumber: allSerialNumbers.length > 0 ? allSerialNumbers.join(', ') : "",
        supplierId: supplierId,
        remarks: remarks,
        templateId:   items[0].templateId   || null,
        templateName: items[0].templateName || null,
      })
    }



    // Add extra (non-procurement) items
    extraItems.filter(i => i.quantityToIssue > 0).forEach(item => {
      itemsToSubmit.push({
        procurementItemId: null,
        inventoryId: item.inventoryId,
        quantity: item.quantityToIssue,
        serialNumber: item.serialNumbers.length > 0 ? item.serialNumbers.join(", ") : "",
        supplierId: null,
        remarks: item.remarks || null,
        templateId:   item.templateId   || null,
        templateName: item.templateName || null,
      })
    })

    try {
      setSubmitting(true)
      console.log(`[Stock Out] Submitting ${itemsToSubmit.length} items to API:`, itemsToSubmit)
      const response = await api.post("/api/stock-out", {
        stockOutType: "PROJECT",
        projectId: selectedProject.id,
        assignedToId: selectedAssignee?.id || null,
        items: itemsToSubmit,
      })
      console.log(`[Stock Out] API Response:`, response.data)

      if (response.data?.success) {
        const stockOutId = response.data.data?.id
        setCreatedStockOutId(stockOutId)
        
        // Upload receipt files if any were selected
        if (selectedReceiptFiles.length > 0 && stockOutId) {
          try {
            const formData = new FormData()
            selectedReceiptFiles.forEach((file) => {
              formData.append('files', file)
            })

            const uploadResponse = await api.post(`/api/stock-out/${stockOutId}/receipts`, formData, {
              headers: {
                'Content-Type': 'multipart/form-data',
              },
            })

            if (uploadResponse.data?.success) {
              toast.success("Stock out created and receipts uploaded successfully")
            } else {
              toast.success("Stock out created successfully, but receipt upload failed")
            }
          } catch (uploadError: any) {
            console.error("Error uploading receipts:", uploadError)
            toast.success("Stock out created successfully, but receipt upload failed")
          }
        } else {
          toast.success("Stock out created successfully")
        }

        // Reset form
        setSelectedProject(null)
        setSelectedAssignee(null)
        setFormItems([])
        setUnavailableFormItems([])
        setErrors({})
        setSelectedReceiptFiles([])
        setCreatedStockOutId(null)
        setExtraItems([])
        setInvSearch("")
        setAllInventoryItems([])
        onSuccess()
      } else {
        toast.error(response.data?.error || "Failed to create stock out")
      }
    } catch (error: any) {
      console.error("Error creating stock out:", error)
      toast.error(
        error.response?.data?.error || error.message || "Failed to create stock out"
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    if (!submitting) {
      setSelectedProject(null)
      setSelectedAssignee(null)
      setFormItems([])
      setUnavailableFormItems([])
      setErrors({})
      setSelectedReceiptFiles([])
      setCreatedStockOutId(null)
      setExtraItems([])
      setInvSearch("")
      setTemplates([])
      onOpenChange(false)
    }
  }

  const handleReceiptFilesSelected = (files: File[]) => {
    setSelectedReceiptFiles((prev) => [...prev, ...files])
  }

  const handleReceiptFileRemoved = (index: number) => {
    setSelectedReceiptFiles((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-6xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Add New Stock Out</DialogTitle>
          <DialogDescription>
            Record items dispatched from inventory to a project
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 overflow-x-auto overflow-y-auto flex-1 min-h-0">
          {/* Project Selection */}
          <div className="space-y-2">
            <Label>
              Project <span className="text-red-500">*</span>
            </Label>
            <Popover open={projectsOpen} onOpenChange={setProjectsOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                  disabled={submitting}
                >
                  {selectedProject
                    ? `${selectedProject.name} - ${selectedProject.clientName}`
                    : "Select project..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                <Command>
                  <CommandInput placeholder="Search projects..." />
                  <CommandList>
                    <CommandEmpty>No projects found.</CommandEmpty>
                    <CommandGroup>
                      {projects.map((project) => (
                        <CommandItem
                          key={project.id}
                          value={`${project.id}__${project.name} ${project.clientName}`}
                          onSelect={() => {
                            setSelectedProject(project)
                            setProjectsOpen(false)
                          }}
                        >
                          <Check
                            className={`mr-2 h-4 w-4 ${selectedProject?.id === project.id ? "opacity-100" : "opacity-0"
                              }`}
                          />
                          {project.name} - {project.clientName}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Assign To */}
          <div className="space-y-2">
            <Label>Assign To (optional)</Label>
            <Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={submitting}>
                  {selectedAssignee ? `${selectedAssignee.firstName} ${selectedAssignee.lastName}` : "Select person..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                <Command>
                  <CommandInput placeholder="Search user..." />
                  <CommandList>
                    <CommandEmpty>No user found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem onSelect={() => { setSelectedAssignee(null); setAssigneeOpen(false) }}>
                        <span className="text-muted-foreground">None</span>
                      </CommandItem>
                      {companyUsers.map((u) => (
                        <CommandItem
                          key={u.id}
                          value={`${u.firstName} ${u.lastName}`}
                          onSelect={() => { setSelectedAssignee(u); setAssigneeOpen(false) }}
                        >
                          <Check className={`mr-2 h-4 w-4 ${selectedAssignee?.id === u.id ? "opacity-100" : "opacity-0"}`} />
                          {u.firstName} {u.lastName}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Procurement Items Table */}
          {selectedProject && (
            <div className="space-y-4">
              {loadingItems ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : procurementItems.length === 0 && formItems.length === 0 && unavailableFormItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No procurement items found for this project
                </div>
              ) : (
                <>
                  {/* Available Items Section */}
                  {formItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-green-700 dark:text-green-400">
                        Available Items (Ready for Stock Out)
                      </div>
                      <div className="rounded-md border overflow-x-auto overflow-y-auto max-w-full">

                        <Table className="min-w-max">

                          <TableHeader>
                            <TableRow>
                              <TableHead className='whitespace-nowrap min-w-32'>Item Category</TableHead>
                              <TableHead className='whitespace-nowrap min-w-36'>Item Name</TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>
                                <div className='flex items-center gap-1.5'>
                                  Required Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Required Qty for project</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-28'>
                                <div className='flex items-center gap-1.5'>
                                  Block Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Block qty for project</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>
                                <div className='flex items-center gap-1.5'>
                                  Available Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Available Qty In inventory</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-28'>Quantity Issued</TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>
                                <div className='flex items-center gap-1.5'>
                                  Quantity to Issue <span className="text-red-500">*</span>
                                </div>
                              </TableHead>
                              {(() => {
                                // Check if any item has unblocked serial numbers from all inventory records
                                const hasAnyUnblockedSerialNumbers = formItems.some((item) => {
                                  // Check all inventory records for this item
                                  return item.allInventoryRecords.some((inv) => {
                                    return inv.serialNumbers && inv.serialNumbers.length > 0
                                  })
                                })
                                return hasAnyUnblockedSerialNumbers ? (
                                  <TableHead>
                                    Serial Numbers <span className="text-red-500">*</span>
                                  </TableHead>
                                ) : null
                              })()}
                              <TableHead className="whitespace-nowrap min-w-40">Supplier</TableHead>
                              <TableHead>Remarks</TableHead>
                              <TableHead className="whitespace-nowrap min-w-44">Template</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {formItems.map((item, index) => {
                              const procurementItem = procurementItems.find(
                                (pi) => pi.id === item.procurementItemId
                              )
                              const itemErrors = errors[index] || {}

                              return (
                                <TableRow key={index}>
                                  <TableCell>{item.itemCategory}</TableCell>
                                  <TableCell>{item.itemName}</TableCell>
                                  <TableCell>
                                    {item.requiredQuantity} {item.unit}
                                  </TableCell>
                                  <TableCell>
                                    {item.blockedQuantity || 0} {item.unit}
                                  </TableCell>
                                  <TableCell>
                                    {item.availableQuantity} {item.unit}
                                  </TableCell>
                                  <TableCell>
                                    {item.quantityIssued} {item.unit}
                                  </TableCell>
                                  <TableCell>
                                    {(() => {
                                      const isFulfilled = item.requiredQuantity > 0 && item.quantityIssued >= item.requiredQuantity
                                      // Always compute remaining from source fields — don't trust item.remainingQuantity from API
                                      const remainingNeeded = item.requiredQuantity > 0
                                        ? Math.max(0, item.requiredQuantity - item.quantityIssued)
                                        : Infinity
                                      const maxQuantity = Math.min(item.availableQuantity, remainingNeeded)
                                      const limitedByStock = item.requiredQuantity > 0 && item.availableQuantity < remainingNeeded
                                      return (
                                        <div>
                                          <Input
                                            type="number"
                                            min="0"
                                            max={maxQuantity}
                                            value={isFulfilled ? "" : (item.quantityToIssue || "")}
                                            onChange={(e) => {
                                              const parsed = Number.parseFloat(e.target.value)
                                              const clamped = isNaN(parsed) ? 0 : Math.max(0, Math.min(parsed, maxQuantity))
                                              updateFormItem(index, "quantityToIssue", clamped)
                                            }}
                                            onBlur={(e) => {
                                              const value = Number.parseFloat(e.target.value) || 0
                                              const clampedValue = Math.min(value, maxQuantity)
                                              if (value !== clampedValue) {
                                                updateFormItem(index, "quantityToIssue", clampedValue)
                                              }
                                            }}
                                            className={`w-24 ${itemErrors.quantityToIssue ? "border-destructive" : ""}`}
                                            disabled={submitting || isFulfilled}
                                            placeholder="0"
                                          />
                                          {itemErrors.quantityToIssue && (
                                            <div className="text-xs text-destructive mt-1">
                                              {itemErrors.quantityToIssue}
                                            </div>
                                          )}
                                          {isFulfilled ? (
                                            <div className="text-xs text-green-600 mt-1 font-medium">✓ Fulfilled</div>
                                          ) : (
                                            <div className="text-xs text-muted-foreground mt-1">
                                              <TooltipProvider>
                                                <Tooltip>
                                                  <TooltipTrigger asChild>
                                                    <span className="flex items-center gap-1">
                                                      Max: {maxQuantity}
                                                      <Info className="h-3 w-3 inline-block ml-1" />
                                                    </span>
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    {limitedByStock
                                                      ? <p>Max: {maxQuantity} (limited by available stock; {item.remainingQuantity} still required)</p>
                                                      : item.requiredQuantity > 0
                                                        ? <p>Max: {maxQuantity} (remaining required qty)</p>
                                                        : <p>Max: {maxQuantity} (available qty in inventory)</p>
                                                    }
                                                  </TooltipContent>
                                                </Tooltip>
                                              </TooltipProvider>
                                            </div>
                                          )}
                                        </div>
                                      )
                                    })()}
                                  </TableCell>
                                  {(() => {
                                    // Check if Serial Numbers column should be shown (if any item has serial numbers)
                                    const hasAnyUnblockedSerialNumbers = formItems.some((formItem) => {
                                      // Check all inventory records for this item
                                      return formItem.allInventoryRecords.some((inv) => {
                                        return inv.serialNumbers && inv.serialNumbers.length > 0
                                      })
                                    })

                                    // Only render Serial Numbers column if any item has serial numbers
                                    if (!hasAnyUnblockedSerialNumbers) {
                                      return null
                                    }

                                    // Check if this item has unblocked serial numbers from all inventory records
                                    const hasUnblockedSerialNumbers = item.allInventoryRecords.some((inv) => {
                                      return inv.serialNumbers && inv.serialNumbers.length > 0
                                    })

                                    return (
                                      <TableCell>
                                        {hasUnblockedSerialNumbers ? (
                                          procurementItem && item.quantityToIssue > 0 ? (
                                            <div className="space-y-2">
                                              <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                  setSelectedItemIndex(index)
                                                  setSerialNumberModalOpen(true)
                                                }}
                                                className="w-full"
                                                disabled={submitting}
                                              >
                                                <Hash className="mr-2 h-4 w-4" />
                                                {item.serialNumbers.filter((sn) => sn && sn.trim() !== "").length > 0
                                                  ? `${item.serialNumbers.filter((sn) => sn && sn.trim() !== "").length}/${item.quantityToIssue} Selected`
                                                  : "Select Serial Numbers"}
                                              </Button>

                                              {itemErrors.serialNumbers && (
                                                <div className="text-xs text-destructive">
                                                  {itemErrors.serialNumbers}
                                                </div>
                                              )}
                                            </div>
                                          ) : (
                                            <div className="text-xs text-muted-foreground">
                                              {item.quantityToIssue === 0
                                                ? "Enter quantity first"
                                                : ""}
                                            </div>
                                          )
                                        ) : (
                                          <div className="text-xs text-muted-foreground">
                                            No serial numbers
                                          </div>
                                        )}
                                      </TableCell>
                                    )
                                  })()}
                                  <TableCell>
                                    {(() => {
                                      // Get unique suppliers from all inventory records
                                      const suppliers = new Map<string, { id: string; name: string }>()
                                      item.allInventoryRecords.forEach((inv) => {
                                        if (inv.supplier) {
                                          suppliers.set(inv.supplier.id, {
                                            id: inv.supplier.id,
                                            name: inv.supplier.name,
                                          })
                                        }
                                      })

                                      // Show suppliers - if multiple, show count, otherwise show name
                                      if (suppliers.size > 0) {
                                        if (suppliers.size === 1) {
                                          const supplier = Array.from(suppliers.values())[0]
                                          return (
                                            <div className="flex items-center gap-2 min-w-[150px] max-w-[200px]">
                                              <select
                                                value={supplier.id}
                                                className="w-full rounded-md border border-input  px-3 py-1.5 text-sm bg-muted pr-8 truncate appearance-none"
                                                disabled={true}
                                                title={supplier.name}
                                              >
                                                <option value={supplier.id} className="truncate">
                                                  {supplier.name}
                                                </option>
                                              </select>
                                            </div>
                                          )
                                        } else {
                                          // Multiple suppliers
                                          return (
                                            <div className="text-xs text-muted-foreground">
                                              {suppliers.size} suppliers
                                            </div>
                                          )
                                        }
                                      } else {
                                        // No supplier assigned
                                        return (
                                          <div className="text-xs text-muted-foreground">
                                            No supplier assigned
                                          </div>
                                        )
                                      }
                                    })()}
                                  </TableCell>
                                  <TableCell>
                                    <Textarea
                                      cols={1}
                                      value={item.remarks}
                                      onChange={(e) =>
                                        updateFormItem(index, "remarks", e.target.value)
                                      }
                                      placeholder="remarks"
                                      className="w-32 min-h-10 h-10"
                                      disabled={submitting}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    {item.itemCategory === "AC Systems" ? (
                                      <select
                                        value={item.templateId || ""}
                                        onChange={e => {
                                          const tpl = templates.find(t => t.id === e.target.value)
                                          updateFormItem(index, "templateId", e.target.value || null)
                                          updateFormItem(index, "templateName", tpl?.name || null)
                                        }}
                                        disabled={submitting}
                                        className="h-9 w-44 rounded-md border border-input bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                      >
                                        <option value="">No template</option>
                                        {templates.map(t => (
                                          <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">—</span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}

                  {/* Unavailable Items Section */}
                  {unavailableFormItems.length > 0 && (
                    <div className="space-y-2 mt-6">
                      <div className="text-sm font-medium text-muted-foreground">
                        Unavailable Items (Out of Stock)
                      </div>
                      <div className="rounded-md border overflow-x-auto overflow-y-auto max-w-full opacity-60">
                        <Table className="min-w-max">
                          <TableHeader>
                            <TableRow>
                              <TableHead className='whitespace-nowrap min-w-32'>Item Category</TableHead>
                              <TableHead className='whitespace-nowrap min-w-36'>Item Name</TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>
                                <div className='flex items-center gap-1.5'>
                                  Required Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Required Qty for project</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-28'>
                                <div className='flex items-center gap-1.5'>
                                  Block Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Block qty for project</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>
                                <div className='flex items-center gap-1.5'>
                                  Available Qty
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Available Qty In inventory</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className='whitespace-nowrap min-w-28'>Quantity Issued</TableHead>
                              <TableHead className='whitespace-nowrap min-w-32'>Quantity to Issue</TableHead>
                              <TableHead>Supplier</TableHead>
                              <TableHead>Remarks</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {unavailableFormItems.map((item, index) => (
                              <TableRow key={`unavailable-${index}`} className="opacity-50">
                                <TableCell>{item.itemCategory}</TableCell>
                                <TableCell>{item.itemName}</TableCell>
                                <TableCell>
                                  {item.requiredQuantity} {item.unit}
                                </TableCell>
                                <TableCell>
                                  {item.blockedQuantity || 0} {item.unit}
                                </TableCell>
                                <TableCell>
                                  {item.availableQuantity} {item.unit}
                                </TableCell>
                                <TableCell>
                                  {item.quantityIssued} {item.unit}
                                </TableCell>
                                <TableCell>
                                  <Input
                                    type="number"
                                    value="0"
                                    disabled
                                    className="w-24 bg-muted"
                                    placeholder="0"
                                  />
                                  <div className="text-xs text-muted-foreground mt-1">
                                    Out of stock
                                  </div>
                                </TableCell>
                                <TableCell className="min-w-40">
                                  {(() => {
                                    const procurementItem = procurementItems.find(
                                      (pi) => pi.id === item.procurementItemId
                                    )
                                    const selectedInventory = procurementItem?.inventoryRecords?.find(
                                      (inv) => inv.id === item.inventoryId
                                    )
                                    const inventorySupplier = selectedInventory?.supplier

                                    if (inventorySupplier) {
                                      return (
                                        <div className="flex items-center gap-2 w-full max-w-[200px]">
                                          <select
                                            value={inventorySupplier.id}
                                            className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm bg-muted pr-8 truncate appearance-none"
                                            disabled={true}
                                            style={{
                                              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23666' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                                              backgroundRepeat: 'no-repeat',
                                              backgroundPosition: 'right 0.5rem center',
                                              paddingRight: '2rem'
                                            }}
                                            title={inventorySupplier.name}
                                          >
                                            <option value={inventorySupplier.id} className="truncate">
                                              {inventorySupplier.name}
                                            </option>
                                          </select>
                                        </div>
                                      )
                                    } else {
                                      return (
                                        <div className="text-xs text-muted-foreground">
                                          No supplier assigned
                                        </div>
                                      )
                                    }
                                  })()}
                                </TableCell>
                                <TableCell>
                                  <Textarea
                                    value=""
                                    disabled
                                    placeholder="N/A"
                                    className="w-32 bg-muted"
                                  />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}

                  {formItems.length === 0 && unavailableFormItems.length === 0 && (
                    <div className="text-center py-4 text-muted-foreground text-sm">
                      No items available for stock out. All items may have been fully issued or no
                      inventory records exist.
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Extra Items Section — add non-procurement inventory items */}
          {selectedProject && !loadingItems && (
            <div className="space-y-3 border-t pt-4">
              <div>
                <div className="text-sm font-medium">Additional Items</div>
                <div className="text-xs text-muted-foreground">Add inventory items not in procurement for this project</div>
              </div>

              {/* Search filter */}
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search inventory items..."
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  className="pl-9"
                  disabled={submitting}
                />
              </div>

              {/* Inventory list */}
              {invLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading inventory...
                </div>
              ) : (
                (() => {
                  const term = invSearch.toLowerCase()
                  const filtered = allInventoryItems.filter(item =>
                    !term ||
                    item.name.toLowerCase().includes(term) ||
                    item.category.toLowerCase().includes(term)
                  )
                  return (
                    <div className="rounded-md border overflow-x-auto max-h-60 overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Item Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Available</TableHead>
                            <TableHead>Qty to Issue</TableHead>
                            <TableHead>Remarks</TableHead>
                            <TableHead className="whitespace-nowrap min-w-44">Template</TableHead>
                            <TableHead className="whitespace-nowrap">Serial No.</TableHead>
                            <TableHead className="w-16 text-center">Add</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-6">
                                {allInventoryItems.length === 0 ? "No inventory items with available stock" : "No items match your search"}
                              </TableCell>
                            </TableRow>
                          ) : filtered.map((item) => {
                            const addedIdx = extraItems.findIndex(e => e.inventoryId === item.id)
                            const isAdded = addedIdx !== -1
                            return (
                              <TableRow key={item.id} className={isAdded ? "bg-blue-50/50 dark:bg-blue-500/5" : ""}>
                                <TableCell className="font-medium text-sm">{item.name}</TableCell>
                                <TableCell className="text-sm text-muted-foreground">{item.category}</TableCell>
                                <TableCell className="text-sm">{item.quantity} {item.unit}</TableCell>
                                <TableCell>
                                  {isAdded ? (
                                    <Input
                                      type="number"
                                      min={1}
                                      max={item.quantity}
                                      value={extraItems[addedIdx].quantityToIssue}
                                      onChange={(e) => {
                                        const qty = Math.min(Math.max(1, Number(e.target.value) || 1), item.quantity)
                                        setExtraItems(prev => prev.map((ei, i) => i === addedIdx ? { ...ei, quantityToIssue: qty } : ei))
                                      }}
                                      className="w-20"
                                      disabled={submitting}
                                    />
                                  ) : <span className="text-muted-foreground text-xs">—</span>}
                                </TableCell>
                                <TableCell>
                                  {isAdded ? (
                                    <Input
                                      placeholder="Remarks"
                                      value={extraItems[addedIdx].remarks}
                                      onChange={(e) => setExtraItems(prev => prev.map((ei, i) => i === addedIdx ? { ...ei, remarks: e.target.value } : ei))}
                                      className="w-32"
                                      disabled={submitting}
                                    />
                                  ) : <span className="text-muted-foreground text-xs">—</span>}
                                </TableCell>
                                <TableCell>
                                  {item.category === "AC Systems" ? (
                                    isAdded ? (
                                      <select
                                        value={extraItems[addedIdx].templateId || ""}
                                        onChange={e => {
                                          const tpl = templates.find(t => t.id === e.target.value)
                                          setExtraItems(prev => prev.map((ei, i) => i === addedIdx ? { ...ei, templateId: e.target.value || null, templateName: tpl?.name || null } : ei))
                                        }}
                                        disabled={submitting}
                                        className="h-9 w-44 rounded-md border border-input bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                      >
                                        <option value="">No template</option>
                                        {templates.map(t => (
                                          <option key={t.id} value={t.id}>{t.name}</option>
                                        ))}
                                      </select>
                                    ) : <span className="text-muted-foreground text-xs">—</span>
                                  ) : <span className="text-muted-foreground text-xs">—</span>}
                                </TableCell>
                                <TableCell>
                                  {item.serialNumber != null ? (
                                    isAdded ? (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setExtraSerialModalIdx(addedIdx)}
                                        disabled={submitting}
                                        className="h-7 px-2 text-xs whitespace-nowrap"
                                      >
                                        {extraItems[addedIdx].serialNumbers.length > 0
                                          ? extraItems[addedIdx].serialNumbers.join(", ")
                                          : "Select S/N"}
                                      </Button>
                                    ) : (
                                      <span className="text-muted-foreground text-xs">—</span>
                                    )
                                  ) : (
                                    <span className="text-muted-foreground text-xs">—</span>
                                  )}
                                </TableCell>
                                <TableCell className="text-center">
                                  {isAdded ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setExtraItems(prev => prev.filter((_, i) => i !== addedIdx))}
                                      disabled={submitting}
                                      className="text-red-500 hover:text-red-700 h-7 px-2 text-xs"
                                    >
                                      Remove
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setExtraItems(prev => [...prev, {
                                        inventoryId: item.id,
                                        inventoryItemId: item.inventoryItemId,
                                        itemName: item.name,
                                        itemCategory: item.category,
                                        unit: item.unit,
                                        availableQty: item.quantity,
                                        quantityToIssue: 1,
                                        remarks: "",
                                        serialNumber: item.serialNumber,
                                        serialNumbers: [],
                                      }])}
                                      disabled={submitting}
                                      className="h-7 px-2 text-xs"
                                    >
                                      + Add
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )
                })()
              )}
            </div>
          )}

          {/* Receipt / Proof Upload Section - Only show when there are available items and not loading */}
          {selectedProject && !loadingItems && formItems.length > 0 && (
            <div className="space-y-4 border-t pt-4">
              <ReceiptUpload
                onFilesSelected={handleReceiptFilesSelected}
                onFileRemoved={handleReceiptFileRemoved}
                disabled={submitting}
              />
              {selectedReceiptFiles.length > 0 && (
                <div className="text-sm text-muted-foreground">
                  {selectedReceiptFiles.length} file(s) selected. They will be uploaded after stock out is created.
                </div>
              )}
            </div>
          )}
        </div>

        {selectedProject && !loadingItems && (formItems.length > 0 || extraItems.length > 0) && (
          <DialogFooter>
            <Button onClick={handleSubmit} disabled={submitting || !selectedProject}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Stock Out
            </Button>
          </DialogFooter>
        )}
      </DialogContent>

      {/* Serial Number Selection Modal */}
      <Dialog open={serialNumberModalOpen} onOpenChange={(open) => {
        setSerialNumberModalOpen(open)
        if (!open) {
          setSerialDropdownOpen({}) // Clear dropdown states when modal closes
          setSerialSearchValues({}) // Clear search values when modal closes
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Select Serial Numbers</DialogTitle>
            <DialogDescription>
              {selectedItemIndex !== null && formItems[selectedItemIndex] && (
                <>
                  {formItems[selectedItemIndex].itemName} - Quantity: {formItems[selectedItemIndex].quantityToIssue}
                </>
              )}
            </DialogDescription>
          </DialogHeader>


          <div className="overflow-y-auto flex-1 min-h-0">
            {selectedItemIndex !== null && formItems[selectedItemIndex] && (() => {
              const item = formItems[selectedItemIndex]

              // Collect all serial numbers from all inventory records
              const availableSerialNumbers: Array<{ id: string; serialNumber: string }> = []
              item.allInventoryRecords.forEach((inv) => {
                if (inv.serialNumbers && inv.serialNumbers.length > 0) {
                  inv.serialNumbers.forEach((sn) => {
                    availableSerialNumbers.push({
                      id: sn.id,
                      serialNumber: sn.serialNumber,
                    })
                  })
                }
              })

              const quantity = item.quantityToIssue || 0
              // Limit serial number input boxes to available serial numbers length
              // If user entered 5 but only 1 serial number is available, show only 1 input box
              const maxSerialInputs = availableSerialNumbers.length > 0
                ? Math.min(quantity, availableSerialNumbers.length)
                : quantity

              // Get all serial numbers selected across all items (excluding current item's selections)
              const allSelectedSerialsAcrossItems = new Set<string>()
              formItems.forEach((formItem, idx) => {
                if (idx !== selectedItemIndex) {
                  formItem.serialNumbers.forEach((sn) => {
                    if (sn && sn.trim() !== "") {
                      allSelectedSerialsAcrossItems.add(sn.trim())
                    }
                  })
                }
              })

              // Get serial numbers selected in current item (excluding the one being edited)
              const selectedSerialsInCurrentItem = new Set(
                item.serialNumbers.filter((sn) => sn && sn.trim() !== "")
              )

              return (
                <div className="space-y-4">
                  {availableSerialNumbers.length > 0 && quantity > availableSerialNumbers.length && (
                    <div className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400 p-3 rounded-md border border-amber-200 dark:border-amber-800">
                      <AlertCircle className="h-4 w-4 inline-block mr-2" />
                      Only {availableSerialNumbers.length} serial number(s) available. Showing {maxSerialInputs} input box(es) instead of {quantity}.
                    </div>
                  )}
                  <div className="grid gap-4">
                    {Array.from({ length: maxSerialInputs }).map((_, serialIndex) => {
                      const currentSerialValue = item.serialNumbers[serialIndex]?.trim() || ""
                      const dropdownKey = serialIndex

                      // Filter out serial numbers that are:
                      // 1. Already selected in other items
                      // 2. Already selected in current item (except the current one being edited)
                      const availableOptions = availableSerialNumbers.filter(
                        (sn) => {
                          const serialValue = sn.serialNumber.trim()

                          // Always allow if it's the currently selected value for this slot
                          if (serialValue === currentSerialValue) {
                            return true
                          }
                          // Exclude if already selected in other items
                          if (allSelectedSerialsAcrossItems.has(serialValue)) {
                            return false
                          }
                          // Exclude if already selected in current item (except current slot)
                          if (selectedSerialsInCurrentItem.has(serialValue)) {
                            return false
                          }
                          return true
                        }
                      )

                      // Check if current value is a duplicate
                      const isDuplicate = currentSerialValue && (
                        allSelectedSerialsAcrossItems.has(currentSerialValue) ||
                        (selectedSerialsInCurrentItem.has(currentSerialValue) &&
                          item.serialNumbers.findIndex((sn) => sn?.trim() === currentSerialValue) !== serialIndex)
                      )

                      // Find the current selected serial number object
                      const currentSerialObj = availableSerialNumbers.find(
                        (sn) => sn.serialNumber.trim() === currentSerialValue
                      )

                      return (
                        <div key={serialIndex} className="flex items-center gap-3">
                          <Label className="w-12 text-sm font-medium">
                            #{serialIndex + 1}
                          </Label>
                          <div className="flex-1 space-y-1">
                            {availableOptions.length > 0 ? (
                              <Popover
                                open={serialDropdownOpen[dropdownKey] || false}
                                onOpenChange={(open) => {
                                  setSerialDropdownOpen({
                                    ...serialDropdownOpen,
                                    [dropdownKey]: open
                                  })
                                }}
                              >
                                <PopoverTrigger asChild>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className={`w-full justify-between ${isDuplicate ? "border-destructive" :
                                      errors[selectedItemIndex]?.serialNumbers ? "border-destructive" : ""
                                      }`}
                                    disabled={submitting}
                                  >
                                    <span className="truncate">
                                      {currentSerialValue || "Select serial number"}
                                    </span>
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                                  <Command shouldFilter={false}>
                                    <CommandInput
                                      placeholder="Search serial numbers..."
                                      value={serialSearchValues[dropdownKey] || ""}
                                      onValueChange={(searchValue) => {
                                        setSerialSearchValues({
                                          ...serialSearchValues,
                                          [dropdownKey]: searchValue
                                        })
                                      }}
                                    />
                                    <CommandList>
                                      <CommandEmpty>No serial number found.</CommandEmpty>
                                      <CommandGroup>
                                        {/* Always show current selected value first if it exists */}
                                        {currentSerialObj && (
                                          <CommandItem
                                            key={`current-${currentSerialObj.id}`}
                                            value={currentSerialObj.serialNumber}
                                            onSelect={() => {
                                              // Already selected, just close the dropdown
                                              setSerialDropdownOpen({
                                                ...serialDropdownOpen,
                                                [dropdownKey]: false
                                              })
                                            }}
                                            className="bg-accent"
                                          >
                                            <Check className="mr-2 h-4 w-4 opacity-100" />
                                            {currentSerialObj.serialNumber}
                                          </CommandItem>
                                        )}
                                        {availableOptions
                                          .filter((sn) => {
                                            // Don't show current selected value twice
                                            if (currentSerialObj && sn.id === currentSerialObj.id) {
                                              return false
                                            }

                                            // Apply search filter
                                            const searchTerm = (serialSearchValues[dropdownKey] || "").trim().toLowerCase()
                                            if (searchTerm) {
                                              const serialValue = sn.serialNumber.trim().toLowerCase()
                                              if (!serialValue.includes(searchTerm)) {
                                                return false
                                              }
                                            }

                                            return true
                                          })
                                          .map((sn) => {
                                            const isSelected = currentSerialValue === sn.serialNumber.trim()
                                            return (
                                              <CommandItem
                                                key={sn.id}
                                                value={sn.serialNumber}
                                                onSelect={() => {
                                                  const newValue = sn.serialNumber
                                                  const trimmedValue = newValue.trim()

                                                  // Check if this serial number is already used elsewhere
                                                  if (trimmedValue) {
                                                    const isUsedElsewhere = allSelectedSerialsAcrossItems.has(trimmedValue) ||
                                                      (selectedSerialsInCurrentItem.has(trimmedValue) &&
                                                        item.serialNumbers.findIndex((sn) => sn?.trim() === trimmedValue) !== serialIndex)

                                                    if (isUsedElsewhere) {
                                                      toast.error(`Serial number "${trimmedValue}" is already selected in another item or slot`)
                                                      return
                                                    }
                                                  }

                                                  updateFormItem(selectedItemIndex, "serialNumber", {
                                                    index: serialIndex,
                                                    value: newValue,
                                                  })
                                                  setSerialDropdownOpen({
                                                    ...serialDropdownOpen,
                                                    [dropdownKey]: false
                                                  })
                                                  setSerialSearchValues({
                                                    ...serialSearchValues,
                                                    [dropdownKey]: ""
                                                  })
                                                  // Clear serial error for this item — full validation happens on submit
                                                  setErrors(prev => {
                                                    const next = { ...prev }
                                                    if (next[selectedItemIndex]) {
                                                      delete next[selectedItemIndex].serialNumbers
                                                      if (Object.keys(next[selectedItemIndex]).length === 0) delete next[selectedItemIndex]
                                                    }
                                                    return next
                                                  })
                                                }}
                                                className={isSelected ? "bg-accent" : ""}
                                              >
                                                <Check
                                                  className={`mr-2 h-4 w-4 ${isSelected ? "opacity-100" : "opacity-0"}`}
                                                />
                                                {sn.serialNumber}
                                              </CommandItem>
                                            )
                                          })}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                              </Popover>
                            ) : (
                              <Input
                                value={item.serialNumbers[serialIndex] || ""}
                                onChange={(e) => {
                                  const newValue = e.target.value
                                  updateFormItem(selectedItemIndex, "serialNumber", {
                                    index: serialIndex,
                                    value: newValue,
                                  })
                                  // Clear serial error — full validation happens on submit
                                  setErrors(prev => {
                                    const next = { ...prev }
                                    if (next[selectedItemIndex]) {
                                      delete next[selectedItemIndex].serialNumbers
                                      if (Object.keys(next[selectedItemIndex]).length === 0) delete next[selectedItemIndex]
                                    }
                                    return next
                                  })
                                }}
                                onBlur={(e) => {
                                  const trimmedValue = e.target.value.trim()
                                  if (trimmedValue) {
                                    const isUsedElsewhere = allSelectedSerialsAcrossItems.has(trimmedValue) ||
                                      (selectedSerialsInCurrentItem.has(trimmedValue) &&
                                        item.serialNumbers.findIndex((sn) => sn?.trim() === trimmedValue) !== serialIndex)

                                    if (isUsedElsewhere) {
                                      toast.error(`Serial number "${trimmedValue}" is already selected in another item or slot`)
                                    }
                                  }
                                }}
                                placeholder="Enter serial number manually"
                                className={`w-full ${isDuplicate ? "border-destructive" :
                                  errors[selectedItemIndex]?.serialNumbers ? "border-destructive" : ""
                                  }`}
                                disabled={submitting}
                              />
                            )}
                            {isDuplicate && (
                              <div className="text-xs text-destructive">
                                This serial number is already selected
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {errors[selectedItemIndex]?.serialNumbers && (
                    <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                      {errors[selectedItemIndex].serialNumbers}
                    </div>
                  )}

                  {availableSerialNumbers.length === 0 && quantity > 0 && (
                    <div className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                      No serial numbers found for this inventory record. Please enter serial numbers manually.
                    </div>
                  )}

                  {availableSerialNumbers.length > 0 && (
                    <div className="text-xs text-muted-foreground">
                      {availableSerialNumbers.length} serial number(s) available
                    </div>
                  )}
                </div>
              )
            })()}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSerialNumberModalOpen(false)
                setSelectedItemIndex(null)
                setSerialDropdownOpen({})
                setSerialSearchValues({})
              }}
            >
              Close
            </Button>
            <Button
              onClick={() => {
                // Validate before closing
                if (selectedItemIndex !== null) {
                  const item = formItems[selectedItemIndex]
                  if (item.quantityToIssue > 0) {
                    // Check for duplicates
                    validateForm()
                  }
                }
                setSerialNumberModalOpen(false)
                setSelectedItemIndex(null)
                setSerialDropdownOpen({}) // Clear dropdown states when done
                setSerialSearchValues({}) // Clear search values when done
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Extra Items Serial Number Modal */}
      <Dialog open={extraSerialModalIdx !== null} onOpenChange={(open) => {
        if (!open) setExtraSerialModalIdx(null)
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select Serial Number</DialogTitle>
            <DialogDescription>
              {extraSerialModalIdx !== null && extraItems[extraSerialModalIdx] && (
                <>{extraItems[extraSerialModalIdx].itemName}</>
              )}
            </DialogDescription>
          </DialogHeader>
          {extraSerialModalIdx !== null && extraItems[extraSerialModalIdx] && (() => {
            const item = extraItems[extraSerialModalIdx]
            const sn = item.serialNumber!
            const isSelected = item.serialNumbers.includes(sn)
            return (
              <div className="space-y-4 py-2">
                <div
                  className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                    isSelected ? "border-primary bg-primary/5" : "border-input hover:bg-muted/50"
                  }`}
                  onClick={() => {
                    setExtraItems(prev => prev.map((ei, i) =>
                      i === extraSerialModalIdx
                        ? { ...ei, serialNumbers: isSelected ? [] : [sn] }
                        : ei
                    ))
                  }}
                >
                  <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isSelected ? "bg-primary border-primary" : "border-input"}`}>
                    {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                  </div>
                  <span className="text-sm font-mono">{sn}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Click to {isSelected ? "deselect" : "select"} this serial number.
                </div>
              </div>
            )
          })()}
          <DialogFooter>
            <Button onClick={() => setExtraSerialModalIdx(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}


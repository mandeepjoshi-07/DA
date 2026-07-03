'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { toast } from 'sonner'
import {
  Plus,
  Save,
  FileText,
  X,
  Trash2,
  Edit,
  Loader2,
  Star,
  ChevronDown,
  ChevronsUpDown,
  Check,
  Info
} from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import api from '@/lib/axios'
import { InventoryCombobox } from '@/components/common/InventoryCombobox'
// Using inventory table API instead of inventoryItem API

interface ProcurementManagementProps {
  projectId: string
  stageId: string
  stageName?: string
  recommendedItemIds?: string[]
}

interface ProcurementItem {
  id?: string
  inventoryItemId?: string | null
  itemCategory: string
  itemName: string
  supplierName?: string | null
  requiredQuantity: number
  availableQuantity: number
  usedQuantity: number
  remainingQuantity: number
  blockedQuantity: number
  actualBlockedQty?: number // Actual blocked quantity from inventory
  quantityIssued?: number // Add this line
  unit: string
  notes?: string
  status?: string
}

interface Procurement {
  id: string
  projectId: string
  stageId: string
  status: string
  items: ProcurementItem[]
  createdAt: string
  updatedAt: string
}

export function ProcurementManagement({
  projectId,
  stageId,
  stageName,
  recommendedItemIds
}: ProcurementManagementProps) {
  const [procurement, setProcurement] = useState<Procurement | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(true) // Show form by default on initial visit
  const [categories, setCategories] = useState<string[]>([])
  const [inventoryItems, setInventoryItems] = useState<any[]>([])
  const [allInventoryItems, setAllInventoryItems] = useState<any[]>([]) // Store all items from inventory table
  const [templates, setTemplates] = useState<any[]>([])
  const [showTemplateDialog, setShowTemplateDialog] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [templateDescription, setTemplateDescription] = useState('')
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [applyingTemplate, setApplyingTemplate] = useState(false)
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [showItemDropdown, setShowItemDropdown] = useState<{
    [key: number]: boolean
  }>({})
  const [itemDropdownOpen, setItemDropdownOpen] = useState<{
    [key: number]: boolean
  }>({})
  const dropdownRefs = useRef<{ [key: number]: HTMLDivElement | null }>({})
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<{
    id: string
    name: string
  } | null>(null)
  const [editingItem, setEditingItem] = useState<ProcurementItem | null>(null)
  const [editingItemIndex, setEditingItemIndex] = useState<number | null>(null)
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [loadingStock, setLoadingStock] = useState<{ [key: number]: boolean }>(
    {}
  )
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null)

  // Map status values to proper labels
  const getStatusLabel = (status: string | undefined): string => {
    if (!status) return 'Pending'
    switch (status.toLowerCase()) {
      case 'pending':
        return 'Pending'
      case 'completed':
        return 'Completed'
      case 'fully_issued':
        return 'Fully Issued'
      default:
        return (
          status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ')
        )
    }
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.keys(showItemDropdown).forEach(key => {
        const index = parseInt(key)
        const ref = dropdownRefs.current[index]
        if (ref && !ref.contains(event.target as Node)) {
          setShowItemDropdown(prev => ({ ...prev, [index]: false }))
        }
      })
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showItemDropdown])

  const [formItems, setFormItems] = useState<ProcurementItem[]>([
    {
      itemCategory: '',
      itemName: '',
      requiredQuantity: 0,
      availableQuantity: 0,
      usedQuantity: 0,
      remainingQuantity: 0,
      blockedQuantity: 0,
      unit: 'pieces',
      notes: ''
    }
  ])

  // All available categories (same as items page)
  const allAvailableCategories = [
    'AC Systems',
    'Ductwork',
    'Fittings',
    'Insulation',
    'Controls',
    'Refrigerants',
    'Equipment',
    'Tools',
    'Hardware'
  ]

  // Fetch categories from inventory table and merge with all available categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        // Fetch inventory items from inventory table to get unique categories
        const response = await api.get('/api/inventory/items')

        let existingCategories: string[] = []
        if (response.data?.success && response.data.data?.items) {
          const items = response.data.data.items
          // Extract unique categories from inventory items
          const categorySet = new Set<string>()
          items.forEach((item: any) => {
            if (item.category) {
              categorySet.add(item.category)
            }
          })
          existingCategories = Array.from(categorySet)
        }

        // Merge with all available categories and remove duplicates
        const allCategories = Array.from(
          new Set([...allAvailableCategories, ...existingCategories])
        )
        setCategories(allCategories.sort())

        // Store inventory items for matching
        if (response.data?.success && response.data.data?.items) {
          const items = response.data.data.items
          setAllInventoryItems(items)
          setInventoryItems(items) // Initially show all
        }
      } catch (error) {
        console.error('Error fetching categories:', error)
        // Fallback to all available categories if API fails
        setCategories(allAvailableCategories.sort())
      }
    }

    fetchCategories()
  }, [])

  // Fetch templates
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoadingTemplates(true)
        const response = await api.get('/api/procurement-templates')
        if (response.data?.success) {
          setTemplates(response.data.data || [])
        }
      } catch (error) {
        console.error('Error fetching templates:', error)
      } finally {
        setLoadingTemplates(false)
      }
    }

    fetchTemplates()
  }, [])

  // Fetch procurement for this project/stage
  const fetchProcurement = useCallback(async () => {
    try {
      setLoading(true)
      const response = await api.get(
        `/api/procurement?projectId=${projectId}&stageId=${stageId}`
      )

      if (response.data?.success && response.data.data?.length > 0) {
        const procurementData = response.data.data[0]
        setProcurement(procurementData)
        // Only hide form if procurement has items, otherwise show form to add items
        if (procurementData.items && procurementData.items.length > 0) {
          setShowForm(false)
        } else {
          setShowForm(true)
        }
      } else {
        // No procurement exists, show form automatically on initial visit
        setShowForm(true)
      }
    } catch (error) {
      console.error('Error fetching procurement:', error)
      // On error, still show form so user can add items
      setShowForm(true)
    } finally {
      setLoading(false)
    }
  }, [projectId, stageId])

  useEffect(() => {
    fetchProcurement()
  }, [fetchProcurement])

  // Auto-populate with recommended items when they become available
  useEffect(() => {
    if (
      recommendedItemIds &&
      recommendedItemIds.length > 0 &&
      inventoryItems.length > 0 &&
      showForm &&
      formItems.length === 1 &&
      !formItems[0].itemName
    ) {
      populateRecommendedItems(recommendedItemIds)
    }
  }, [recommendedItemIds, inventoryItems, showForm])

  // Populate form with recommended items
  const populateRecommendedItems = async (itemIds: string[]) => {
    try {
      const recommendedItems: ProcurementItem[] = []

      for (const itemId of itemIds) {
        const inventoryItem = inventoryItems.find(item => item.id === itemId)
        if (inventoryItem) {
          // Calculate available quantity as quantity - blockQty
          let availableQuantity = Math.max(
            0,
            (inventoryItem.quantity || 0) - (inventoryItem.blockQty || 0)
          )

          // Set blocked quantity based on required quantity (default to requiredQuantity)
          const defaultRequiredQuantity = 1
          const itemBlockedQuantity = defaultRequiredQuantity
          // Note: remainingQuantity is not set here - it's only for display (stock remaining)
          // Backend will calculate procurement remainingQuantity separately

          recommendedItems.push({
            inventoryItemId: inventoryItem.id,
            itemCategory: inventoryItem.category,
            itemName: inventoryItem.name,
            supplierName: inventoryItem.supplier?.name || null,
            requiredQuantity: defaultRequiredQuantity, // Default to 1, user can adjust
            availableQuantity,
            usedQuantity: 0, // Keep for backward compatibility but not used
            remainingQuantity: 0, // Not used in form, backend will calculate
            blockedQuantity: itemBlockedQuantity,
            unit: inventoryItem.unit,
            notes: ''
          })
        }
      }

      if (recommendedItems.length > 0) {
        setFormItems(recommendedItems)
      }
    } catch (error) {
      console.error('Error populating recommended items:', error)
    }
  }

  // Fetch ALL inventory items by category from inventory table (no pagination)
  const fetchItemsByCategory = async (category: string) => {
    if (!category || category === 'all') {
      // Fetch all items using pagination (max 100 per request)
      try {
        let allItems: any[] = []
        let page = 1
        let hasMore = true

        while (hasMore) {
          const response = await api.get(
            `/api/inventory/items?page=${page}&limit=100`
          )

          if (response.data?.success && response.data.data?.items) {
            const items = response.data.data.items
            allItems = [...allItems, ...items]

            // Check if there are more pages
            const pagination = response.data.data.pagination
            hasMore = pagination.hasNext && items.length === 100
            page++
          } else {
            hasMore = false
          }
        }

        setInventoryItems(allItems)
        setAllInventoryItems(allItems)
      } catch (error) {
        console.error('Error fetching all items:', error)
        setInventoryItems(allInventoryItems)
      }
      return
    }

    try {
      // Fetch all items for this category by making multiple requests if needed
      let allItems: any[] = []
      let page = 1
      let hasMore = true

      while (hasMore) {
        const response = await api.get(
          `/api/inventory/items?page=${page}&limit=100&category=${category}`
        )

        if (response.data?.success && response.data.data?.items) {
          const items = response.data.data.items
          allItems = [...allItems, ...items]

          // Check if there are more pages
          const pagination = response.data.data.pagination
          hasMore = pagination.hasNext && items.length === 100
          page++
        } else {
          hasMore = false
        }
      }

      setInventoryItems(allItems)
    } catch (error) {
      console.error('Error fetching items by category:', error)
      // Fallback to filtering from all items
      const filtered = allInventoryItems.filter(
        item => item.category === category
      )
      setInventoryItems(filtered)
    }
  }

  // Update form item
  const updateFormItem = (
    index: number,
    field: keyof ProcurementItem,
    value: any
  ) => {
    const updatedItems = [...formItems]
    updatedItems[index] = { ...updatedItems[index], [field]: value }

    // If category changed, fetch items for that category and reset item name
    if (field === 'itemCategory') {
      updatedItems[index].itemName = ''
      updatedItems[index].inventoryItemId = null
      updatedItems[index].availableQuantity = 0
      updatedItems[index].unit = 'pieces'
      fetchItemsByCategory(value)
    }

    // If item name changed, try to find matching inventory item
    if (field === 'itemName') {
      const item = updatedItems[index]
      if (item.itemCategory && item.itemName) {
        const matchingItem = inventoryItems.find(
          invItem =>
            invItem.category === item.itemCategory &&
            invItem.name === item.itemName
        )

        if (matchingItem) {
          // Save inventory ID and item name together
          updatedItems[index].inventoryItemId = matchingItem.id
          updatedItems[index].itemName = matchingItem.name // Ensure exact name match
          // Use availableQuantity from API if available, otherwise calculate
          updatedItems[index].availableQuantity = matchingItem.availableQuantity !== undefined
            ? matchingItem.availableQuantity
            : Math.max(0, (matchingItem.quantity || 0) - (matchingItem.blockQty || 0))
          updatedItems[index].unit = matchingItem.unit
        } else {
          // If no match found, clear inventoryItemId to indicate manual entry
          updatedItems[index].inventoryItemId = null
        }
      } else if (!item.itemName) {
        // Clear inventoryItemId when item name is cleared
        updatedItems[index].inventoryItemId = null
      }
    }

    setFormItems(updatedItems)
  }

  // Select inventory item and fetch actual quantity from inventory table
  const selectInventoryItem = async (index: number, inventoryItem: any) => {
    // Check if this inventory item is already added in form items (excluding current index)
    const isAlreadyAdded = formItems.some(
      (item, idx) =>
        idx !== index &&
        item.inventoryItemId &&
        item.inventoryItemId === inventoryItem.id
    )

    // Also check if it's already in the procurement items
    const isInProcurement = procurement?.items?.some(
      (item: ProcurementItem) =>
        item.inventoryItemId &&
        item.inventoryItemId === inventoryItem.id &&
        (!editingItem || item.id !== editingItem.id) // Allow if editing the same item
    )

    if (isAlreadyAdded || isInProcurement) {
      toast.error(
        `${inventoryItem.name} is already added to this procurement. Please select a different item.`
      )
      setShowItemDropdown({ ...showItemDropdown, [index]: false })
      setItemDropdownOpen({ ...itemDropdownOpen, [index]: false })
      return
    }

    try {
      // Set loading state for this item
      setLoadingStock(prev => ({ ...prev, [index]: true }))

      // Fetch actual available quantity from inventory table (aggregated by inventoryItemId)
      // The inventoryItem.id here is the inventoryItemId from the grouped inventory items
      // API now provides availableQuantity directly (aggregated sum of quantity - blockQty for all inventory records)
      let actualQuantity = inventoryItem.availableQuantity

      // If availableQuantity is not in the initial response, fetch from API
      if (actualQuantity === undefined || actualQuantity === null) {
        try {
          const inventoryResponse = await api.get(
            `/api/inventory/stock?inventoryItemId=${inventoryItem.id}&page=1&limit=1`
          )

          if (
            inventoryResponse.data?.success &&
            inventoryResponse.data.data?.items?.length > 0
          ) {
            // API now returns availableQuantity directly (aggregated by inventoryItemId)
            actualQuantity = inventoryResponse.data.data.items[0].availableQuantity || 0
          } else {
            // Fallback: calculate from quantity and blockQty
            actualQuantity = Math.max(0, (inventoryItem.quantity || 0) - (inventoryItem.blockQty || 0))
          }
        } catch (error) {
          console.error('Error fetching inventory quantity:', error)
          // Fallback: calculate from quantity and blockQty
          actualQuantity = Math.max(0, (inventoryItem.quantity || 0) - (inventoryItem.blockQty || 0))
        }
      }

      // Ensure availableQuantity is a valid number
      actualQuantity = Math.max(0, actualQuantity || 0)

      const updatedItems = [...formItems]
      updatedItems[index] = {
        ...updatedItems[index],
        inventoryItemId: inventoryItem.id, // This is the inventoryItemId from inventory table
        itemCategory: inventoryItem.category,
        itemName: inventoryItem.name,
        supplierName: inventoryItem.supplier?.name || null,
        availableQuantity: actualQuantity,
        unit: inventoryItem.unit
      }
      // Note: remainingQuantity is not calculated here - it's only for display (stock remaining)
      // Backend will calculate procurement remainingQuantity separately
      setFormItems(updatedItems)
      setShowItemDropdown({ ...showItemDropdown, [index]: false })
      setItemDropdownOpen({ ...itemDropdownOpen, [index]: false })
    } catch (error) {
      console.error('Error fetching inventory quantity:', error)
      // Fallback to item quantity - calculate as quantity - blockQty
      const updatedItems = [...formItems]
      updatedItems[index] = {
        ...updatedItems[index],
        inventoryItemId: inventoryItem.id,
        itemCategory: inventoryItem.category,
        itemName: inventoryItem.name,
        supplierName: inventoryItem.supplier?.name || null,
        availableQuantity: inventoryItem.availableQuantity !== undefined
          ? inventoryItem.availableQuantity
          : Math.max(0, (inventoryItem.quantity || 0) - (inventoryItem.blockQty || 0)),
        unit: inventoryItem.unit
      }
      // Note: remainingQuantity is not calculated here - it's only for display (stock remaining)
      // Backend will calculate procurement remainingQuantity separately
      setFormItems(updatedItems)
      setShowItemDropdown({ ...showItemDropdown, [index]: false })
      setItemDropdownOpen({ ...itemDropdownOpen, [index]: false })
    } finally {
      // Clear loading state for this item
      setLoadingStock(prev => ({ ...prev, [index]: false }))
    }
  }

  // Add more items
  const addMoreItems = () => {
    setFormItems([
      ...formItems,
      {
        itemCategory: '',
        itemName: '',
        requiredQuantity: 0,
        availableQuantity: 0,
        usedQuantity: 0, // Keep for backward compatibility but not used
        remainingQuantity: 0,
        blockedQuantity: 0,
        unit: 'pieces',
        notes: ''
      }
    ])
  }

  // Remove item
  const removeItem = (index: number) => {
    setFormItems(formItems.filter((_, i) => i !== index))
  }

  // Reset form to initial state
  const resetForm = () => {
    setFormItems([
      {
        itemCategory: '',
        itemName: '',
        requiredQuantity: 0,
        availableQuantity: 0,
        usedQuantity: 0, // Keep for backward compatibility but not used
        remainingQuantity: 0,
        blockedQuantity: 0,
        unit: 'pieces',
        notes: ''
      }
    ])
    setEditingItem(null)
    setEditingItemIndex(null)
  }

  // Save procurement
  const handleSaveProcurement = async () => {
    // Validate form items
    const validationErrors: string[] = []

    formItems.forEach((item, index) => {
      if (!item.itemCategory) {
        validationErrors.push(`Item ${index + 1}: Category is required`)
      }
      if (!item.itemName) {
        validationErrors.push(`Item ${index + 1}: Item Name is required`)
      }
      if (
        item.requiredQuantity === undefined ||
        item.requiredQuantity === null
      ) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity is required`
        )
      } else if (isNaN(item.requiredQuantity)) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity must be a valid number`
        )
      } else if (item.requiredQuantity <= 0) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity must be greater than 0`
        )
      }
    })

    if (validationErrors.length > 0) {
      toast.error(validationErrors[0] || 'Please fix validation errors')
      return
    }

    // Filter valid items (all required fields filled and quantity > 0)
    const validItems = formItems.filter(
      item =>
        item.itemCategory &&
        item.itemName &&
        item.requiredQuantity !== undefined &&
        item.requiredQuantity !== null &&
        !isNaN(item.requiredQuantity) &&
        item.requiredQuantity > 0
    )

    if (validItems.length === 0) {
      toast.error(
        'Please add at least one valid item with quantity greater than 0'
      )
      return
    }

    try {
      setSaving(true)

      if (procurement) {
        // If editing a single item, use the update item API
        if (editingItem && editingItem.id) {
          const itemToUpdate = validItems[0] // Should only be one item when editing
          const response = await api.post(
            `/api/procurement/${procurement.id}/items/${editingItem.id}`,
            {
              inventoryItemId: itemToUpdate.inventoryItemId || null,
              itemCategory: itemToUpdate.itemCategory,
              itemName: itemToUpdate.itemName,
              requiredQuantity: itemToUpdate.requiredQuantity,
              blockedQuantity: itemToUpdate.blockedQuantity || 0,
              unit: itemToUpdate.unit,
              notes: itemToUpdate.notes || ''
            }
          )

          if (response.data?.success) {
            resetForm() // Reset form after successful update
            setShowForm(false)
            setEditingItem(null)
            setEditingItemIndex(null)
            toast.success('Procurement item updated successfully')

            // Block quantities only if procurement is not already completed
            if (response.data.data.status !== 'completed') {
              try {
                await api.post(`/api/procurement/${procurement.id}/block`)
              } catch (blockError: any) {
                // Ignore error if procurement is already completed
                if (blockError.response?.data?.error?.includes('completed')) {
                  console.log('Procurement already completed, skipping block')
                } else {
                  console.error('Error blocking quantities:', blockError)
                }
              }
            }

            // Refetch procurement items to ensure UI is up to date
            await fetchProcurement()
          } else {
            toast.error(response.data?.error || 'Failed to update procurement item')
          }
        } else {
          // Adding new items to existing procurement - use add items API
          const response = await api.post(
            `/api/procurement/${procurement.id}/items`,
            {
              items: validItems.map(item => ({
                inventoryItemId: item.inventoryItemId || null,
                itemCategory: item.itemCategory,
                itemName: item.itemName,
                requiredQuantity: item.requiredQuantity,
                blockedQuantity: item.blockedQuantity || 0,
                unit: item.unit,
                notes: item.notes || ''
              }))
            }
          )

          if (response.data?.success) {
            resetForm() // Reset form after successful update
            setShowForm(false)
            toast.success('Procurement items added successfully')

            // Block quantities only if procurement is not already completed
            if (response.data.data.status !== 'completed') {
              try {
                await api.post(`/api/procurement/${procurement.id}/block`)
              } catch (blockError: any) {
                // Ignore error if procurement is already completed
                if (blockError.response?.data?.error?.includes('completed')) {
                  console.log('Procurement already completed, skipping block')
                } else {
                  console.error('Error blocking quantities:', blockError)
                }
              }
            }

            // Refetch procurement items to ensure UI is up to date
            await fetchProcurement()
          } else {
            toast.error(response.data?.error || 'Failed to add procurement items')
          }
        }
      } else {
        // Create new procurement - ensure inventoryItemId and itemName are included
        const response = await api.post('/api/procurement', {
          projectId,
          stageId,
          items: validItems.map(item => ({
            inventoryItemId: item.inventoryItemId || null,
            itemCategory: item.itemCategory,
            itemName: item.itemName,
            requiredQuantity: item.requiredQuantity,
            blockedQuantity: item.blockedQuantity || 0,
            unit: item.unit,
            notes: item.notes || ''
          }))
        })

        if (response.data?.success) {
          resetForm() // Reset form after successful creation
          setShowForm(false)
          toast.success('Procurement created successfully')

          // Block quantities only if procurement is not already completed
          if (response.data.data.status !== 'completed') {
            try {
              await api.post(`/api/procurement/${response.data.data.id}/block`)
            } catch (blockError: any) {
              // Ignore error if procurement is already completed
              if (blockError.response?.data?.error?.includes('completed')) {
                // Procurement was completed during creation, this is expected
                console.log('Procurement already completed, skipping block')
              } else {
                console.error('Error blocking quantities:', blockError)
              }
            }
          }

          // Refetch procurement items to ensure UI is up to date
          await fetchProcurement()
        } else {
          toast.error(response.data?.error || 'Failed to create procurement')
        }
      }
    } catch (error: any) {
      console.error('Error saving procurement:', error)
      toast.error(error.response?.data?.error || 'Failed to save procurement')
    } finally {
      setSaving(false)
    }
  }

  // Save as template
  const handleSaveAsTemplate = async () => {
    if (!templateName.trim()) {
      toast.error('Please enter a template name')
      return
    }

    // Validate form items
    const validationErrors: string[] = []

    formItems.forEach((item, index) => {
      if (!item.itemCategory) {
        validationErrors.push(`Item ${index + 1}: Category is required`)
      }
      if (!item.itemName) {
        validationErrors.push(`Item ${index + 1}: Item Name is required`)
      }
      if (
        item.requiredQuantity === undefined ||
        item.requiredQuantity === null
      ) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity is required`
        )
      } else if (isNaN(item.requiredQuantity)) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity must be a valid number`
        )
      } else if (item.requiredQuantity <= 0) {
        validationErrors.push(
          `Item ${index + 1}: Required Quantity must be greater than 0`
        )
      }
    })

    if (validationErrors.length > 0) {
      toast.error(validationErrors[0] || 'Please fix validation errors')
      return
    }

    // Filter valid items (all required fields filled and quantity > 0)
    const validItems = formItems.filter(
      item =>
        item.itemCategory &&
        item.itemName &&
        item.requiredQuantity !== undefined &&
        item.requiredQuantity !== null &&
        !isNaN(item.requiredQuantity) &&
        item.requiredQuantity > 0
    )

    if (validItems.length === 0) {
      toast.error(
        'Please add at least one valid item with quantity greater than 0'
      )
      return
    }

    try {
      setSavingTemplate(true)

      const response = await api.post('/api/procurement-templates', {
        name: templateName,
        description: templateDescription,
          items: validItems.map(item => ({
            inventoryItemId: item.inventoryItemId || null,
          itemCategory: item.itemCategory,
          itemName: item.itemName,
          defaultQuantity: item.requiredQuantity,
          unit: item.unit,
          notes: item.notes || ''
        }))
      })

      if (response.data?.success) {
        toast.success('Template saved successfully')
        setShowTemplateDialog(false)
        setTemplateName('')
        setTemplateDescription('')
        // Refresh templates list
        try {
          const templatesResponse = await api.get('/api/procurement-templates')
          if (templatesResponse.data?.success) {
            setTemplates(templatesResponse.data.data || [])
            // Select the newly created template
            if (response.data?.data?.id) {
              setSelectedTemplateId(response.data.data.id)
            }
          }
        } catch (refreshError) {
          console.error('Error refreshing templates:', refreshError)
        }
      } else {
        toast.error(response.data?.error || 'Failed to save template')
      }
    } catch (error: any) {
      console.error('Error saving template:', error)
      toast.error(error.response?.data?.error || 'Failed to save template')
    } finally {
      setSavingTemplate(false)
    }
  }

  // Apply template
  const handleApplyTemplate = async (templateId: string) => {
    try {
      setApplyingTemplate(true)
      const response = await api.post(
        `/api/procurement-templates/${templateId}/apply`,
        {
          projectId,
          stageId
        }
      )

      if (response.data?.success) {
        // Refetch procurement to get latest data
        await fetchProcurement()
        
        // Block quantities only if procurement is not already completed
        if (response.data.data && response.data.data.id && response.data.data.status !== 'completed') {
          try {
            await api.post(`/api/procurement/${response.data.data.id}/block`)
          } catch (blockError: any) {
            // Ignore error if procurement is already completed
            if (blockError.response?.data?.error?.includes('completed')) {
              console.log('Procurement already completed, skipping block')
            } else {
              console.error('Error blocking quantities:', blockError)
            }
          }
        }
        
        // Show message with skipped items info if any
        if (response.data.skippedItems && response.data.skippedItems.length > 0) {
          toast.success(response.data.message || 'Template applied successfully', {
            description: `Skipped ${response.data.skippedItems.length} duplicate item(s)`
          })
        } else {
          toast.success(response.data.message || 'Template applied successfully')
        }
      } else {
        toast.error(response.data?.error || 'Failed to apply template')
      }
    } catch (error: any) {
      console.error('Error applying template:', error)
      toast.error(error.response?.data?.error || 'Failed to apply template')
    } finally {
      setApplyingTemplate(false)
    }
  }

  // Show loading state but don't block form rendering if showForm is true
  if (loading && !showForm) {
    return (
      <div className='flex items-center justify-center p-8'>
        <div className='text-muted-foreground'>Loading procurement data...</div>
      </div>
    )
  }

  // Only show items table when procurement exists with items OR when form has valid items
  const displayItems =
    procurement?.items ||
    (showForm
      ? formItems.filter(
        item =>
          item.itemCategory && item.itemName && item.requiredQuantity > 0
      )
      : [])
  const hasItems = displayItems.length > 0

  return (
    <div className='space-y-4'>
      {/* Loading indicators for Procurement Management section */}
      {(loading || loadingTemplates || applyingTemplate) && (
        <div className='flex items-center justify-center gap-2 p-4 bg-muted/50 rounded-lg'>
          <Loader2 className='h-4 w-4 animate-spin text-muted-foreground' />
          <span className='text-sm text-muted-foreground'>
            {applyingTemplate
              ? 'Applying template...'
              : loading && loadingTemplates
                ? 'Loading procurement data and templates...'
                : loading
                  ? 'Loading procurement data...'
                  : 'Loading templates...'}
          </span>
        </div>
      )}
      {/* Template Selection Card - Show when no procurement exists */}
      {!procurement && !loading && !loadingTemplates && (
        <Card>
          <CardHeader>
            <CardTitle>Choose Template or Add Items</CardTitle>
            <CardDescription>
              Select a saved template or add items manually
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className='flex items-center gap-4'>
              {templates.length > 0 && (
                <>
                  <select
                    className='flex h-10 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm'
                    onChange={e => setSelectedTemplateId(e.target.value)}
                    value={selectedTemplateId}
                    disabled={applyingTemplate}
                  >
                    <option value=''>Select a template...</option>
                    {templates.map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name}{' '}
                        {template.description
                          ? `- ${template.description}`
                          : ''}
                      </option>
                    ))}
                  </select>
                  <Button
                    onClick={() => {
                      if (selectedTemplateId) {
                        handleApplyTemplate(selectedTemplateId)
                      } else {
                        toast.error('Please select a template')
                      }
                    }}
                    disabled={!selectedTemplateId || applyingTemplate}
                  >
                    {applyingTemplate ? (
                      <>
                        <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                        Applying...
                      </>
                    ) : (
                      'Apply Template'
                    )}
                  </Button>
                </>
              )}
              {!showForm && (
                <Button variant='outline' onClick={() => setShowForm(true)}>
                  <Plus className='h-4 w-4 mr-2' />
                  Add Items Manually
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      {/* Form - Always show card */}
      <Card>
        <CardHeader>
          <CardTitle>Add Procurement Items</CardTitle>
          <CardDescription>
            Add items to procure for this project stage. Required items will be
            blocked from available stock.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {!showForm && (
            <div className='flex justify-center py-4'>
              <Button onClick={() => setShowForm(true)} variant='outline'>
                <Plus className='h-4 w-4 mr-2' />
                Add Items
              </Button>
            </div>
          )}
          {showForm && (
            <>
              {/* Template Selection - Always visible in form */}
              {templates.length > 0 && (
                <div className='p-4 border rounded-lg bg-muted/50'>
                  <Label className='text-sm font-medium mb-3 block'>
                    Choose from Saved Template
                  </Label>
                  <div className='flex flex-wrap items-end gap-3'>
                    <div className='w-full sm:flex-1'>
                      <select
                        className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                        onChange={e => setSelectedTemplateId(e.target.value)}
                        value={selectedTemplateId}
                      >
                        <option value=''>Select a template...</option>
                        {templates.map(template => (
                          <option key={template.id} value={template.id}>
                            {template.name}{' '}
                            {template.description
                              ? `- ${template.description}`
                              : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button
                      onClick={() => {
                        if (selectedTemplateId) {
                          handleApplyTemplate(selectedTemplateId)
                        } else {
                          toast.error('Please select a template')
                        }
                      }}
                      disabled={!selectedTemplateId}
                      variant='outline'
                      className='h-10'
                    >
                      Apply Template
                    </Button>
                  </div>
                </div>
              )}
              <div className='overflow-x-auto'>
                <Table>
                  {formItems.map((item, index) => (
                    <TableBody key={index}>
                      <TableRow className='border-0 border-t'>
                        <TableCell className='align-top'>
                          <div className='min-w-40'>
                            <Label className='mb-2 block text-sm'>
                              Category <span className='text-red-500'>*</span>
                            </Label>
                            <select
                              value={item.itemCategory}
                              onChange={e =>
                                updateFormItem(
                                  index,
                                  'itemCategory',
                                  e.target.value
                                )
                              }
                              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                            >
                              <option value=''>Select category</option>
                              {categories.map(cat => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                        </TableCell>
                        <TableCell className='align-top'>
                          <div className='min-w-40'>
                            <Label className='mb-2 block text-sm'>
                              Inventory Item{' '}
                              <span className='text-red-500'>*</span>
                            </Label>
                            <InventoryCombobox
                              value={item.itemName}
                              onChange={(val) => {
                                updateFormItem(index, 'itemName', val)
                              }}
                              onSelectItem={(invItem) => {
                                selectInventoryItem(index, invItem)
                              }}
                              items={inventoryItems.filter(invItem => {
                                const categoryMatch = item.itemCategory === 'all' || invItem.category === item.itemCategory
                                const isAlreadyInForm = formItems.some(
                                  (formItem, idx) => idx !== index && formItem.inventoryItemId && formItem.inventoryItemId === invItem.id
                                )
                                const isInProcurement = procurement?.items?.some(
                                  (procItem: ProcurementItem) =>
                                    procItem.inventoryItemId &&
                                    procItem.inventoryItemId === invItem.id &&
                                    (editingItem ? procItem.id !== editingItem.id : true)
                                )
                                return categoryMatch && !isAlreadyInForm && !isInProcurement
                              })}
                              loading={loadingStock[index] || false}
                              placeholder={!item.itemCategory ? 'Select category first' : 'Search or type item name'}
                            />
                           
                          </div>
                        </TableCell>
                        <TableCell className='align-top'>
                          <div className='min-w-28'>
                            <Label className='mb-2 block flex items-center gap-1.5 text-sm'>
                              Available Qty
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Available Qty In Inventory stock (Actual Available Qty + Your Blocked Qty in this procurement)</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </Label>
                            <Input
                              value={item.availableQuantity || 0}
                              disabled
                              className='h-10 bg-muted max-w-24'
                              placeholder='Select item to see quantity'
                            />
                          </div>
                        </TableCell>
                        <TableCell className='align-top'>
                          {/* Row 2: Required Qty, Remaining Qty (2-2 layout) */}
                          <div className='min-w-32'>
                            <Label className='mb-2 block flex items-center gap-1.5 text-sm'>
                              Required Qty{' '}
                              <span className='text-red-500'>*</span>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Required Qty In Project</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </Label>
                             <Input
                               type='number'
                               min='0'
                               step='1'
                               max={999999}
                               value={
                                 item.requiredQuantity === 0
                                   ? ''
                                   : item.requiredQuantity || ''
                               }
                               onChange={e => {
                                 const value = e.target.value
                                 // Limit to 6 digits
                                 if (value.length > 6) {
                                   return
                                 }
                                 // Allow empty string for clearing the field
                                 if (value === '') {
                                   updateFormItem(index, 'requiredQuantity', 0)
                                 } else {
                                   const numValue = parseFloat(value)
                                   // Only update if it's a valid number (including 0)
                                   if (!isNaN(numValue)) {
                                     updateFormItem(
                                       index,
                                       'requiredQuantity',
                                       numValue
                                     )
                                     // If blockedQuantity exceeds new requiredQuantity, adjust it
                                     // But only if user has already set a blockedQuantity value
                                     if (item.blockedQuantity > numValue) {
                                       updateFormItem(
                                         index,
                                         'blockedQuantity',
                                         numValue
                                       )
                                       toast.warning(
                                         `Blocked Qty adjusted to ${numValue} as it cannot exceed Required Qty.`
                                       )
                                     }
                                   }
                                 }
                               }}
                               placeholder='Quantity'
                               className='h-10 max-w-24'
                             />
                          </div>
                        </TableCell>
                        <TableCell className='align-top'>
                          <div className='min-w-32'>
                            <Label className='mb-2 block flex items-center gap-1.5 text-sm'>
                              Block Quantity
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Blocked Qty for Project</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </Label>
                            <Input
                              type='number'
                              min='0'
                              max={item.requiredQuantity || 0}
                              step='1'
                              value={
                                item.blockedQuantity === 0
                                  ? ''
                                  : item.blockedQuantity || ''
                              }
                              onChange={e => {
                                const value = e.target.value
                                // Limit to 6 digits
                                if (value.length > 6) {
                                  return
                                }
                                // Allow empty string for clearing the field
                                if (value === '') {
                                  updateFormItem(index, 'blockedQuantity', 0)
                                } else {
                                  const numValue = parseFloat(value)
                                  // Only update if it's a valid number (including 0)
                                  if (!isNaN(numValue) && numValue >= 0) {
                                    const maxAllowed = item.requiredQuantity || 0
                                    
                                    // Clamp value to not exceed requiredQuantity
                                    const clampedValue = Math.min(
                                      numValue,
                                      maxAllowed
                                    )
                                    updateFormItem(
                                      index,
                                      'blockedQuantity',
                                      clampedValue
                                    )
                                    // Show warning if user tried to enter more than allowed
                                    if (numValue > maxAllowed) {
                                      toast.warning(
                                        `Blocked Qty cannot exceed Required Qty (${maxAllowed}). Value set to ${clampedValue}.`
                                      )
                                    }
                                  }
                                }
                              }}
                              onBlur={e => {
                                const value = parseFloat(e.target.value)
                                const maxAllowed = item.requiredQuantity || 0

                                if (!isNaN(value)) {
                                  if (value < 0) {
                                    updateFormItem(
                                      index,
                                      'blockedQuantity',
                                      0
                                    )
                                    toast.warning(
                                      `Blocked Qty cannot be less than 0. Value set to 0.`
                                    )
                                  } else if (value > maxAllowed) {
                                    updateFormItem(
                                      index,
                                      'blockedQuantity',
                                      maxAllowed
                                    )
                                    toast.warning(
                                      `Blocked Qty cannot exceed Required Qty (${maxAllowed}). Value set to ${maxAllowed}.`
                                    )
                                  }
                                }
                              }}
                              placeholder='Quantity'
                              className='h-10 max-w-24'
                            />
                            <div className='text-xs text-muted-foreground mt-1'>
                              Max: {item.requiredQuantity || 0} (Required Qty)
                            </div>
                          </div>
                        </TableCell>
                        {/* Actual Block qty field - HIDDEN */}
                        {/* <TableCell className='align-top'>
                          <div className='min-w-36'>
                            <Label className='mb-2 block flex items-center gap-1.5 text-sm'>
                              Actual Block qty
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Actual Blocked qty from Inventory</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </Label>
                            <Input
                              value={item.actualBlockedQty || item.blockedQuantity || 0}
                              disabled
                              className='h-10 bg-muted max-w-24'
                              placeholder='Auto-calculated'
                              title='Shows actual blocked quantity from inventory'
                            />
                          </div>
                        </TableCell> */}
                        <TableCell className='align-top'>
                          <div className='min-w-32'>
                            <Label className='mb-2 block flex items-center gap-1.5 text-sm'>
                              Remaining Qty
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Remaining Qty Inventory</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </Label>
                            <Input
                              value={
                                (item.availableQuantity || 0) -
                                (item.requiredQuantity || 0)
                              }
                              disabled
                              className='h-10 bg-muted max-w-24'
                              placeholder='Auto-calculated'
                              title='Shows remaining inventory after blocking quantity'
                            />
                          </div>
                        </TableCell>
                        <TableCell className='align-top'>
                          {/* Row 3: Unit, Delete button */}
                          <div className='min-w-24'>
                            <Label className='mb-2 block text-sm'>Unit</Label>
                            <Input value={item.unit} disabled className='h-10' />
                          </div>
                        </TableCell>
                        <TableCell className=''>
                          <div className='min-w-16'>
                            {formItems.length > 1 && (
                              <Button
                                variant='ghost'
                                size='icon'
                                onClick={() => removeItem(index)}
                                className='text-destructive h-10 w-10'
                              >
                                <Trash2 className='h-4 w-4' />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      <TableRow className='border-0'>
                        <TableCell colSpan={9}>
                          <div>
                            <Label className='mb-2 block text-sm'>Notes (Optional)</Label>
                            <Textarea
                              value={item.notes || ''}
                              onChange={e =>
                                updateFormItem(index, 'notes', e.target.value)
                              }
                              placeholder='Add notes...'
                              rows={2}
                              className='resize-none'
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  ))}
                </Table>
              </div>

              <div className='flex flex-wrap gap-3 justify-end pt-2'>
                {!editingItem && (
                  <Button onClick={addMoreItems} variant='outline'>
                    <Plus className='h-4 w-4 mr-2' />
                    Add More Items
                  </Button>
                )}
                {/* Only show Cancel button when there are existing procurement items */}
                {procurement?.items && procurement.items.length > 0 && (
                  <Button
                    onClick={() => {
                      setShowForm(false)
                      resetForm() // Reset form to initial state
                    }}
                    variant='outline'
                  >
                    <X className='h-4 w-4 mr-2' />
                    Cancel
                  </Button>
                )}
                <Button onClick={handleSaveProcurement} disabled={saving}>
                  <Save className='h-4 w-4 mr-2' />
                  {saving ? 'Saving...' : 'Save Procurement'}
                </Button>
                <Button
                  onClick={() => setShowTemplateDialog(true)}
                  variant='outline'
                >
                  <FileText className='h-4 w-4 mr-2' />
                  Save as Template
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Items Table */}
      {hasItems && (
        <Card>
          <CardHeader>
            <div className='flex flex-wrap items-center justify-between'>
              <div>
                <CardTitle className='mb-2'>Procurement Items</CardTitle>
                <CardDescription>
                  Status:{' '}
                  <Badge
                    variant={
                      procurement?.status === 'completed'
                        ? 'default'
                        : 'secondary'
                    }
                  >
                    {getStatusLabel(procurement?.status)}
                  </Badge>
                </CardDescription>
              </div>
              {!showForm && (
                <Button onClick={() => setShowForm(true)} variant='outline'>
                  <Plus className='h-4 w-4 mr-2' />
                  Add Items
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className='whitespace-nowrap'>Inventory Item</TableHead>
                    <TableHead className='w-32'>Recommended</TableHead>
                    <TableHead className='whitespace-nowrap min-w-36'>
                      <div className='flex items-center gap-1.5'>
                        Required Qty
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Required Qty In Project</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      <div className='flex items-center gap-1.5'>
                        Available Qty
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                            <p>Available Qty In Inventory stock (Actual Available Qty + Your Blocked Qty in this procurement)</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      <div className='flex items-center gap-1.5'>
                        Issue Qty
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Quantity Issued from Stock Out</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead>
                    <TableHead className='whitespace-nowrap'>
                      <div className='flex items-center gap-1.5'>
                        Block Quantity
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Blocked Qty for Project</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead>
                    {/* Actual Blocked qty column - HIDDEN */}
                    {/* <TableHead className='whitespace-nowrap min-w-36'>
                      <div className='flex items-center gap-1.5'>
                        Actual Blocked qty
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Actual Blocked qty (used in project)</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead> */}
                    <TableHead className='whitespace-nowrap min-w-32'>
                      <div className='flex items-center gap-1.5'>
                        Remaining Qty
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className='h-3.5 w-3.5 text-muted-foreground ' />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Remaining Qty = Required - (Blocked + Issued)</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayItems.map((item, index) => {
                    // For display: show procurement remainingQuantity from backend
                    // remainingQuantity = requiredQuantity - (blockedQuantity + quantityIssued)
                    // This shows how many more items need to be blocked/assigned
                    // Calculate if not provided by backend
                    const quantityIssued = item.quantityIssued || 0
                    const blockedQty = item.blockedQuantity || 0
                    const remainingQty =
                      item.remainingQuantity !== undefined
                        ? item.remainingQuantity
                        : item.requiredQuantity - (blockedQty + quantityIssued)
                    const isShortage = remainingQty < 0
                    return (
                      <TableRow key={item.id || index}>
                        <TableCell>{item.itemCategory}</TableCell>
                        <TableCell>
                          <div className='flex items-center gap-2'>
                            <span>
                              {item.itemName}
                              {item.supplierName && (
                                <span className='text-muted-foreground'>
                                  {' '}({item.supplierName})
                                </span>
                              )}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.inventoryItemId &&
                            recommendedItemIds?.includes(item.inventoryItemId) ? (
                            <Badge
                              variant='outline'
                              className='text-xs bg-yellow-50 text-yellow-700 border-yellow-300'
                            >
                              Recommended
                            </Badge>
                          ) : (
                            <span className='text-muted-foreground text-sm'>
                              -
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{item.requiredQuantity}</TableCell>
                        <TableCell>{item.availableQuantity}</TableCell>
                        <TableCell>
                          {quantityIssued > 0 ? (
                            <span className='font-medium'>{quantityIssued}</span>
                          ) : (
                            <span className='text-muted-foreground'>0</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className='font-medium'>{blockedQty}</span>
                        </TableCell>
                        <TableCell>
                          <span
                            className={
                              isShortage ? 'text-red-600 font-semibold' : ''
                            }
                          >
                            {remainingQty}
                          </span>
                        </TableCell>
                        <TableCell>{item.unit}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === 'fully_issued' ||
                                item.status === 'completed'
                                ? 'default'
                                : 'secondary'
                            }
                          >
                            {getStatusLabel(item.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {procurement && item.id ? (
                            <div className='flex gap-2'>
                              <Button
                                variant='ghost'
                                size='icon'
                                onClick={() => {
                                  setEditingItem(item)
                                  setEditingItemIndex(index)
                                  setShowForm(true)
                                  // Populate form with item data
                                  setFormItems([
                                    {
                                      id: item.id,
                                      inventoryItemId: item.inventoryItemId || null,
                                      itemCategory: item.itemCategory || '',
                                      itemName: item.itemName || '',
                                      requiredQuantity: item.requiredQuantity || 0,
                                      availableQuantity: item.availableQuantity || 0,
                                      usedQuantity: item.usedQuantity || 0, // Keep for backward compatibility
                                      remainingQuantity: item.remainingQuantity || 0,
                                      blockedQuantity: item.blockedQuantity || 0,
                                      unit: item.unit || 'pieces',
                                      notes: item.notes || '',
                                      status: item.status || 'pending',
                                      supplierName: item.supplierName || null
                                    }
                                  ])
                                }}
                                className='text-blue-600 hover:text-blue-700'
                              >
                                <Edit className='h-4 w-4' />
                              </Button>
                              <Button
                                variant='ghost'
                                size='icon'
                                onClick={() => {
                                  setItemToDelete({
                                    id: item.id!,
                                    name: item.itemName
                                  })
                                  setDeleteConfirmOpen(true)
                                }}
                                className='text-destructive'
                                disabled={deletingItemId === item.id}
                              >
                                {deletingItemId === item.id ? (
                                  <Loader2 className='h-4 w-4 animate-spin' />
                                ) : (
                                  <Trash2 className='h-4 w-4' />
                                )}
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant='ghost'
                              size='icon'
                              onClick={() => removeItem(index)}
                              className='text-destructive'
                            >
                              <Trash2 className='h-4 w-4' />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Save Template Dialog */}
      <Dialog open={showTemplateDialog} onOpenChange={setShowTemplateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Save the current procurement items as a reusable template.
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4 py-4'>
            <div>
              <Label>Template Name *</Label>
              <Input
                value={templateName}
                onChange={e => setTemplateName(e.target.value)}
                placeholder='Enter template name'
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={templateDescription}
                onChange={e => setTemplateDescription(e.target.value)}
                placeholder='Enter template description (optional)'
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setShowTemplateDialog(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveAsTemplate} disabled={savingTemplate}>
              {savingTemplate ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Procurement Item</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{itemToDelete?.name}"? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!itemToDelete || !procurement) return
                setDeletingItemId(itemToDelete.id)
                try {
                  const response = await api.post(
                    `/api/procurement/${procurement.id}/items/${itemToDelete.id}/delete`
                  )
                  if (response.data?.success) {
                    // Refetch procurement after deletion
                    await fetchProcurement()
                    toast.success('Item deleted successfully')
                    setDeleteConfirmOpen(false)
                    setItemToDelete(null)
                  } else {
                    toast.error('Failed to delete item')
                  }
                } catch (error: any) {
                  console.error('Error deleting item:', error)
                  toast.error(
                    error.response?.data?.error || 'Failed to delete item'
                  )
                } finally {
                  setDeletingItemId(null)
                }
              }}
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
              disabled={deletingItemId !== null}
            >
              {deletingItemId === itemToDelete?.id ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

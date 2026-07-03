"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Package,
  CheckCircle,
  AlertCircle,
  X,
} from "lucide-react"
import api from "@/lib/axios"

interface InventoryItem {
  id: string
  name: string
  description?: string
  category: string
  sku?: string
  brand?: string
  model?: string
  unit: string
  quantity: number
  unitPrice?: number
  supplier?: {
    id: string
    name: string
  }
}

interface ProjectInventoryItem {
  id: string
  quantity: number
  unit: string
  unitPrice?: number
  totalPrice?: number
  notes?: string
  status: string
  inventoryItem: InventoryItem
  stage?: {
    id: string
    title: string
    name: string
  }
  addedBy: {
    id: string
    firstName: string
    lastName: string
  }
  createdAt: string
}

interface InventoryManagementProps {
  projectId: string
  stageId?: string
  stageName?: string
  recommendedItemIds?: string[] // IDs of recommended inventory items from System Type Recommendation
}

export function InventoryManagement({ projectId, stageId, stageName, recommendedItemIds }: InventoryManagementProps) {
  const { formatCurrency, formatDate } = useFormatting()
  const [availableItems, setAvailableItems] = useState<InventoryItem[]>([])
  const [projectItems, setProjectItems] = useState<ProjectInventoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [isSelectItemsDialogOpen, setIsSelectItemsDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [selectedItems, setSelectedItems] = useState<{ item: InventoryItem, quantity: number, unit: string, notes: string }[]>([])
  const [quantityErrors, setQuantityErrors] = useState<{ [itemId: string]: string }>({})
  const [editingItem, setEditingItem] = useState<ProjectInventoryItem | null>(null)
  const [isAddingItems, setIsAddingItems] = useState(false)
  const [formData, setFormData] = useState({
    quantity: 1,
    unit: "",
    unitPrice: 0,
    notes: "",
  })

  const categories = [
    "Ductwork",
    "Equipment",
    "Controls",
    "Insulation",
    "Tools",
    "Safety",
    "Electrical",
    "Other"
  ]

  const statusOptions = [
    { value: "selected", label: "Selected", color: "bg-blue-100 text-blue-800" },
    { value: "installed", label: "Installed", color: "bg-green-100 text-green-800" },
    { value: "returned", label: "Returned", color: "bg-gray-100 text-gray-800" },
  ]

  const fetchAvailableItems = async () => {
    try {
      setLoading(true)
      const response = await api.get(`/api/inventory/available?search=${searchTerm}&category=${categoryFilter}`)
      if (response.status === 200 && response.data?.success) {
        let items = response.data.data as InventoryItem[]
        
        // Get IDs of items already added to the project
        const projectItemIds = projectItems.map(pItem => pItem.inventoryItem.id)
        
        // Filter out items that are already in the project
        items = items.filter(item => !projectItemIds.includes(item.id))
        
        setAvailableItems(items)
      }
    } catch (error) {
      console.error("Error fetching available items:", error)
      toast.error("Failed to fetch available inventory items")
    } finally {
      setLoading(false)
    }
  }

  const fetchProjectItems = async () => {
    try {
      const response = await api.get(`/api/projects/${projectId}/inventory`)
      if (response.status === 200 && response.data?.success) {
        setProjectItems(response.data.data)
      }
    } catch (error) {
      console.error("Error fetching project items:", error)
      toast.error("Failed to fetch project inventory items")
    }
  }

  useEffect(() => {
    fetchProjectItems()
  }, [projectId])

  useEffect(() => {
    // Re-fetch available items when search, filter, recommended items, or project items change
    fetchAvailableItems()
  }, [searchTerm, categoryFilter, recommendedItemIds, projectItems])

  const handleSelectItem = (item: InventoryItem) => {
    const existingIndex = selectedItems.findIndex(selected => selected.item.id === item.id)
    if (existingIndex >= 0) {
      // Update existing selection
      const updated = [...selectedItems]
      updated[existingIndex] = {
        ...updated[existingIndex],
        quantity: Math.min(updated[existingIndex].quantity + 1, item.quantity)
      }
      setSelectedItems(updated)
    } else {
      // Add new selection
      setSelectedItems([...selectedItems, {
        item,
        quantity: 1,
        unit: item.unit,
        notes: ""
      }])
    }
    // Clear any existing error for this item
    setQuantityErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[item.id]
      return newErrors
    })
  }

  const handleRemoveSelectedItem = (itemId: string) => {
    setSelectedItems(selectedItems.filter(selected => selected.item.id !== itemId))
    // Clear error for removed item
    setQuantityErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[itemId]
      return newErrors
    })
  }

  const handleUpdateSelectedItem = (itemId: string, field: string, value: any) => {
    if (field === 'quantity') {
      const selectedItem = selectedItems.find(selected => selected.item.id === itemId)
      if (selectedItem) {
        const quantity = parseInt(value) || 1
        const availableStock = selectedItem.item.quantity

        // Validate quantity
        if (quantity < 1) {
          setQuantityErrors(prev => ({
            ...prev,
            [itemId]: "Quantity must be at least 1"
          }))
          return
        }

        if (quantity > availableStock) {
          setQuantityErrors(prev => ({
            ...prev,
            [itemId]: `Quantity cannot exceed available stock (${availableStock})`
          }))
          return
        }

        // Clear error if validation passes
        setQuantityErrors(prev => {
          const newErrors = { ...prev }
          delete newErrors[itemId]
          return newErrors
        })
      }
    }

    setSelectedItems(selectedItems.map(selected =>
      selected.item.id === itemId
        ? { ...selected, [field]: value }
        : selected
    ))
  }

  const handleEditItem = (item: ProjectInventoryItem) => {
    setEditingItem(item)
    setFormData({
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice || 0,
      notes: item.notes || "",
    })
    setIsEditDialogOpen(true)
  }

  const handleSaveSelectedItems = async () => {
    if (selectedItems.length === 0) {
      toast.error("No items selected - Please select at least one item to add")
      return
    }

    // Check for validation errors
    const hasErrors = Object.keys(quantityErrors).length > 0
    if (hasErrors) {
      toast.error("Validation Error - Please fix quantity validation errors before saving")
      return
    }

    setIsAddingItems(true)

    try {
      // Add all selected items
      const promises = selectedItems.map(selected =>
        api.post(`/api/projects/${projectId}/inventory`, {
          inventoryItemId: selected.item.id,
          quantity: selected.quantity,
          unit: selected.unit,
          unitPrice: selected.item.unitPrice || 0, // Use master record price
          notes: selected.notes,
          stageId: stageId,
        })
      )

      const responses = await Promise.all(promises)
      const allSuccessful = responses.every(response => response.status === 200 && response.data?.success)

      if (allSuccessful) {
        toast.success(`${selectedItems.length} item(s) added to project successfully`)
        fetchProjectItems()
        setIsSelectItemsDialogOpen(false)
        setSelectedItems([])
      } else {
        toast.error("Some items failed to add. Please try again.")
      }
    } catch (error) {
      console.error("Error adding items to project:", error)
      toast.error("Failed to add items to project")
    } finally {
      setIsAddingItems(false)
    }
  }

  const handleUpdateItem = async () => {
    if (!editingItem) return

    try {
      const response = await api.post(`/api/projects/${projectId}/inventory/${editingItem.id}`, {
        action: 'update',
        quantity: formData.quantity,
        unit: formData.unit,
        unitPrice: formData.unitPrice,
        notes: formData.notes,
        status: editingItem.status,
      })

      if (response.status === 200 && response.data?.success) {
        toast.success("Item updated successfully")
        fetchProjectItems()
        setIsEditDialogOpen(false)
        setEditingItem(null)
      } else {
        toast.error(response.data?.message || "Failed to update item")
      }
    } catch (error) {
      console.error("Error updating item:", error)
      toast.error("Failed to update item")
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    try {
      const response = await api.post(`/api/projects/${projectId}/inventory/${itemId}`, {
        action: 'delete'
      })
      if (response.status === 200 && response.data?.success) {
        toast.success("Item removed from project successfully")
        fetchProjectItems()
      } else {
        toast.error(response.data?.message || "Failed to remove item")
      }
    } catch (error) {
      console.error("Error removing item:", error)
      toast.error("Failed to remove item")
    }
  }

  const getStatusBadge = (status: string) => {
    const statusOption = statusOptions.find(opt => opt.value === status)
    return (
      <Badge className={statusOption?.color || "bg-gray-100 text-gray-800"}>
        {statusOption?.label || status}
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Select Items Button */}
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Select Inventory Items</h3>
            <p className="text-muted-foreground mb-4">
              Choose items from your inventory to add to this project
            </p>
            <Button onClick={() => setIsSelectItemsDialogOpen(true)} size="lg">
              <Plus className="h-4 w-4 mr-2" />
              Select Items
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Project Items */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Project Inventory Items
            {stageName && (
              <Badge variant="outline" className="ml-2">
                {stageName}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Items selected for this project
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added By</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projectItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {item.inventoryItem.name}
                          {recommendedItemIds && recommendedItemIds.length > 0 && recommendedItemIds.includes(item.inventoryItem.id) && (
                            <Badge variant="default">Recommended</Badge>
                          )}
                        </div>
                        {item.inventoryItem.description && (
                          <div className="text-sm text-muted-foreground">
                            {item.inventoryItem.description}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-xs text-blue-600">
                            Note: {item.notes}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.quantity} {item.unit}
                    </TableCell>
                    <TableCell>
                      {item.unitPrice ? formatCurrency(item.unitPrice) : "-"}
                    </TableCell>
                    <TableCell>
                      {item.totalPrice ? formatCurrency(item.totalPrice) : "-"}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(item.status)}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {item.addedBy.firstName} {item.addedBy.lastName}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(new Date(item.createdAt))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEditItem(item)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {projectItems.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <CheckCircle className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No items selected</h3>
              <p>Add items from the available inventory above.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Select Items Dialog */}
      <Dialog open={isSelectItemsDialogOpen} onOpenChange={setIsSelectItemsDialogOpen}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-auto scrollbar-thin">
          <DialogHeader>
            <DialogTitle>Select Inventory Items</DialogTitle>
            <DialogDescription>
              {recommendedItemIds && recommendedItemIds.length > 0
                ? "Choose items from your inventory. Recommended items are marked with a badge."
                : "Choose items from your inventory to add to this project"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 overflow-hidden">
            {/* Search and Filter */}
            <div className="flex gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-48 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            {/* Available Items Table */}
            <div className="border rounded-md max-h-96 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {availableItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No items available
                      </TableCell>
                    </TableRow>
                  ) : (
                    availableItems.map((item) => {
                      const isRecommended = recommendedItemIds && recommendedItemIds.length > 0 && recommendedItemIds.includes(item.id)
                      
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.name}</div>
                              {item.description && (
                                <div className="text-sm text-muted-foreground">
                                  {item.description}
                                </div>
                              )}
                              {item.sku && (
                                <div className="text-xs text-muted-foreground">
                                  SKU: {item.sku}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.category}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {item.quantity > 0 ? (
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-red-600" />
                              )}
                              <span>{item.quantity} {item.unit}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {item.unitPrice ? formatCurrency(item.unitPrice) : "-"}
                          </TableCell>
                          <TableCell>
                            {isRecommended && (
                              <Badge variant="default" className="w-fit">Recommended</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              onClick={() => handleSelectItem(item)}
                              disabled={item.quantity === 0 || isAddingItems}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Select
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Selected Items */}
            {selectedItems.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium">Selected Items ({selectedItems.length})</h4>
                <div className="border rounded-md max-h-48 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>Unit Price</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedItems.map((selected) => (
                        <TableRow key={selected.item.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{selected.item.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {selected.item.category}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                type="number"
                                min="1"
                                max={selected.item.quantity}
                                value={selected.quantity}
                                onChange={(e) => handleUpdateSelectedItem(selected.item.id, 'quantity', parseInt(e.target.value) || 1)}
                                className={`w-20 ${quantityErrors[selected.item.id] ? 'border-red-500' : ''}`}
                                disabled={isAddingItems}
                              />
                              {quantityErrors[selected.item.id] && (
                                <p className="text-xs text-red-500">{quantityErrors[selected.item.id]}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              step="0.01"
                              value={selected.item.unitPrice || 0}
                              className="w-24 bg-muted cursor-not-allowed"
                              disabled={true}
                              readOnly
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              placeholder="Notes..."
                              value={selected.notes}
                              onChange={(e) => handleUpdateSelectedItem(selected.item.id, 'notes', e.target.value)}
                              className="w-32"
                              disabled={isAddingItems}
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRemoveSelectedItem(selected.item.id)}
                              disabled={isAddingItems}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsSelectItemsDialogOpen(false)
                setSelectedItems([])
              }}
              disabled={isAddingItems}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveSelectedItems}
              disabled={selectedItems.length === 0 || isAddingItems || Object.keys(quantityErrors).length > 0}
            >
              {isAddingItems ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Adding Items...
                </>
              ) : (
                `Add ${selectedItems.length} Item(s)`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project Item</DialogTitle>
            <DialogDescription>
              Update details for {editingItem?.inventoryItem.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-quantity">Quantity <span className="text-red-500">*</span></Label>
                <Input
                  id="edit-quantity"
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label htmlFor="edit-unit">Unit</Label>
                <Input
                  id="edit-unit"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="edit-unitPrice">Unit Price ({formatCurrency(0).replace(/[\d.,]/g, '')})</Label>
              <Input
                id="edit-unitPrice"
                type="number"
                step="0.01"
                value={formData.unitPrice}
                readOnly
                disabled
                className="bg-muted cursor-not-allowed"
              />
            </div>
            <div>
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea
                id="edit-notes"
                placeholder="Optional notes about this item..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateItem}>Update Item</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

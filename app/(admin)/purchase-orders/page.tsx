'use client'

import React, { useState, useEffect } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { PageInfoTooltip } from '@/components/page-info-tooltip'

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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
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
  Search,
  Plus,
  MoreHorizontal,
  Edit,
  Eye,
  Trash2,
  ShoppingCart,
  X,
  Calendar,
  Copy,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  Download,
  Mail,
  ChevronsUpDown,
  Check,
  Building2,
  Phone,
  MapPin,
  ExternalLink,
  Tag,
  CreditCard,
  StickyNote
} from 'lucide-react'
import {
  purchaseOrderService,
  type PurchaseOrder,
  type CreatePurchaseOrderData,
  type PurchaseOrderFilters
} from '@/lib/services/purchase-order.service'
import { LoadingSkeleton } from '@/components/ui/loading-skeleton'
import { useDebounce } from '@/hooks/use-debounce'
import { useFeatureLimits } from '@/hooks/use-feature-limits'
import { FeatureModule } from '@/lib/enums/feature-module'
import { UpgradeModal } from '@/components/upgrade-modal'
import api from '@/lib/axios'
import { CURRENCIES } from '@/lib/constants/preferences'
import { usePreferences } from '@/lib/contexts/preferences-context'
import { DatePicker } from '@/components/ui/date-picker'

const strToDate = (s: string) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => {
  if (!d) return ""
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

import Link from 'next/link'
import { ScrollableTable } from '@/components/ui/scrollable-table'

// Types for suppliers and items (these would come from their respective services)
interface Supplier {
  id: string
  name: string
  contactPerson: string
  email: string
}

interface Item {
  id: string
  name: string
  unit: string
  unitPrice?: number
  specifications?: string
}

const getInitialPurchaseOrderFormData = () => ({
  supplierId: '',
  orderNumber: '',
  orderDate: '',
  expectedDeliveryDate: '',
  status: 'draft' as const,
  currency: '',
  notes: '',
  items: [{ itemId: '', quantity: 1, unitPrice: undefined as number | undefined, specifications: '' }]
})

export default function PurchaseOrdersPage() {
  const { formatDate } = useFormatting()
  const { preferences } = usePreferences()

  // Format an amount using a specific currency code (PO-level priority, settings fallback)
  const formatAmountWithCurrency = (amount: number, currencyCode?: string | null) => {
    const code = currencyCode || preferences?.currency || 'USD'
    const curr = CURRENCIES.find(c => c.value === code)
    const symbol = curr?.symbol || '$'
    const locale = code === 'INR' ? 'en-IN' : 'en-US'
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [tableLoading, setTableLoading] = useState(false)
  const isInitialLoadRef = React.useRef(true)
  const filterChangeRef = React.useRef(false)
  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 500)
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Sorting states
  const [sortField, setSortField] = useState<keyof PurchaseOrder | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [supplierDetail, setSupplierDetail] = useState<{
    open: boolean
    loading: boolean
    error: string | null
    data: any | null
  }>({ open: false, loading: false, error: null, data: null })
  const [isDeleting, setIsDeleting] = useState(false)

  // Selected purchase order
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null)

  // Form state
  const [formData, setFormData] = useState<{
    supplierId: string
    orderNumber: string
    orderDate: string
    expectedDeliveryDate: string
    status:
    | 'draft'
    | 'delivered'
    | 'cancelled'
    | 'partially_received'
    currency: string
    notes: string
    items: Array<{
      itemId: string
      quantity: number
      unitPrice: number | undefined
      specifications: string
    }>
  }>(getInitialPurchaseOrderFormData())

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dateValidationError, setDateValidationError] = useState<string>('')
  const [itemDropdownOpen, setItemDropdownOpen] = useState<Record<number, boolean>>({})
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false)

  // Tax config state
  const [taxConfig, setTaxConfig] = useState<any>(null)
  const [taxRate, setTaxRate] = useState<number | undefined>(undefined)

  // Loading states
  const [isCreatingPO, setIsCreatingPO] = useState(false)
  const [isUpdatingPO, setIsUpdatingPO] = useState(false)

  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    showUpgradeModal,
    loading: limitsLoading
  } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  // Date validation function
  const validateDates = (orderDate: string, expectedDeliveryDate: string) => {
    if (orderDate && expectedDeliveryDate) {
      const order = new Date(orderDate)
      const delivery = new Date(expectedDeliveryDate)

      if (delivery < order) {
        setDateValidationError(
          'Expected delivery date must be greater than or equal to order date'
        )
        return false
      }
    }
    setDateValidationError('')
    return true
  }

  // Handle form data changes with date validation
  const handleFormDataChange = (field: string, value: string) => {
    const newFormData = { ...formData, [field]: value }
    setFormData(newFormData)

    // Clear field-specific error
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' })
    }

    // Validate dates when either date field changes
    if (field === 'orderDate' || field === 'expectedDeliveryDate') {
      validateDates(newFormData.orderDate, newFormData.expectedDeliveryDate)
    }
  }

  // Fetch data
  const fetchPurchaseOrders = async (page = currentPage, limit = 20, isInitial = false) => {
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

      const filters: PurchaseOrderFilters = {
        page,
        limit,
        search: debouncedSearch || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy: sortField === 'orderNumber' ? 'orderNumber' :
          sortField === 'orderDate' ? 'orderDate' :
            sortField === 'totalAmount' ? 'totalAmount' :
              sortField === 'status' ? 'status' : 'orderDate',
        sortOrder: sortField ? sortDirection : 'desc'
      }

      const response: any = await purchaseOrderService.getPurchaseOrders(
        filters
      )

      if (response.success) {
        setPurchaseOrders(response.data.data.purchaseOrders)
        setTotalPages(response.data.data.pagination.totalPages)
      } else {
        toast.error(
          response.message ||
          response.error ||
          'Failed to fetch purchase orders'
        )
      }
    } catch (error) {
      console.error('Fetch purchase orders error:', error)
      toast.error('Failed to fetch purchase orders')
    } finally {
      setLoading(false)
      setTableLoading(false)
    }
  }

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/api/suppliers?status=active&limit=10000')
      const data = response.data
      if (data.success) {
        setSuppliers(data.data.suppliers)
      }
    } catch (error) {
      console.error('Fetch suppliers error:', error)
    }
  }

  const fetchItems = async () => {
    try {
      const response = await api.get('/api/inventory-items?status=active&limit=500&sortBy=name&sortOrder=asc')
      const data = response.data
      if (data.success) {
        const normalized = (data.data.items || []).map((it: any) => ({
          id: it.id,
          name: it.name,
          unit: it.unit,
          unitPrice:
            typeof it.unitPrice === 'number'
              ? it.unitPrice
              : Number(it.unitPrice) || 0,
          specifications: it.specifications || ''
        }))
        setItems(normalized)
      }
    } catch (error) {
      console.error('Fetch items error:', error)
    }
  }

  // Load purchase orders when filters or sorting change (reset to page 1)
  useEffect(() => {
    if (isInitialLoadRef.current) {
      fetchPurchaseOrders(1, 20, true)
    } else {
      // Mark that this is a filter change, not a pagination change
      filterChangeRef.current = true
      // Reset to page 1 when filters or sorting change
      setCurrentPage(1)
      // Fetch with page 1 directly
      fetchPurchaseOrders(1, 20, false)
    }
  }, [debouncedSearch, statusFilter, dateFrom, dateTo, sortField, sortDirection])

  // Handle pagination changes separately (only when page number changes, not filters)
  useEffect(() => {
    if (!isInitialLoadRef.current && currentPage > 0 && !filterChangeRef.current) {
      fetchPurchaseOrders(currentPage, 20, false)
    }
    // Reset the filter change flag after handling
    filterChangeRef.current = false
  }, [currentPage])

  // Clear filters
  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setDateFrom('')
    setDateTo('')
    setCurrentPage(1)
  }

  const getActiveFiltersCount = () => {
    let count = 0
    if (searchTerm) count++
    if (statusFilter !== 'all') count++
    if (dateFrom) count++
    if (dateTo) count++
    return count
  }

  // Sorting functions - triggers API call with new sort params
  const handleSort = (field: keyof PurchaseOrder) => {
    const newDirection = sortField === field && sortDirection === 'asc' ? 'desc' : 'asc'
    setSortField(field)
    setSortDirection(newDirection)
    // Reset to page 1 when sorting changes
    if (currentPage !== 1) {
      setCurrentPage(1)
    }
  }

  // Sort purchase orders
  const sortedPurchaseOrders = React.useMemo(() => {
    if (!sortField) return purchaseOrders

    return [...purchaseOrders].sort((a, b) => {
      let aValue: any = a[sortField]
      let bValue: any = b[sortField]

      // Handle different data types
      if (sortField === 'totalAmount') {
        aValue = aValue || 0
        bValue = bValue || 0
      } else if (
        sortField === 'orderDate' ||
        sortField === 'expectedDeliveryDate' ||
        sortField === 'createdAt' ||
        sortField === 'updatedAt'
      ) {
        aValue = aValue ? new Date(aValue).getTime() : 0
        bValue = bValue ? new Date(bValue).getTime() : 0
      } else if (sortField === 'supplier') {
        aValue = a.supplier?.name || ''
        bValue = b.supplier?.name || ''
      } else {
        // String fields
        aValue = (aValue || '').toString().toLowerCase()
        bValue = (bValue || '').toString().toLowerCase()
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [purchaseOrders, sortField, sortDirection])

  useEffect(() => {
    fetchSuppliers()
    fetchItems()
    api.get('/api/company/tax-config', { suppressErrorToast: true } as any).then((res: any) => {
      if (res?.data?.success && res.data.data) {
        setTaxConfig(res.data.data)
        const defaultRate = res.data.data.taxRateDefault ? Number(res.data.data.taxRateDefault) : undefined
        setTaxRate(defaultRate)
      }
    }).catch(() => {})
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.supplierId) {
      newErrors.supplierId = 'Please select a supplier'
    }

    if (!formData.orderNumber.trim()) {
      newErrors.orderNumber = 'Order number is required'
    }

    if (!formData.orderDate) {
      newErrors.orderDate = 'Order date is required'
    }

    // Validate date relationship
    if (!validateDates(formData.orderDate, formData.expectedDeliveryDate)) {
      newErrors.expectedDeliveryDate = dateValidationError
    }

    if (formData.items.length === 0) {
      newErrors.items = 'At least one item is required'
    }

    formData.items.forEach((item, index) => {
      if (!item.itemId) {
        newErrors[`item-${index}`] = 'Please select an item'
      }
      if (item.quantity <= 0) {
        newErrors[`quantity-${index}`] = 'Quantity must be greater than 0'
      }
      // Validate unit price: must be defined, greater than 0, finite, and not NaN
      if (
        !item.unitPrice ||
        item.unitPrice <= 0 ||
        isNaN(item.unitPrice) ||
        !isFinite(item.unitPrice)
      ) {
        newErrors[`unitPrice-${index}`] = 'Unit price must be greater than 0'
      }
    })

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const resetForm = () => {
    setFormData(getInitialPurchaseOrderFormData())
    setErrors({})
    setDateValidationError('')
    setItemDropdownOpen({})
    setSupplierDropdownOpen(false)
    setTaxRate(taxConfig?.taxRateDefault ? Number(taxConfig.taxRateDefault) : undefined)
  }

  // Clear item-specific errors when item is updated
  const updateItemWithErrorClear = (
    index: number,
    field: string,
    value: any
  ) => {
    const errorKey =
      field === 'itemId'
        ? `item-${index}`
        : field === 'quantity'
          ? `quantity-${index}`
          : `unitPrice-${index}`
    if (errors[errorKey]) {
      const newErrors = { ...errors }
      delete newErrors[errorKey]
      setErrors(newErrors)
    }
    updateItem(index, field, value)
  }

  const handleAddPO = async () => {
    if (!(await canCreate(FeatureModule.PURCHASE_ORDERS))) {
      setShowUpgradeModalState(true)
      return
    }

    if (!validateForm()) {
      return
    }

    setIsCreatingPO(true)
    try {
      const effectiveCurrency = formData.currency || preferences?.currency || 'INR'
      const poIsIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase()) && effectiveCurrency === "INR"
      const subtotal = formData.items.reduce((sum, item) => sum + item.quantity * (item.unitPrice ?? 0), 0)
      const computedTaxAmount = (poIsIndia && taxRate) ? Math.round(subtotal * (taxRate / 100) * 100) / 100 : 0

      const poData: CreatePurchaseOrderData = {
        ...formData,
        currency: effectiveCurrency,
        taxRate: (poIsIndia && taxRate) ? taxRate : undefined,
        taxAmount: computedTaxAmount > 0 ? computedTaxAmount : undefined,
        items: formData.items.map(item => ({
          itemId: item.itemId,
          quantity: item.quantity,
          unitPrice: item.unitPrice ?? 0,
          totalPrice: item.quantity * (item.unitPrice ?? 0),
          specifications: item.specifications
        }))
      }

      const response: any = await purchaseOrderService.createPurchaseOrder(
        poData
      )

      if (response.success) {
        setPurchaseOrders([response.data.data, ...purchaseOrders])
        resetForm()
        setIsAddDialogOpen(false)
        toast.success(response.message || 'Purchase order created successfully')
      } else {
        toast.error(
          response.message ||
          response.error ||
          'Failed to create purchase order'
        )
      }
    } catch (error) {
      console.error('Add PO error:', error)
      toast.error('Failed to create purchase order')
    } finally {
      setIsCreatingPO(false)
    }
  }

  const openSupplierDetail = async (supplierId: string) => {
    setSupplierDetail({ open: true, loading: true, error: null, data: null })
    try {
      const res: any = await api.get(`/api/suppliers/${supplierId}`)
      const data = res?.data
      if (data?.success && data?.data) {
        setSupplierDetail({ open: true, loading: false, error: null, data: data.data })
      } else {
        setSupplierDetail({
          open: true,
          loading: false,
          error: data?.error || "Failed to load supplier",
          data: null,
        })
      }
    } catch (error: any) {
      setSupplierDetail({
        open: true,
        loading: false,
        error: error?.response?.data?.error || "Failed to load supplier",
        data: null,
      })
    }
  }

  const handleViewPO = async (po: PurchaseOrder) => {
    try {
      const response: any = await purchaseOrderService.getPurchaseOrderById(
        po.id
      )
      if (response.success) {
        setSelectedPO(response.data.data)
        setIsViewDialogOpen(true)
      } else {
        toast.error(
          response.message ||
          response.error ||
          'Failed to fetch purchase order details'
        )
      }
    } catch (error) {
      console.error('View PO error:', error)
      toast.error('Failed to fetch purchase order details')
    }
  }

  const handleEditPO = (po: PurchaseOrder) => {
    // Check if purchase order can be edited
    if (po.status === 'partially_received' || po.status === 'delivered' || po.status === 'cancelled') {
      toast.error('This purchase order cannot be edited because it has been partially delivered, delivered, or cancelled.', {
        duration: 5000,
      })
      return
    }

    setSelectedPO(po)
    setFormData({
      supplierId: po.supplier.id,
      orderNumber: po.orderNumber,
      orderDate: po.orderDate.split('T')[0],
      expectedDeliveryDate: po.expectedDeliveryDate
        ? po.expectedDeliveryDate.split('T')[0]
        : '',
      status: po.status as any,
      currency: po.currency || preferences?.currency || 'INR',
      notes: po.notes || '',
      items: po.items.map(item => ({
        itemId: item.item.id,
        quantity: item.quantity,
        unitPrice: item.unitPrice ?? undefined,
        specifications: item.specifications || ''
      }))
    })
    setErrors({})
    setDateValidationError('')
    setIsEditDialogOpen(true)
  }

  const handleUpdatePO = async () => {
    if (!selectedPO) return

    setIsUpdatingPO(true)
    try {
      const response: any = await purchaseOrderService.updatePurchaseOrder(
        selectedPO.id,
        {
          status: formData.status,
          expectedDeliveryDate: formData.expectedDeliveryDate,
          notes: formData.notes
        }
      )

      if (response.success) {
        setPurchaseOrders(
          purchaseOrders.map(po =>
            po.id === selectedPO.id ? response.data.data : po
          )
        )
        setIsEditDialogOpen(false)
        setSelectedPO(null)
        resetForm()
        toast.success(response.message || 'Purchase order updated successfully')
      } else {
        toast.error(
          response.message ||
          response.error ||
          'Failed to update purchase order'
        )
      }
    } catch (error) {
      console.error('Update PO error:', error)
      toast.error('Failed to update purchase order')
    } finally {
      setIsUpdatingPO(false)
    }
  }

  const handleDeletePO = (po: PurchaseOrder) => {
    if (isDeleting) return // Prevent opening dialog if already deleting

    // Check if purchase order can be deleted
    if (po.status === 'partially_received' || po.status === 'delivered') {
      toast.error('This purchase order cannot be deleted because it has been partially delivered or delivered.', {
        duration: 5000,
      })
      return
    }

    setSelectedPO(po)
    setIsDeleteDialogOpen(true)
  }

  const handleDownloadPDF = async (po: PurchaseOrder) => {
    // Check if PDF can be downloaded (not allowed for cancelled orders)
    if (po.status === 'cancelled') {
      toast.error('PDF cannot be downloaded for cancelled purchase orders.', {
        duration: 5000,
      })
      return
    }

    try {
      const response = await fetch(
        `/api/purchase-orders/${po.id}/download-pdf`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        toast.error(errorData.error || 'Failed to download PDF')
        return
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `purchase-order-${po.orderNumber}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('PDF downloaded successfully')
    } catch (error) {
      console.error('Download PDF error:', error)
      toast.error('Failed to download PDF')
    }
  }

  const handleSendEmail = async (po: PurchaseOrder) => {
    // Check if email can be sent (not allowed for delivered or cancelled orders)
    if (po.status === 'delivered' || po.status === 'cancelled') {
      toast.error('Email cannot be sent for delivered or cancelled purchase orders.', {
        duration: 5000,
      })
      return
    }

    try {
      toast.loading('Sending email...')
      const response = await fetch(`/api/purchase-orders/${po.id}/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        toast.dismiss()
        toast.error(data.error || 'Failed to send email')
        return
      }

      toast.dismiss()
      toast.success(data.message || 'Email sent successfully')

      // Refresh purchase orders to update status if it changed
      fetchPurchaseOrders()
    } catch (error) {
      console.error('Send email error:', error)
      toast.dismiss()
      toast.error('Failed to send email')
    }
  }

  const handleConfirmDelete = async () => {
    if (!selectedPO) return

    try {
      setIsDeleting(true)
      const response: any = await purchaseOrderService.deletePurchaseOrder(
        selectedPO.id
      )

      if (response.success) {
        setPurchaseOrders(purchaseOrders.filter(po => po.id !== selectedPO.id))
        setIsDeleteDialogOpen(false)
        setSelectedPO(null)
        toast.success(response.message || 'Purchase order deleted successfully')
      } else {
        toast.error(response.message || 'Failed to delete purchase order')
      }
    } catch (error) {
      console.error('Delete PO error:', error)
      toast.error('Failed to delete purchase order')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDuplicatePO = async (po: PurchaseOrder) => {
    try {
      const response: any = await purchaseOrderService.duplicatePurchaseOrder(
        po.id
      )

      if (response.success) {
        setPurchaseOrders([response.data.data, ...purchaseOrders])
        toast.success(
          response.message || 'Purchase order duplicated successfully'
        )
      } else {
        toast.error(
          response.message ||
          response.error ||
          'Failed to duplicate purchase order'
        )
      }
    } catch (error) {
      console.error('Duplicate PO error:', error)
      toast.error('Failed to duplicate purchase order')
    }
  }

  // Handle create purchase order button click with limit check
  const handleCreatePurchaseOrderClick = async () => {
    if (!(await canCreate(FeatureModule.PURCHASE_ORDERS))) {
      setShowUpgradeModalState(true)
      return
    }
    // Pre-generate a local order number for UX (server will ensure uniqueness)
    const y = new Date().getFullYear()
    const m = String(new Date().getMonth() + 1).padStart(2, '0')
    const d = String(new Date().getDate()).padStart(2, '0')
    const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    const localOrderNumber = `PO-${y}${m}${d}-${rand}`
    setSelectedPO(null)
    setIsEditDialogOpen(false)
    setIsUpdatingPO(false)
    setErrors({})
    setDateValidationError('')
    setItemDropdownOpen({})
    setFormData({
      ...getInitialPurchaseOrderFormData(),
      orderNumber: localOrderNumber,
      currency: ''
    })
    setIsAddDialogOpen(true)
  }

  const addItem = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        { itemId: '', quantity: 1, unitPrice: undefined, specifications: '' }
      ]
    })
  }

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    })
  }

  const updateItem = (index: number, field: string, value: any) => {
    const updatedItems = [...formData.items]

    if (field === 'itemId') {
      const selected = items.find(it => it.id === value)
      // Use item's unitPrice if it exists and is valid (> 0), otherwise leave undefined for user input
      const unitPrice: number | undefined =
        selected?.unitPrice && selected.unitPrice > 0
          ? selected.unitPrice
          : undefined
      updatedItems[index] = {
        ...updatedItems[index],
        itemId: value,
        unitPrice,
        specifications: selected?.specifications || ''
      }
    } else if (field === 'quantity') {
      const qty = Math.max(1, Number.parseInt(String(value)) || 1)
      updatedItems[index] = { ...updatedItems[index], quantity: qty }
    } else if (field === 'unitPrice') {
      // Allow undefined for empty values, otherwise use the number value
      const unitPrice: number | undefined =
        value === '' || value === null || value === undefined
          ? undefined
          : Number(value) || undefined
      updatedItems[index] = { ...updatedItems[index], [field]: unitPrice }
    } else {
      updatedItems[index] = { ...updatedItems[index], [field]: value }
    }

    setFormData({ ...formData, items: updatedItems })
  }

  const getStatusColor = (status: string) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      sent: 'bg-blue-100 text-blue-800',
      confirmed: 'bg-yellow-100 text-yellow-800',
      partially_received: 'bg-orange-100 text-orange-800',
      delivered: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800'
    }
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800'
  }

  const getTotalAmount = () => {
    return formData.items.reduce((sum, item) => {
      const quantity = Number(item.quantity) || 0
      const unitPrice = Number(item.unitPrice) || 0
      return sum + quantity * unitPrice
    }, 0)
  }

  const effectiveCurrency = formData.currency || preferences?.currency || 'INR'
  const poIsIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase()) && effectiveCurrency === "INR"
  const poSubtotal = getTotalAmount()
  const poTaxAmount = (poIsIndia && taxRate) ? Math.round(poSubtotal * (taxRate / 100) * 100) / 100 : 0
  const poGrandTotal = poSubtotal + poTaxAmount

  return (
    <div className='space-y-6'>
      <div className='flex justify-between items-center flex-wrap gap-2'>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className='text-3xl font-bold tracking-tight'>Purchase Orders</h1>
            <PageInfoTooltip pageKey='procurement' />
          </div>
          <p className='text-muted-foreground'>
            Manage your purchase orders and supplier procurement.
          </p>
        </div>
        <div className='flex gap-2'>
          <Button onClick={handleCreatePurchaseOrderClick}>
            <Plus className='mr-2 h-4 w-4' />
            Add Purchase Order
          </Button>
        </div>
      </div>

      <Card>
        {/* <CardHeader>
          <CardTitle>Purchase Orders</CardTitle>
          <CardDescription>Track and manage all your purchase orders</CardDescription>
        </CardHeader> */}
        <CardContent>
          <div className='flex flex-col gap-4 mb-6 mt-6'>
            <div className='flex gap-4'>
              <div className='flex-1'>
                <div className='relative'>
                  <Search className='absolute left-2 top-2.5 h-4 w-4 text-muted-foreground' />
                  <Input
                    placeholder='Search by order number or supplier...'
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className='pl-8'
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className='w-44'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>All Statuses</SelectItem>
                  <SelectItem value='draft'>Draft</SelectItem>
                  <SelectItem value='sent'>Sent</SelectItem>
                  <SelectItem value='partially_received'>Partially Delivered</SelectItem>
                  <SelectItem value='delivered'>Delivered</SelectItem>
                  <SelectItem value='cancelled'>Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <div className='flex items-center gap-2'>
                <DatePicker
                  value={dateFrom ? new Date(dateFrom + 'T12:00:00') : undefined}
                  onChange={date => setDateFrom(date ? date.toISOString().split('T')[0] : '')}
                  disabled={dateTo ? (date) => {
                    const toDate = new Date(dateTo + 'T12:00:00');
                    return date > toDate;
                  } : undefined}
                  buttonClassName='h-10 w-40 text-sm'
                  fullWidth={false}
                />
                <span className='text-muted-foreground text-sm'>to</span>
                <DatePicker
                  value={dateTo ? new Date(dateTo + 'T12:00:00') : undefined}
                  onChange={date => setDateTo(date ? date.toISOString().split('T')[0] : '')}
                  disabled={dateFrom ? (date) => {
                    const fromDate = new Date(dateFrom + 'T12:00:00');
                    return date < fromDate;
                  } : undefined}
                  buttonClassName='h-10 w-40 text-sm'
                  fullWidth={false}
                />
              </div>
              {getActiveFiltersCount() > 0 && (
                <Button variant='outline' onClick={clearFilters}>
                  <X className='mr-2 h-4 w-4' />
                  Clear Filters ({getActiveFiltersCount()})
                </Button>
              )}
            </div>

            {/* Active Filters Display */}
            {(searchTerm || statusFilter !== 'all' || dateFrom || dateTo) && (
              <div className='flex flex-wrap gap-2'>
                {searchTerm && (
                  <Badge variant='secondary' className='flex items-center gap-1'>
                    Search: {searchTerm}
                    <X className='h-3 w-3 cursor-pointer' onClick={() => setSearchTerm('')} />
                  </Badge>
                )}
                {statusFilter !== 'all' && (
                  <Badge variant='secondary' className='flex items-center gap-1'>
                    Status: {statusFilter}
                    <X className='h-3 w-3 cursor-pointer' onClick={() => setStatusFilter('all')} />
                  </Badge>
                )}
                {dateFrom && (
                  <Badge variant='secondary' className='flex items-center gap-1'>
                    From: {dateFrom}
                    <X className='h-3 w-3 cursor-pointer' onClick={() => setDateFrom('')} />
                  </Badge>
                )}
                {dateTo && (
                  <Badge variant='secondary' className='flex items-center gap-1'>
                    To: {dateTo}
                    <X className='h-3 w-3 cursor-pointer' onClick={() => setDateTo('')} />
                  </Badge>
                )}
              </div>
            )}
          </div>

          <ScrollableTable>
            <Table className='min-w-[900px]'>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('orderNumber')}
                  >
                    <div className='flex items-center gap-2'>
                      Order Details
                      {sortField === 'orderNumber' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('supplier')}
                  >
                    <div className='flex items-center gap-2'>
                      Supplier
                      {sortField === 'supplier' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('status')}
                  >
                    <div className='flex items-center gap-2'>
                      Status
                      {sortField === 'status' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead>Email Status</TableHead>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('orderDate')}
                  >
                    <div className='flex items-center gap-2'>
                      Order Date
                      {sortField === 'orderDate' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('expectedDeliveryDate')}
                  >
                    <div className='flex items-center gap-2'>
                      Expected Delivery
                      {sortField === 'expectedDeliveryDate' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className='cursor-pointer hover:bg-muted/50'
                    onClick={() => handleSort('totalAmount')}
                  >
                    <div className='flex items-center gap-2'>
                      Total Amount
                      {sortField === 'totalAmount' ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className='h-4 w-4' />
                        ) : (
                          <ArrowDown className='h-4 w-4' />
                        )
                      ) : (
                        <ArrowUpDown className='h-4 w-4 opacity-50' />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className='w-[70px]'>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableLoading || loading) ? (
                  // Show skeleton rows while loading
                  Array.from({ length: 5 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-32"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-40"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-20"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-20"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-24"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-20"></div></TableCell>
                      <TableCell><div className="h-4 bg-muted animate-pulse rounded w-8"></div></TableCell>
                    </TableRow>
                  ))
                ) : (
                  sortedPurchaseOrders.map(po => (
                    <TableRow key={po.id}>
                      <TableCell>
                        <div>
                          <div className='font-medium'>{po.orderNumber}</div>
                          <div className='text-sm text-muted-foreground'>
                            {po.items.length} items
                          </div>
                          {/* <div className="text-xs text-muted-foreground">ID: {po.id}</div> */}
                        </div>
                      </TableCell>
                      <TableCell>
                        <button
                          type='button'
                          onClick={() => openSupplierDetail(po.supplier.id)}
                          className='text-left group'
                          title={`View ${po.supplier.name} details`}
                        >
                          <div className='font-medium text-blue-600 group-hover:text-blue-800 group-hover:underline inline-flex items-center gap-1'>
                            {po.supplier.name}
                            <ExternalLink className='h-3 w-3 opacity-60' />
                          </div>
                          <div className='text-sm text-muted-foreground'>
                            {po.supplier.contactPerson}
                          </div>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(po.status)}>
                          {po?.status === 'partially_received' ? 'Partially Delivered'
                            : po?.status === 'draft' ? 'Draft'
                            : po?.status === 'sent' ? 'Sent'
                            : po?.status === 'confirmed' ? 'Confirmed'
                            : po?.status === 'delivered' ? 'Delivered'
                            : po?.status === 'cancelled' ? 'Cancelled'
                            : String(po.status).charAt(0).toUpperCase() + String(po.status).slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {(po as any).emailSentAt ? (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400 flex items-center gap-1 w-fit">
                            <Mail className="h-3 w-3" />
                            Sent
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-500 dark:bg-muted dark:text-muted-foreground flex items-center gap-1 w-fit">
                           -
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className='flex items-center gap-1 text-sm'>
                          <Calendar className='h-3 w-3' />
                          {formatDate(new Date(po.orderDate))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {po.expectedDeliveryDate ? (
                          <div className='flex items-center gap-1 text-sm'>
                            <Calendar className='h-3 w-3' />
                            {formatDate(new Date(po.expectedDeliveryDate))}
                          </div>
                        ) : (
                          <span className='text-muted-foreground'>Not set</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className='flex items-center gap-1 font-medium'>
                          {formatAmountWithCurrency(Number(po.totalAmount || 0) + Number((po as any).taxAmount || 0), (po as any).currency)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant='ghost' className='h-8 w-8 p-0'>
                              <MoreHorizontal className='h-4 w-4' />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align='end'>
                            <DropdownMenuItem onClick={() => handleViewPO(po)}>
                              <Eye className='mr-2 h-4 w-4' />
                              View Details
                            </DropdownMenuItem>
                            {po.status !== 'partially_received' && po.status !== 'delivered' && po.status !== 'cancelled' && (
                              <DropdownMenuItem onClick={() => handleEditPO(po)}>
                                <Edit className='mr-2 h-4 w-4' />
                                Edit Order
                              </DropdownMenuItem>
                            )}
                            {po.status !== 'cancelled' && (
                              <DropdownMenuItem onClick={() => handleDuplicatePO(po)}>
                                <Copy className='mr-2 h-4 w-4' />
                                Duplicate
                              </DropdownMenuItem>
                            )}
                            {po.status !== 'cancelled' && (
                              <DropdownMenuItem onClick={() => handleDownloadPDF(po)}>
                                <Download className='mr-2 h-4 w-4' />
                                Download PDF
                              </DropdownMenuItem>
                            )}
                            {po.status !== 'delivered' && po.status !== 'cancelled' && (
                              <DropdownMenuItem onClick={() => handleSendEmail(po)}>
                                <Mail className='mr-2 h-4 w-4' />
                                Send Email
                              </DropdownMenuItem>
                            )}
                            {po.status !== 'partially_received' && po.status !== 'delivered' && (
                              <DropdownMenuItem
                                className='text-red-600'
                                onClick={() => handleDeletePO(po)}
                                disabled={isDeleting}
                              >
                                <Trash2 className='mr-2 h-4 w-4' />
                                {isDeleting ? 'Deleting...' : 'Delete'}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollableTable>

          {!tableLoading && !loading && purchaseOrders.length === 0 && (
            <div className='text-center py-8 text-muted-foreground'>
              <ShoppingCart className='mx-auto h-12 w-12 mb-4 opacity-50' />
              <h3 className='text-lg font-medium mb-2'>
                No purchase orders found
              </h3>
              <p>
                Try adjusting your search criteria or create a new purchase
                order.
              </p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className='flex items-center justify-between mt-4'>
              <div className='text-sm text-muted-foreground'>
                Page {currentPage} of {totalPages}
              </div>
              <div className='flex gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setCurrentPage(currentPage - 1)}
                  disabled={currentPage === 1 || tableLoading}
                >
                  Previous
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={currentPage === totalPages || tableLoading}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Purchase Order Dialog */}
      <Dialog
        open={isAddDialogOpen}
        onOpenChange={(open: any) => {
          setIsAddDialogOpen(open)
          if (!open) {
            setIsCreatingPO(false)
            resetForm()
          } else {
            // Pre-fill currency from settings default
            setFormData(prev => ({
              ...prev,
              currency: prev.currency || preferences?.currency || 'INR'
            }))
            setErrors({})
            setDateValidationError('')
          }
        }}
      >
        <DialogContent className='max-w-4xl max-h-[90vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Add Purchase Order</DialogTitle>
            <DialogDescription>
              Add a new purchase order for your supplier.
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-6 py-4'>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <div className='space-y-2'>
                <Label htmlFor='supplier'>
                  Supplier <span className='text-red-500'>*</span>
                </Label>
                <Popover open={supplierDropdownOpen} onOpenChange={setSupplierDropdownOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant='outline'
                      role='combobox'
                      className={`w-full justify-between h-10 font-normal ${errors.supplierId ? 'border-red-500' : ''}`}
                    >
                      <span className='truncate'>
                        {formData.supplierId
                          ? (() => {
                              const s = suppliers.find(s => s.id === formData.supplierId)
                              return s ? `${s.name} - ${s.contactPerson}` : 'Select supplier'
                            })()
                          : 'Select supplier'}
                      </span>
                      <ChevronsUpDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className='w-[var(--radix-popover-trigger-width)] p-0' align='start'>
                    <Command>
                      <CommandInput placeholder='Search supplier...' />
                      <CommandList>
                        <CommandEmpty>No supplier found.</CommandEmpty>
                        <CommandGroup>
                          {suppliers.map(supplier => (
                            <CommandItem
                              key={supplier.id}
                              value={`${supplier.name} ${supplier.contactPerson}`}
                              onSelect={() => {
                                setFormData({ ...formData, supplierId: supplier.id })
                                if (errors.supplierId) setErrors({ ...errors, supplierId: '' })
                                setSupplierDropdownOpen(false)
                              }}
                            >
                              <Check className={`mr-2 h-4 w-4 ${formData.supplierId === supplier.id ? 'opacity-100' : 'opacity-0'}`} />
                              {supplier.name} - {supplier.contactPerson}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {errors.supplierId && (
                  <p className='text-sm text-red-500'>{errors.supplierId}</p>
                )}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='orderNumber'>
                  Order Number <span className='text-red-500'>*</span>
                </Label>
                <Input
                  id='orderNumber'
                  value={formData.orderNumber}
                  onChange={e => {
                    setFormData({ ...formData, orderNumber: e.target.value })
                    if (errors.orderNumber) {
                      setErrors({ ...errors, orderNumber: '' })
                    }
                  }}
                  placeholder='PO-001'
                  className={errors.orderNumber ? 'border-red-500' : ''}
                />
                {errors.orderNumber && (
                  <p className='text-sm text-red-500'>{errors.orderNumber}</p>
                )}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='orderDate'>
                  Order Date <span className='text-red-500'>*</span>
                </Label>
                <DatePicker
                  value={strToDate(formData.orderDate)}
                  onChange={(d) => handleFormDataChange('orderDate', dateToStr(d))}
                  className={errors.orderDate ? 'border-red-500' : ''}
                />
                {errors.orderDate && (
                  <p className='text-sm text-red-500'>{errors.orderDate}</p>
                )}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='expectedDeliveryDate'>
                  Expected Delivery Date
                </Label>
                <DatePicker
                  value={strToDate(formData.expectedDeliveryDate)}
                  onChange={(d) => handleFormDataChange('expectedDeliveryDate', dateToStr(d))}
                  disabled={(date) => {
                    const start = formData.orderDate ? new Date(formData.orderDate + "T00:00:00") : new Date();
                    start.setHours(0, 0, 0, 0);
                    return date < start;
                  }}
                  className={
                    errors.expectedDeliveryDate ? 'border-red-500' : ''
                  }
                />
                {errors.expectedDeliveryDate && (
                  <p className='text-sm text-red-500'>
                    {errors.expectedDeliveryDate}
                  </p>
                )}
                {dateValidationError && !errors.expectedDeliveryDate && (
                  <p className='text-sm text-red-500'>{dateValidationError}</p>
                )}
              </div>

              <div className='space-y-2'>
                <Label htmlFor='currency'>Currency</Label>
                <Select
                  value={formData.currency || preferences?.currency || 'INR'}
                  onValueChange={val => setFormData({ ...formData, currency: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.code} ({c.symbol}) — {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {poIsIndia && (
                <div className='space-y-2'>
                  <Label htmlFor='taxRate'>Tax Rate (GST) %</Label>
                  <Input
                    id='taxRate'
                    type='number'
                    min='0'
                    max='100'
                    step='0.01'
                    value={taxRate !== undefined && taxRate !== null ? taxRate : ''}
                    onChange={e => {
                      const val = e.target.value
                      setTaxRate(val === '' ? undefined : Number(val))
                    }}
                    placeholder='e.g. 18'
                  />
                </div>
              )}

            </div>

            <div className='space-y-2'>
              <Label htmlFor='notes'>Notes</Label>
              <Textarea
                id='notes'
                value={formData.notes}
                onChange={e =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                placeholder='Additional notes for this purchase order...'
                rows={3}
              />
            </div>

            <div className='space-y-4'>
              <div className='flex items-center justify-between'>
                <Label className='text-lg font-medium'>
                  Items <span className='text-red-500'>*</span>
                </Label>
                <Button
                  type='button'
                  onClick={addItem}
                  variant='outline'
                  size='sm'
                >
                  <Plus className='h-4 w-4 mr-2' />
                  Add Item
                </Button>
              </div>

              {formData.items.map((item, index) => (
                <div
                  key={index}
                  className='grid grid-cols-6  lg:grid-cols-12 gap-4 p-4 border rounded-lg'
                >
                  <div className='col-span-3 flex flex-col'>
                    <Label className='mb-2'>Item</Label>
                    <Popover
                      open={itemDropdownOpen[index] || false}
                      onOpenChange={(open) =>
                        setItemDropdownOpen((prev) => ({ ...prev, [index]: open }))
                      }
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant='outline'
                          role='combobox'
                          className={`w-full justify-between h-10 ${errors[`item-${index}`]
                              ? 'border-red-500'
                              : ''
                            }`}
                        >
                          <span className='truncate'>
                            {item.itemId
                              ? items.find((i) => i.id === item.itemId)?.name
                                ? `${items.find((i) => i.id === item.itemId)?.name} (${items.find((i) => i.id === item.itemId)?.unit})`
                                : 'Select item'
                              : 'Select item'}
                          </span>
                          <ChevronsUpDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className='w-[var(--radix-popover-trigger-width)] p-0' align='start'>
                        <Command>
                          <CommandInput placeholder='Search items...' />
                          <CommandList>
                            <CommandEmpty>No items found.</CommandEmpty>
                            <CommandGroup>
                              {items.map((availableItem) => {
                                const isSelected = item.itemId === availableItem.id
                                return (
                                  <CommandItem
                                    key={availableItem.id}
                                    value={`${availableItem.name} ${availableItem.unit}`}
                                    onSelect={() => {
                                      updateItemWithErrorClear(
                                        index,
                                        'itemId',
                                        availableItem.id
                                      )
                                      setItemDropdownOpen((prev) => ({ ...prev, [index]: false }))
                                    }}
                                  >
                                    <Check
                                      className={`mr-2 h-4 w-4 ${isSelected ? 'opacity-100' : 'opacity-0'
                                        }`}
                                    />
                                    {availableItem.name} ({availableItem.unit})
                                  </CommandItem>
                                )
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <div className='h-5 mt-1 text-sm text-red-500 leading-tight'>
                      {errors[`item-${index}`] || ''}
                    </div>
                  </div>

                  <div className='col-span-2 flex flex-col'>
                    <Label className='mb-2'>Specifications</Label>
                    <Input
                      value={item.specifications}
                      onChange={e =>
                        updateItem(index, 'specifications', e.target.value)
                      }
                      placeholder='Specifications...'
                      className='h-10'
                    />
                  </div>

                  <div className='col-span-2 flex flex-col min-w-0'>
                    <Label className='mb-2'>Qty</Label>
                    <Input
                      type='number'
                      min='1'
                      value={item.quantity}
                      onChange={e =>
                        updateItemWithErrorClear(
                          index,
                          'quantity',
                          Number.parseInt(e.target.value) || 1
                        )
                      }
                      className={`min-w-0 ${errors[`quantity-${index}`] ? 'border-red-500' : ''}`}
                    />
                    <div className='h-5 mt-1 text-sm text-red-500 leading-tight'>
                      {errors[`quantity-${index}`] || ''}
                    </div>
                  </div>

                  <div className='col-span-2 flex flex-col'>
                    <Label className='mb-2'>Unit Price</Label>
                    <Input
                      type='number'
                      min='0.01'
                      step='0.01'
                      value={
                        item.unitPrice && item.unitPrice > 0
                          ? item.unitPrice
                          : ''
                      }
                      onChange={e => {
                        const inputValue = e.target.value.trim()
                        // Allow empty string while typing
                        if (inputValue === '') {
                          updateItemWithErrorClear(
                            index,
                            'unitPrice',
                            undefined
                          )
                          return
                        }
                        // Check for spaces
                        if (inputValue.includes(' ')) {
                          return
                        }
                        const numValue = Number(inputValue)
                        // Check for NaN, Infinity, negative, or zero
                        if (
                          isNaN(numValue) ||
                          !isFinite(numValue) ||
                          numValue <= 0
                        ) {
                          return
                        }
                        updateItemWithErrorClear(index, 'unitPrice', numValue)
                      }}
                      onBlur={e => {
                        const inputValue = e.target.value.trim()
                        const numValue = Number(inputValue)
                        // Validate on blur
                        if (
                          inputValue === '' ||
                          inputValue === '0' ||
                          isNaN(numValue) ||
                          !isFinite(numValue) ||
                          numValue <= 0
                        ) {
                          setErrors({
                            ...errors,
                            [`unitPrice-${index}`]:
                              'Unit price must be greater than 0'
                          })
                        }
                      }}
                      className={
                        errors[`unitPrice-${index}`] ? 'border-red-500' : ''
                      }
                    />
                    <div className='h-5 mt-1 text-sm text-red-500 leading-tight'>
                      {errors[`unitPrice-${index}`] || ''}
                    </div>
                  </div>

                  <div className='col-span-2 flex flex-col'>
                    <Label className='mb-2'>Total</Label>
                    <div
                      className='h-10 px-3 py-2 border rounded-md bg-muted flex items-center overflow-hidden'
                      title={formatAmountWithCurrency(
                        Number(item.quantity || 0) * Number(item.unitPrice || 0),
                        formData.currency
                      )}
                    >
                      <span className='truncate text-sm'>
                        {formatAmountWithCurrency(
                          Number(item.quantity || 0) * Number(item.unitPrice || 0),
                          formData.currency
                        )}
                      </span>
                    </div>
                    <div className='h-5 mt-1'></div>
                  </div>

                  <div className='col-span-1 flex flex-col justify-start'>
                    {formData.items.length > 1 && (
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() => removeItem(index)}
                        className='text-red-600 hover:text-red-700 mt-7'
                      >
                        <X className='h-4 w-4' />
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {errors.items && (
                <p className='text-sm text-red-500'>{errors.items}</p>
              )}

              <div className='flex justify-end'>
                <div className='space-y-1 text-right min-w-[220px]'>
                  {poIsIndia && taxRate ? (
                    <>
                      <div className='flex justify-between gap-8 text-sm text-muted-foreground'>
                        <span>Subtotal</span>
                        <span>{formatAmountWithCurrency(poSubtotal, formData.currency)}</span>
                      </div>
                      <div className='flex justify-between gap-8 text-sm text-muted-foreground'>
                        <span>GST ({taxRate}%)</span>
                        <span>{formatAmountWithCurrency(poTaxAmount, formData.currency)}</span>
                      </div>
                      <div className='flex justify-between gap-8 text-base font-semibold border-t pt-1'>
                        <span>Total Amount</span>
                        <span>{formatAmountWithCurrency(poGrandTotal, formData.currency)}</span>
                      </div>
                    </>
                  ) : (
                    <div className='flex justify-between gap-8 text-base font-semibold'>
                      <span>Total Amount</span>
                      <span>{formatAmountWithCurrency(poSubtotal, formData.currency)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => {
                setIsAddDialogOpen(false), resetForm(), setIsCreatingPO(false)
              }}
              disabled={isCreatingPO}
            >
              Cancel
            </Button>
            <Button onClick={handleAddPO} disabled={isCreatingPO}>
              {isCreatingPO ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Creating...
                </>
              ) : (
                'Add Purchase Order'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Purchase Order Dialog */}
      <Dialog
        open={isEditDialogOpen}
        onOpenChange={(open: any) => {
          setIsEditDialogOpen(open)
          if (!open) {
            setIsUpdatingPO(false)
            setSelectedPO(null)
            resetForm()
          } else {
            setErrors({})
            setDateValidationError('')
          }
        }}
      >
        <DialogContent className='max-w-2xl max-h-[90vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Edit Purchase Order</DialogTitle>
            {/* <DialogDescription>Update purchase order status and details.</DialogDescription> */}
          </DialogHeader>
          <div className='space-y-4 py-4'>
            <div className='grid grid-cols-2 gap-4'>
              <div className='space-y-2'>
                <Label htmlFor='edit-currency'>Currency</Label>
                <div className='flex h-10 w-full items-center rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground'>
                  {(() => {
                    const c = CURRENCIES.find(x => x.value === formData.currency)
                    return c ? `${c.code} (${c.symbol}) — ${c.label}` : formData.currency
                  })()}
                </div>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='edit-status'>Status</Label>
                <select
                  value={formData.status}
                  onChange={e =>
                    setFormData({ ...formData, status: e.target.value as any })
                  }
                  className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50'
                >
                  <option value='draft'>Pending</option>
                  <option value='sent'>Sent</option>
                  <option value='partially_received'>
                    Partially Delivered
                  </option>
                  <option value='delivered'>Delivered</option>
                  <option value='cancelled'>Cancelled</option>
                </select>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='edit-expectedDeliveryDate'>
                  Expected Delivery Date
                </Label>
                <DatePicker
                  value={strToDate(formData.expectedDeliveryDate)}
                  onChange={(d) => handleFormDataChange('expectedDeliveryDate', dateToStr(d))}
                  disabled={(date) => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return date < today;
                  }}
                  className={
                    errors.expectedDeliveryDate ? 'border-red-500' : ''
                  }
                />
                {errors.expectedDeliveryDate && (
                  <p className='text-sm text-red-500'>
                    {errors.expectedDeliveryDate}
                  </p>
                )}
                {dateValidationError && !errors.expectedDeliveryDate && (
                  <p className='text-sm text-red-500'>{dateValidationError}</p>
                )}
              </div>
            </div>

            <div className='space-y-2'>
              <Label htmlFor='edit-notes'>Notes</Label>
              <Textarea
                id='edit-notes'
                value={formData.notes}
                onChange={e =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => {
                setIsEditDialogOpen(false)
                setSelectedPO(null)
                resetForm()
                setIsUpdatingPO(false)
              }}
              disabled={isUpdatingPO}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdatePO} disabled={isUpdatingPO}>
              {isUpdatingPO ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Updating...
                </>
              ) : (
                'Update Purchase Order'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Purchase Order Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className='max-w-4xl max-h-[90vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Purchase Order Details</DialogTitle>
            {/* <DialogDescription>Complete information for {selectedPO?.orderNumber}</DialogDescription> */}
          </DialogHeader>
          {selectedPO && (
            <div className='space-y-6 py-4'>
              <div className='grid grid-cols-2 gap-6'>
                <div className='space-y-4'>
                  <div>
                    <Label className='text-sm font-medium text-muted-foreground'>
                      Order Number
                    </Label>
                    <div className='text-sm'>{selectedPO.orderNumber}</div>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-muted-foreground'>
                      Supplier
                    </Label>
                    <div className='text-sm'>{selectedPO.supplier.name}</div>
                    <div className='text-sm text-muted-foreground'>
                      {selectedPO.supplier.contactPerson}
                    </div>
                  </div>
                  <div>
                    <Label className='text-sm font-medium text-muted-foreground'>
                      Status
                    </Label>
                    <div className='text-sm'>
                      {selectedPO?.status
                        ? selectedPO.status.charAt(0).toUpperCase() +
                        selectedPO.status.slice(1)
                        : '-'}
                    </div>
                    {/* <Badge className={getStatusColor(selectedPO.status)}>
                      {selectedPO?.status == 'partially_received'
                        ? 'Partially Delivered '
                        : selectedPO.status.charAt(0).toUpperCase() +
                          selectedPO.status.slice(1)}
                    </Badge> */}
                  </div>
                </div>
                <div className='space-y-4'>
                  <div>
                    <Label className='text-sm font-medium text-muted-foreground'>
                      Order Date
                    </Label>
                    <div className='text-sm'>
                      {formatDate(new Date(selectedPO.orderDate))}
                    </div>
                  </div>

                  <div>
                    <Label className='text-sm font-medium text-muted-foreground'>
                      Currency
                    </Label>
                    <div className='text-sm'>
                      {(() => {
                        const c = CURRENCIES.find(x => x.value === selectedPO.currency)
                        return c ? `${c.code} (${c.symbol}) — ${c.label}` : (selectedPO.currency || '—')
                      })()}
                    </div>
                  </div>
                  <div>
                    {Number((selectedPO as any).taxAmount) > 0 ? (
                      <>
                        <Label className='text-sm font-medium text-muted-foreground'>
                          Amount Breakdown
                        </Label>
                        <div className='text-sm mt-1 space-y-0.5'>
                          <div className='text-muted-foreground'>
                            Subtotal: {formatAmountWithCurrency(Number(selectedPO.totalAmount || 0), (selectedPO as any).currency)}
                          </div>
                          <div className='text-muted-foreground'>
                            GST ({Number((selectedPO as any).taxRate || 0)}%): {formatAmountWithCurrency(Number((selectedPO as any).taxAmount || 0), (selectedPO as any).currency)}
                          </div>
                          <div className='font-semibold border-t pt-0.5'>
                            Grand Total: {formatAmountWithCurrency(Number(selectedPO.totalAmount || 0) + Number((selectedPO as any).taxAmount || 0), (selectedPO as any).currency)}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <Label className='text-sm font-medium text-muted-foreground'>
                          Total Amount
                        </Label>
                        <div className='text-sm'>
                          {formatAmountWithCurrency(Number(selectedPO.totalAmount || 0), (selectedPO as any).currency)}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <Label className='text-sm font-medium text-muted-foreground'>
                  Items
                </Label>
                <div className='mt-2 border rounded-lg'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead>Specifications</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>Unit Price</TableHead>
                        <TableHead>Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPO.items.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div>
                              <div className='font-medium'>
                                {item.item.name}
                              </div>
                              <div className='text-sm text-muted-foreground'>
                                Unit: {item.item.unit}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className='max-w-[200px] truncate'>
                            {item.specifications || item.item.specifications || '-'}
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>
                            {formatAmountWithCurrency(Number(item.unitPrice || 0), (selectedPO as any).currency)}
                          </TableCell>
                          <TableCell className='font-medium'>
                            {formatAmountWithCurrency(Number(item?.['totalPrice'] || 0), (selectedPO as any).currency)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {selectedPO.notes && (
                <div>
                  <Label className='text-sm font-medium text-muted-foreground'>
                    Notes
                  </Label>
                  <div className='mt-1 p-3 bg-muted rounded-lg'>
                    {selectedPO.notes}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete purchase order{' '}
              <span className='font-semibold'>{selectedPO?.orderNumber}</span>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className='py-4'>
            <div className='p-4 bg-destructive/10 border border-destructive/20 rounded-lg'>
              <div className='flex items-center gap-2 text-destructive'>
                <Trash2 className='h-4 w-4' />
                <span className='font-medium'>
                  This will permanently remove the purchase order
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant='destructive'
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName='Purchase Orders'
        currentCount={getCurrentCount(FeatureModule.PURCHASE_ORDERS)}
        limit={getLimit(FeatureModule.PURCHASE_ORDERS)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Purchase Orders')
        }}
      />

      {/* Supplier details dialog — opened from the supplier column */}
      <Dialog
        open={supplierDetail.open}
        onOpenChange={(open) =>
          setSupplierDetail((s) => ({ ...s, open, ...(open ? {} : { data: null, error: null }) }))
        }
      >
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 pr-10'>
              <Building2 className='h-5 w-5 text-blue-600' />
              {supplierDetail.data?.name || 'Supplier'}
              {supplierDetail.data?.status && (
                <Badge
                  className={
                    supplierDetail.data.status === 'active'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }
                >
                  {supplierDetail.data.status}
                </Badge>
              )}
            </DialogTitle>
            {supplierDetail.data?.category && (
              <DialogDescription className='inline-flex items-center gap-1'>
                <Tag className='h-3.5 w-3.5' />
                {supplierDetail.data.category}
              </DialogDescription>
            )}
          </DialogHeader>

          {supplierDetail.loading ? (
            <div className='py-10 flex justify-center'>
              <Loader2 className='h-6 w-6 animate-spin text-muted-foreground' />
            </div>
          ) : supplierDetail.error ? (
            <div className='py-6 text-center text-sm text-destructive'>
              {supplierDetail.error}
            </div>
          ) : supplierDetail.data ? (
            <div className='space-y-3 text-sm'>
              {supplierDetail.data.contactPerson && (
                <div>
                  <div className='text-xs uppercase tracking-wide text-muted-foreground'>
                    Contact Person
                  </div>
                  <div className='font-medium'>{supplierDetail.data.contactPerson}</div>
                </div>
              )}

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                {supplierDetail.data.email && (
                  <a
                    href={`mailto:${supplierDetail.data.email}`}
                    className='inline-flex items-center gap-2 text-blue-600 hover:underline break-all'
                  >
                    <Mail className='h-4 w-4 flex-shrink-0' />
                    {supplierDetail.data.email}
                  </a>
                )}
                {supplierDetail.data.phone && (
                  <a
                    href={`tel:${supplierDetail.data.phone}`}
                    className='inline-flex items-center gap-2 text-blue-600 hover:underline'
                  >
                    <Phone className='h-4 w-4 flex-shrink-0' />
                    {supplierDetail.data.phone}
                  </a>
                )}
              </div>

              {(supplierDetail.data.address ||
                supplierDetail.data.city ||
                supplierDetail.data.state ||
                supplierDetail.data.zipCode) && (
                <div className='inline-flex items-start gap-2'>
                  <MapPin className='h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0' />
                  <div className='text-sm'>
                    {supplierDetail.data.address && <div>{supplierDetail.data.address}</div>}
                    <div>
                      {[
                        supplierDetail.data.city,
                        supplierDetail.data.state,
                        supplierDetail.data.zipCode,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  </div>
                </div>
              )}

              {supplierDetail.data.paymentTerms && (
                <div className='inline-flex items-center gap-2'>
                  <CreditCard className='h-4 w-4 text-muted-foreground' />
                  <div>
                    <span className='text-xs text-muted-foreground'>Payment terms:</span>{' '}
                    <span className='font-medium'>{supplierDetail.data.paymentTerms}</span>
                  </div>
                </div>
              )}

              {supplierDetail.data.notes && (
                <div className='border-t pt-3'>
                  <div className='inline-flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground mb-1'>
                    <StickyNote className='h-3.5 w-3.5' />
                    Notes
                  </div>
                  <p className='text-sm whitespace-pre-wrap'>{supplierDetail.data.notes}</p>
                </div>
              )}
            </div>
          ) : null}

          <DialogFooter className='flex flex-row sm:justify-between gap-2'>
            {supplierDetail.data?.id && (
              <Link
                href={`/suppliers?search=${encodeURIComponent(supplierDetail.data.name)}`}
                className='text-sm text-blue-600 hover:underline inline-flex items-center gap-1'
                onClick={() =>
                  setSupplierDetail((s) => ({ ...s, open: false }))
                }
              >
                <ExternalLink className='h-3.5 w-3.5' />
                Open in Suppliers
              </Link>
            )}
            <Button
              variant='outline'
              onClick={() =>
                setSupplierDetail({ open: false, loading: false, error: null, data: null })
              }
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Plus, Trash2, ArrowLeft, Save, Loader2, X, FileText, FileSpreadsheet, ExternalLink, Paperclip, FolderOpen, User, Wrench } from 'lucide-react'
import { Badge } from "@/components/ui/badge"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import api from "@/lib/axios"
import { AddPaymentTermModal } from "@/components/common/AddPaymentTermModal"
import { InvoiceService, type Invoice } from "@/lib/services/invoice.service"
import PhoneInput from "@/components/common/PhoneInput"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"
import { useAuth } from "@/contexts/AuthContext"
import { InventoryCombobox } from "@/components/common/InventoryCombobox"
import { updateInvoiceSchema } from "@/lib/validations/invoice.validation"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { usePreferences } from "@/lib/contexts/preferences-context"
import { CURRENCIES } from "@/lib/constants/preferences"
import { DatePicker } from "@/components/ui/date-picker"

const invoiceService = new InvoiceService()

interface Project {
  id: string
  name: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
}

interface LineItem {
  id: number
  description: string
  quantity: number
  rate: number
  amount: number
  inventoryItemId?: string
}

interface InvoiceDocument {
  id: string
  fileName: string
  originalName: string
  fileType: string
  fileSize: number
  filePath: string
  createdAt: string
}

export default function EditInvoicePage() {
  const params = useParams()
  const router = useRouter()
  const { preferences } = usePreferences()
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined
  const [invoiceCurrency, setInvoiceCurrency] = useState("")

  const formatAmountWithCurrency = (amount: number) => {
    const code = invoiceCurrency || preferences?.currency || 'INR'
    const curr = CURRENCIES.find(c => c.value === code)
    const symbol = curr?.symbol || '₹'
    const locale = code === 'INR' ? 'en-IN' : 'en-US'
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<number | null>(null)

  // Proof documents state
  const [existingDocuments, setExistingDocuments] = useState<InvoiceDocument[]>([])
  const [proofFiles, setProofFiles] = useState<File[]>([])
  const [deletedDocumentIds, setDeletedDocumentIds] = useState<string[]>([])
  const [fileError, setFileError] = useState<string | null>(null)

  // Payment terms dynamic state
  const [paymentTermsList, setPaymentTermsList] = useState<{ id: string; label: string; days: number }[]>([])
  const [showAddTermModal, setShowAddTermModal] = useState(false)

  useEffect(() => {
    api.get("/api/payment-terms", { suppressErrorToast: true }).then(res => setPaymentTermsList(res.data.data || [])).catch(() => {})
  }, [])

  const invoiceId = params.id as string

  const [invoiceData, setInvoiceData] = useState({
    projectId: "",
    projectName: "",
    invoiceType: "PROJECT" as "PROJECT" | "INDIVIDUAL" | "SERVICE",
    amcContractNo: "",
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    clientAddress: "",
    invoiceNumber: "",
    milestone: "",
    paymentTerms: "30",
    notes: "",
    status: "draft",
  })

  // Inject deleted term as ghost entry so saved value stays visible in dropdown
  useEffect(() => {
    const saved = invoiceData.paymentTerms
    if (!saved || saved === "30") return
    setPaymentTermsList(prev => {
      if (prev.some(t => t.label === saved)) return prev
      return [{ id: `__ghost__${saved}`, label: saved, days: 0 }, ...prev]
    })
  }, [invoiceData.paymentTerms])

  const [invoiceDate, setInvoiceDate] = useState<Date>(new Date())
  const [dueDate, setDueDate] = useState<Date>()

  const [lineItems, setLineItems] = useState<LineItem[]>([{
    id: 1,
    description: "",
    quantity: 1,
    rate: 0,
    amount: 0
  }])

  const [inventoryItems, setInventoryItems] = useState<{ id: string; name: string; unit: string; category: string }[]>([])
  const [loadingInventory, setLoadingInventory] = useState(true)

  // Tax configuration state
  const [loadingTaxConfig, setLoadingTaxConfig] = useState(true)
  const [taxConfig, setTaxConfig] = useState<{
    taxRateDefault?: number
    taxType?: string
    taxCurrency?: string
    taxCountry?: string
    isVatRegistered?: boolean
    taxRegistrationNumber?: string
  } | null>(null)

  useEffect(() => {
    if (invoiceId) {
      loadInvoice()
    }
  }, [invoiceId])

  useEffect(() => {
    fetch("/api/inventory/stock?limit=500&page=1&sortBy=name&sortOrder=asc")
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setInventoryItems((d.data?.items || []).map((r: any) => ({
            id: r.id, name: r.name, unit: r.unit || "", category: r.category || "",
          })))
        }
      })
      .catch(() => {})
      .finally(() => setLoadingInventory(false))
  }, [])

  // Load tax configuration on component mount
  useEffect(() => {
    const loadTaxConfig = async () => {
      try {
        setLoadingTaxConfig(true)
        const response = await fetch('/api/company/tax-config')
        const data = await response.json()

        if (data.success && data.data) {
          setTaxConfig(data.data)
        } else {
          console.log("No tax configuration found, using defaults")
          setTaxConfig(null)
        }
      } catch (error) {
        console.error('Failed to fetch tax configuration:', error)
        setTaxConfig(null)
      } finally {
        setLoadingTaxConfig(false)
      }
    }
    loadTaxConfig()
  }, [])

  const loadInvoice = async () => {
    try {
      setLoading(true)
      const response: any = await invoiceService.getInvoice(invoiceId)

      if (response.data.success && response.data.data) {
        const fetchedInvoice = response.data.data
        setInvoice(fetchedInvoice)

        // Determine type — fall back to inferring from linked IDs for old invoices
        const rawType = (fetchedInvoice.invoiceType as string) || ""
        const detectedType: "PROJECT" | "INDIVIDUAL" | "SERVICE" =
          rawType === "INDIVIDUAL" ? "INDIVIDUAL"
          : rawType === "SERVICE" ? "SERVICE"
          : fetchedInvoice.amcId ? "SERVICE"
          : "PROJECT"

        // Populate form with existing data
        setInvoiceData({
          projectId: fetchedInvoice.projectId || "",
          projectName: fetchedInvoice.project?.name || "",
          invoiceType: detectedType,
          amcContractNo: fetchedInvoice.amc?.contractNo || "",
          clientName: fetchedInvoice.clientName || "",
          clientEmail: fetchedInvoice.clientEmail || "",
          clientPhone: fetchedInvoice.clientPhone || "",
          clientAddress: fetchedInvoice.clientAddress || "",
          invoiceNumber: fetchedInvoice.invoiceNumber || "",
          milestone: fetchedInvoice.milestone || "",
          paymentTerms: fetchedInvoice.paymentTerms || "30",
          notes: fetchedInvoice.notes || "",
          status: fetchedInvoice.status || "draft",
        })
        setInvoiceCurrency(fetchedInvoice.currency || "")

        setInvoiceDate(new Date(fetchedInvoice.issueDate))
        setDueDate(new Date(fetchedInvoice.dueDate))

        // Convert invoice items to line items
        if (fetchedInvoice.items && fetchedInvoice.items.length > 0) {
          const items = fetchedInvoice.items.map((item: any, index: number) => ({
            id: index + 1,
            description: item.description || "",
            quantity: Number(item.quantity) || 0,
            rate: Number(item.unitPrice) || 0,
            amount: Number(item.total) || 0,
            inventoryItemId: item.inventoryItemId || undefined,
          }))
          setLineItems(items)
        } else {
          setLineItems([{ id: 1, description: "", quantity: 1, rate: 0, amount: 0 }])
        }

        // Set existing documents
        if (fetchedInvoice.documents) {
          setExistingDocuments(fetchedInvoice.documents)
        }
      } else {
        toast.error("Failed to load invoice")
        router.push("/invoices")
      }
    } catch (error) {
      console.error("Error loading invoice:", error)
      toast.error("Failed to load invoice")
      router.push("/invoices")
    } finally {
      setLoading(false)
    }
  }

  const handleCancelInvoice = async () => {
    try {
      setCancelling(true)
      const res = await fetch(`/api/invoices/${invoiceId}/cancel`, { method: "POST" })
      const data = await res.json()
      if (data.success) {
        toast.success("Invoice cancelled successfully")
        router.push("/invoices")
      } else {
        toast.error(data.error || "Failed to cancel invoice")
      }
    } catch {
      toast.error("Failed to cancel invoice")
    } finally {
      setCancelling(false)
    }
  }

  const handleInputChange = (field: string, value: string) => {
    // Special handling for clientName - only allow letters and spaces
    if (field === "clientName") {
      // Remove any characters that are not letters or spaces
      value = value.replace(/[^A-Za-z\s]/g, "")
    }

    setInvoiceData((prev) => ({ ...prev, [field]: value }))

    // Clear validation error when user starts typing
    if (validationErrors[field]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  const addLineItem = () => {
    const newId = Math.max(...lineItems.map((item) => item.id)) + 1
    setLineItems([...lineItems, { id: newId, description: "", quantity: 1, rate: 0, amount: 0 }])
  }

  const handleDeleteClick = (id: number) => {
    setItemToDelete(id)
    setShowDeleteModal(true)
  }

  const confirmDelete = () => {
    if (itemToDelete && lineItems.length > 1) {
      setLineItems(lineItems.filter((item) => item.id !== itemToDelete))
      toast.success("Line item removed successfully")
    }
    setShowDeleteModal(false)
    setItemToDelete(null)
  }

  const cancelDelete = () => {
    setShowDeleteModal(false)
    setItemToDelete(null)
  }

  const updateLineItem = (id: number, field: string, value: string | number) => {
    const itemIndex = lineItems.findIndex(item => item.id === id)

    setLineItems(prev =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value }
          if (field === "quantity" || field === "rate") {
            // Handle empty strings and convert to numbers properly
            const quantity = field === "quantity" ? (value === "" ? 0 : Number(value) || 0) : Number(item.quantity) || 0
            const rate = field === "rate" ? (value === "" ? 0 : Number(value) || 0) : Number(item.rate) || 0
            updated.amount = quantity * rate
          }
          return updated
        }
        return item
      }),
    )

    // Clear validation errors for this specific field
    const fieldKey = `items.${itemIndex}.${field === "rate" ? "unitPrice" : field}`
    if (validationErrors[fieldKey]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[fieldKey]
        return newErrors
      })
    }

    // Clear general line items error if it exists
    if (validationErrors.lineItems) {
      setValidationErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors.lineItems
        return newErrors
      })
    }
  }

  const subtotal = lineItems.reduce((sum, item) => sum + Number(item.amount), 0)
  const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase()) && (invoiceCurrency || preferences?.currency || "INR") === "INR"
  const taxRate = isIndia ? (taxConfig?.taxRateDefault || 0) : 0
  const tax = Math.round(subtotal * (taxRate / 100) * 100) / 100
  const total = subtotal + tax

  const validateForm = () => {
    try {
      const invoicePayload = {
        projectId: invoiceData.projectId,
        invoiceNumber: invoiceData.invoiceNumber,
        invoiceDate: invoiceDate.toISOString(),
        dueDate: dueDate?.toISOString() || "",
        status: invoiceData.status as any,
        milestone: invoiceData.milestone || undefined,
        paymentTerms: invoiceData.paymentTerms || undefined,
        clientName: invoiceData.clientName || undefined,
        clientEmail: invoiceData.clientEmail || undefined,
        clientPhone: invoiceData.clientPhone || undefined,
        clientAddress: invoiceData.clientAddress || undefined,
        notes: invoiceData.notes || undefined,
        taxAmount: tax,
        taxRate: taxRate,
        taxType: taxConfig?.taxType || undefined,
        items: lineItems.map(item => ({
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.rate),
          totalPrice: Number(item.amount),
          inventoryItemId: item.inventoryItemId || undefined,
        })),
      }

      // Validate with Zod schema
      updateInvoiceSchema.parse(invoicePayload)

      // Clear all validation errors if validation passes
      setValidationErrors({})
      return true
    } catch (error: any) {
      if (error && error.name === 'ZodError') {
        const fieldErrors: Record<string, string> = {}
        const zodIssues = Array.isArray(error.issues) ? error.issues
          : Array.isArray(error.errors) ? error.errors
          : []
        for (const err of zodIssues) {
          if (err && Array.isArray(err.path)) {
            fieldErrors[err.path.join('.')] = err.message
          }
        }
        setValidationErrors(fieldErrors)
      } else {
        setValidationErrors({ general: 'An unexpected error occurred during validation' })
      }
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast.error("Validation Error - Please fix the errors in the form")
      return
    }

    try {
      setSaving(true)

      const invoicePayload = {
        projectId: invoiceData.projectId,
        invoiceNumber: invoiceData.invoiceNumber,
        invoiceDate: invoiceDate.toISOString(),
        dueDate: dueDate!.toISOString(),
        status: invoiceData.status as any,
        milestone: invoiceData.milestone || undefined,
        paymentTerms: invoiceData.paymentTerms || undefined,
        clientName: invoiceData.clientName || undefined,
        clientEmail: invoiceData.clientEmail || undefined,
        clientPhone: invoiceData.clientPhone || undefined,
        clientAddress: invoiceData.clientAddress || undefined,
        notes: invoiceData.notes || undefined,
        currency: invoiceCurrency || undefined,
        items: lineItems.map(item => ({
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.rate),
          totalPrice: Number(item.amount),
          inventoryItemId: item.inventoryItemId || undefined,
        })),
      }

      // Build FormData for multipart upload
      const formData = new FormData()
      formData.append("data", JSON.stringify(invoicePayload))
      
      // Append new files
      proofFiles.forEach((file) => {
        formData.append("proofs", file)
      })
      
      // Append deleted document IDs
      if (deletedDocumentIds.length > 0) {
        formData.append("deletedDocumentIds", JSON.stringify(deletedDocumentIds))
      }

      const response: any = await invoiceService.updateInvoice(invoiceId, formData);

      if (response.data.success) {
        toast.success("Invoice updated successfully")
        router.push("/invoices")
      } else {
        toast.error(response.data.error || "Failed to update invoice")
      }
    } catch (error: any) {
      console.error('Form submission error:', error.response?.data);
      if (error.name === 'ZodError') {
        const fieldErrors: Record<string, string> = {}
        const issues: any[] = error.issues ?? error.errors ?? []
        issues.forEach((err: any) => {
          const field = err.path.join('.')
          fieldErrors[field] = err.message
        })
        setValidationErrors(fieldErrors)
        toast.error("Validation Error - Please check the form for errors")
      } else {
        toast.error(error.response?.data?.error || "Failed to update invoice")
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/invoices")}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Invoices
          </Button>
        </div>
        <div className="space-y-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Edit Invoice</h1>
            <p className="text-muted-foreground">Update invoice details and information.</p>
          </div>
          <Card>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                <div className="h-10 bg-gray-200 rounded"></div>
                <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                <div className="h-10 bg-gray-200 rounded"></div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back Button - Above Heading */}
      <div className="flex items-center">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/invoices")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Invoices
        </Button>
      </div>

      {/* Header with Payment Summary */}
      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight">Edit Invoice</h1>
          {invoiceData.invoiceType === "PROJECT" && (
            <Badge className="bg-blue-100 text-blue-700 flex items-center gap-1"><FolderOpen className="h-3 w-3" /> Project</Badge>
          )}
          {invoiceData.invoiceType === "INDIVIDUAL" && (
            <Badge className="bg-green-100 text-green-700 flex items-center gap-1"><User className="h-3 w-3" /> Individual</Badge>
          )}
          {invoiceData.invoiceType === "SERVICE" && (
            <Badge className="bg-orange-100 text-orange-700 flex items-center gap-1"><Wrench className="h-3 w-3" /> Service (AMC)</Badge>
          )}
        </div>
        <p className="text-muted-foreground">Update invoice details and information.</p>

        {/* Payment Summary Card */}
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-sm font-medium text-muted-foreground">Total Amount</p>
                <p className="text-2xl font-bold text-gray-900">{formatAmountWithCurrency(total)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* General Validation Errors */}
        {validationErrors.general && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Please fix the following errors:</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{validationErrors.general}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Invoice Details */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Details</CardTitle>
              <CardDescription>
                {invoiceData.invoiceType === "PROJECT" && "Basic invoice information and project"}
                {invoiceData.invoiceType === "INDIVIDUAL" && "Basic invoice information"}
                {invoiceData.invoiceType === "SERVICE" && "Basic invoice information and AMC contract"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="invoiceNumber">
                  Invoice Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="invoiceNumber"
                  value={invoiceData.invoiceNumber}
                  onChange={(e) => handleInputChange("invoiceNumber", e.target.value)}
                  className={validationErrors.invoiceNumber ? "border-red-500" : ""}
                />
                {validationErrors.invoiceNumber && (
                  <p className="text-sm text-red-500">{validationErrors.invoiceNumber}</p>
                )}
              </div>

              {/* PROJECT: show linked project as read-only display */}
              {invoiceData.invoiceType === "PROJECT" && (
                <div className="space-y-2">
                  <Label>Project</Label>
                  <div className="flex h-10 w-full items-center rounded-md border border-gray-200 bg-muted/40 px-3 py-2 text-sm">
                    {invoiceData.projectName || invoiceData.projectId || (
                      <span className="text-muted-foreground">No project linked</span>
                    )}
                  </div>
                </div>
              )}

              {/* SERVICE: show linked AMC contract (read-only) */}
              {invoiceData.invoiceType === "SERVICE" && invoiceData.amcContractNo && (
                <div className="space-y-2">
                  <Label>AMC Contract</Label>
                  <div className="flex h-10 w-full items-center rounded-md border border-gray-200 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    <Wrench className="mr-2 h-4 w-4 shrink-0" />
                    {invoiceData.amcContractNo}
                  </div>
                </div>
              )}

              {/* Milestone — only for PROJECT type */}
              {invoiceData.invoiceType === "PROJECT" && (
                <div className="space-y-2">
                  <Label htmlFor="milestone">Milestone/Phase</Label>
                  <select
                    value={invoiceData.milestone}
                    onChange={(e) => handleInputChange("milestone", e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700"
                  >
                    <option value="">Select milestone</option>
                    <option value="initial">Initial Assessment & Planning</option>
                    <option value="phase1">Phase 1 - Ductwork Installation</option>
                    <option value="phase2">Phase 2 - AC Installation</option>
                    <option value="phase3">Phase 3 - Testing & Commissioning</option>
                    <option value="final">Final Installation & Handover</option>
                    <option value="maintenance">Maintenance Service</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>
                    Invoice Date <span className="text-red-500">*</span>
                  </Label>
                  <DatePicker
                    value={invoiceDate}
                    onChange={(d) => {
                      if (d) {
                        setInvoiceDate(d)
                        if (validationErrors.invoiceDate) {
                          setValidationErrors(prev => {
                            const newErrors = { ...prev }
                            delete newErrors.invoiceDate
                            return newErrors
                          })
                        }
                      }
                    }}
                    buttonClassName={validationErrors.invoiceDate ? "border-red-500" : ""}
                  />
                  {validationErrors.invoiceDate && (
                    <p className="text-sm text-red-500">{validationErrors.invoiceDate}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>
                    Due Date <span className="text-red-500">*</span>
                  </Label>
                  <DatePicker
                    value={dueDate}
                    onChange={(d) => {
                      setDueDate(d)
                      if (validationErrors.dueDate) {
                        setValidationErrors(prev => {
                          const newErrors = { ...prev }
                          delete newErrors.dueDate
                          return newErrors
                        })
                      }
                    }}
                    buttonClassName={validationErrors.dueDate ? "border-red-500" : ""}
                  />
                  {validationErrors.dueDate && (
                    <p className="text-sm text-red-500">{validationErrors.dueDate}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="terms">Payment Terms</Label>
                <select
                  value={invoiceData.paymentTerms}
                  onChange={(e) => {
                    if (e.target.value === "__add_new__") {
                      setShowAddTermModal(true)
                    } else {
                      handleInputChange("paymentTerms", e.target.value)
                    }
                  }}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Select terms</option>
                  <option value="__add_new__">+ Add New</option>
                  {paymentTermsList.map((term) => (
                    <option key={term.id} value={term.label}>{term.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <select
                  id="currency"
                  value={invoiceCurrency}
                  onChange={e => setInvoiceCurrency(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Use Default Currency</option>
                  {CURRENCIES.map(c => (
                    <option key={c.value} value={c.value}>
                      {c.code} ({c.symbol}) — {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select
                  value={invoiceData.status}
                  onChange={(e) => handleInputChange("status", e.target.value)}
                  disabled={invoice?.status === "paid"}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Client Information */}
          <Card>
            <CardHeader>
              <CardTitle>Bill To</CardTitle>
              <CardDescription>
                {invoiceData.invoiceType === "INDIVIDUAL"
                  ? "Client billing information — editable"
                  : "Client billing information — auto-filled from linked record"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="clientName">
                  Client Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="clientName"
                  value={invoiceData.clientName}
                  onChange={(e) => handleInputChange("clientName", e.target.value)}
                  placeholder="ABC Corporation"
                  className={validationErrors.clientName ? "border-red-500" : ""}
                  disabled={invoiceData.invoiceType !== "INDIVIDUAL"}
                  readOnly={invoiceData.invoiceType !== "INDIVIDUAL"}
                />
                {validationErrors.clientName && (
                  <p className="text-sm text-red-500">{validationErrors.clientName}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="clientEmail">Email Address</Label>
                <Input
                  id="clientEmail"
                  type="email"
                  value={invoiceData.clientEmail}
                  onChange={(e) => handleInputChange("clientEmail", e.target.value)}
                  placeholder="billing@abccorp.com"
                  className={validationErrors.clientEmail ? "border-red-500" : ""}
                />
                {validationErrors.clientEmail && (
                  <p className="text-sm text-red-500">{validationErrors.clientEmail}</p>
                )}
              </div>

              <div className="space-y-2">
                <PhoneInput
                  key={loading ? "loading" : "loaded"}
                  label="Phone Number"
                  value={invoiceData.clientPhone || ''}
                  onChange={(val) => handleInputChange("clientPhone", val)}
                  placeholder="Enter phone number"
                  required={true}
                  defaultCountry={invoiceData.clientPhone ? (detectCountryFromPhone(invoiceData.clientPhone) ?? defaultPhoneCountry) : defaultPhoneCountry}
                  error={validationErrors.clientPhone}
                  showFlags={true}
                  autoDetectCountry={true}
                  showSuccessMessage={false}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="clientAddress">
                  Billing Address <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="clientAddress"
                  value={invoiceData.clientAddress}
                  onChange={(e) => handleInputChange("clientAddress", e.target.value)}
                  placeholder="123 Business Avenue&#10;New York, NY 10001"
                  rows={3}
                  className={validationErrors.clientAddress ? "border-red-500" : ""}
                />
                {validationErrors.clientAddress && (
                  <p className="text-sm text-red-500">{validationErrors.clientAddress}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Line Items */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <CardTitle>Line Items</CardTitle>
                <CardDescription>Services and materials for this invoice</CardDescription>
              </div>
              <Button type="button" onClick={addLineItem} variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                Add Item
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">
                    Description <span className="text-red-500">*</span>
                  </TableHead>
                  <TableHead className="w-[15%]">
                    Quantity <span className="text-red-500">*</span>
                  </TableHead>
                  <TableHead className="w-[15%]">
                    Rate <span className="text-red-500">*</span>
                  </TableHead>
                  <TableHead className="w-[15%]">Amount</TableHead>
                  <TableHead className="w-[15%]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineItems.map((item, index) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <InventoryCombobox
                        value={item.description}
                        onChange={(val) => {
                          updateLineItem(item.id, "description", val)
                          updateLineItem(item.id, "inventoryItemId", undefined as any)
                        }}
                        onSelectItem={(inv) => {
                          updateLineItem(item.id, "inventoryItemId", inv.id)
                        }}
                        items={inventoryItems}
                        loading={loadingInventory}
                        placeholder="HVAC installation services"
                      />
                      {validationErrors[`items.${index}.description`] && (
                        <p className="text-xs text-red-500 mt-1">{validationErrors[`items.${index}.description`]}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        value={item.quantity === 0 ? "" : item.quantity}
                        onChange={(e) => updateLineItem(item.id, "quantity", e.target.value)}
                        onKeyDown={(e) => {
                          // Prevent decimal input on arrow keys
                          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                            e.preventDefault()
                            const currentValue = Number(e.currentTarget.value) || 0
                            const newValue = e.key === 'ArrowUp' ? currentValue + 1 : Math.max(0, currentValue - 1)
                            updateLineItem(item.id, "quantity", newValue.toString())
                          }
                        }}
                        min="0"
                        step="1"
                        className={validationErrors[`items.${index}.quantity`] ? "border-red-500" : ""}
                      />
                      {validationErrors[`items.${index}.quantity`] && (
                        <p className="text-xs text-red-500 mt-1">{validationErrors[`items.${index}.quantity`]}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        value={item.rate === 0 ? "" : item.rate}
                        onChange={(e) => updateLineItem(item.id, "rate", e.target.value)}
                        min="0"
                        step="0.01"
                        className={validationErrors[`items.${index}.unitPrice`] ? "border-red-500" : ""}
                      />
                      {validationErrors[`items.${index}.unitPrice`] && (
                        <p className="text-xs text-red-500 mt-1">{validationErrors[`items.${index}.unitPrice`]}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{formatAmountWithCurrency(Number(item.amount))}</div>
                    </TableCell>
                    <TableCell>
                      {lineItems.length !== 1 && <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteClick(item.id)}
                        disabled={lineItems.length === 1}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {validationErrors.lineItems && (
              <p className="text-sm text-red-500 mt-2">{validationErrors.lineItems}</p>
            )}

            <Separator className="my-4" />

            {/* Invoice Totals */}
            <div className="flex justify-end">
              <div className="w-80 space-y-2">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatAmountWithCurrency(subtotal)}</span>
                </div>
                {isIndia && (
                  <div className="flex justify-between">
                    <span>
                      Tax ({taxRate}%{taxConfig?.taxType ? ` ${taxConfig.taxType}` : ''}):
                    </span>
                    <span>{formatAmountWithCurrency(tax)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-bold text-lg">
                  <span>Total Amount:</span>
                  <span>{formatAmountWithCurrency(total)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Proof Documents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Paperclip className="h-5 w-5" />
              Proof Documents
            </CardTitle>
            <CardDescription>Upload supporting documents (JPG, PNG, PDF, Excel)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Existing Documents */}
            {(existingDocuments.length > 0 || deletedDocumentIds.length > 0) && (
              <div className="space-y-3">
                <Label className="text-sm font-medium">Current Documents</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {existingDocuments
                    .filter(doc => !deletedDocumentIds.includes(doc.id))
                    .map((doc) => (
                    <div key={doc.id} className="flex items-center gap-3 p-3 border rounded-lg bg-background group relative">
                      <div className="flex-shrink-0">
                        {doc.fileType.startsWith('image/') ? (
                          <FileText className="h-6 w-6 text-blue-500" />
                        ) : doc.fileType === 'application/pdf' ? (
                          <FileText className="h-6 w-6 text-red-500" />
                        ) : (
                          <FileSpreadsheet className="h-6 w-6 text-green-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{doc.originalName}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {(doc.fileSize / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                          <a href={doc.filePath} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeletedDocumentIds(prev => [...prev, doc.id])}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  
                  {/* Show deleted documents with Undo option */}
                  {existingDocuments
                    .filter(doc => deletedDocumentIds.includes(doc.id))
                    .map((doc) => (
                    <div key={doc.id} className="flex items-center gap-3 p-3 border rounded-lg bg-destructive/5 border-destructive/20 opacity-60">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate line-through">{doc.originalName}</p>
                        <p className="text-[10px] text-destructive">To be deleted</p>
                      </div>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-8"
                        onClick={() => setDeletedDocumentIds(prev => prev.filter(id => id !== doc.id))}
                      >
                        Undo
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upload Zone */}
            <div className="space-y-3">
              <Label htmlFor="proof-upload" className="text-sm font-medium">Upload New Proofs</Label>
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <Input
                    id="proof-upload"
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.pdf,.xls,.xlsx"
                    onChange={(e) => {
                      const selectedFiles = Array.from(e.target.files || [])
                      setFileError(null)
                      
                      const maxBytes = 5 * 1024 * 1024 // 5MB
                      const allowedTypes = [
                        "image/jpeg", "image/jpg", "image/png", 
                        "application/pdf", 
                        "application/vnd.ms-excel",
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      ]

                      const validFiles: File[] = []
                      for (const file of selectedFiles) {
                        if (!allowedTypes.includes(file.type)) {
                          setFileError(`File ${file.name} type not supported.`)
                          continue
                        }
                        if (file.size > maxBytes) {
                          setFileError(`File ${file.name} exceeds 5MB limit.`)
                          continue
                        }
                        validFiles.push(file)
                      }
                      
                      setProofFiles(prev => [...prev, ...validFiles])
                      // Reset input value to allow selecting same file again
                      e.target.value = ""
                    }}
                    className="max-w-sm"
                  />
                </div>
                
                {fileError && <p className="text-sm text-red-500">{fileError}</p>}

                {proofFiles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {proofFiles.map((file, index) => (
                      <div key={index} className="flex items-center gap-3 p-3 border rounded-lg bg-blue-50/30 border-blue-100">
                        <div className="flex-shrink-0">
                          {file.type.startsWith('image/') ? (
                            <FileText className="h-6 w-6 text-blue-500" />
                          ) : file.type === 'application/pdf' ? (
                            <FileText className="h-6 w-6 text-red-500" />
                          ) : (
                            <FileSpreadsheet className="h-6 w-6 text-green-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{file.name}</p>
                          <p className="text-[10px] text-blue-600">New File • {(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setProofFiles(prev => prev.filter((_, i) => i !== index))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Notes</CardTitle>
            <CardDescription>Terms, conditions, or special instructions</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={invoiceData.notes}
              onChange={(e) => handleInputChange("notes", e.target.value)}
              placeholder="Payment terms, warranty information, or other important notes..."
              rows={4}
            />
          </CardContent>
        </Card>

        {/* Form Actions */}
        <div className="flex justify-between gap-4">
          {invoice?.status !== "cancelled" && invoice?.status !== "paid" && (
            <Button
              type="button"
              variant="destructive"
              disabled={cancelling || saving}
              onClick={handleCancelInvoice}
            >
              {cancelling ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Cancelling...</> : "Cancel Invoice"}
            </Button>
          )}
          <div className="flex gap-4 ml-auto">
          <Button
            variant="outline"
            disabled={saving || cancelling}
            onClick={() => router.push("/invoices")}
          >
            Back
          </Button>
          <Button type="submit" disabled={saving || cancelling || invoice?.status === "paid"}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Updating..." : (invoice?.status === "paid" ? "Invoice Paid" : "Update Invoice")}
          </Button>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="max-h-[90vh] overflow-y-auto no-scrollbar">
          <DialogHeader>
            <DialogTitle>Delete Line Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this line item? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={cancelDelete}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddPaymentTermModal
        open={showAddTermModal}
        onClose={() => setShowAddTermModal(false)}
        onCreated={(term) => {
          setPaymentTermsList(prev => [...prev, term])
          handleInputChange("paymentTerms", term.label)
          setShowAddTermModal(false)
        }}
      />
    </div>
  )
}
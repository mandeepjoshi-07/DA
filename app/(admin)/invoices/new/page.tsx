"use client"

import type React from "react"
import { useState, useEffect, Suspense } from "react"
import { useForm, Controller, useFieldArray } from "react-hook-form"
import { useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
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
import { Plus, Trash2, ArrowLeft, FileText, Upload, X, File, ImageIcon, ChevronsUpDown, Check, ExternalLink } from 'lucide-react'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { useRouter } from "next/navigation"
import api from "@/lib/axios"
import { toast } from "sonner"
import { InvoiceService } from "@/lib/services/invoice.service"
import { InvoiceTypeSelector } from "@/components/invoice/invoice-type-selector"
import { ProjectService } from "@/lib/services/project.service"
import { createInvoiceSchema, CreateInvoiceInput } from "@/lib/validations/invoice.validation"
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { CURRENCIES } from "@/lib/constants/preferences"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import PhoneInput from "@/components/common/PhoneInput"
import { detectCountryFromPhone } from "@/lib/utils/phone-validation"
import { useAuth } from "@/contexts/AuthContext"
import { InventoryCombobox } from "@/components/common/InventoryCombobox"
import { AddPaymentTermModal } from "@/components/common/AddPaymentTermModal"

const invoiceService = new InvoiceService()
const projectService = new ProjectService()

type InvoiceType = "PROJECT" | "INDIVIDUAL" | "SERVICE"

interface Project {
  id: string
  name: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
}

interface AmcOption {
  id: string
  contractNo: string
  startDate: string
  endDate: string
  client?: { id: string; name: string; phone?: string | null; email?: string | null } | null
}

interface ClientOption {
  id: string
  name: string
  phone?: string | null
  email?: string | null
}

interface LineItem {
  id: number
  description: string
  quantity: number
  rate: number
  amount: number
}

export default function NewInvoicePage() {
  return (
    <Suspense>
      <NewInvoiceForm />
    </Suspense>
  )
}

function NewInvoiceForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined
  const rawType = searchParams.get("type")?.toUpperCase()
  const hasType = rawType === "PROJECT" || rawType === "INDIVIDUAL" || rawType === "SERVICE"
  const invoiceType: InvoiceType = hasType ? (rawType as InvoiceType) : "PROJECT"

  const { formatDate } = useFormatting()
  const { preferences } = usePreferences()
  const [selectedCurrency, setSelectedCurrency] = useState("")
  const [loading, setLoading] = useState(false)

  // AMC state (Service type)
  const [amcs, setAmcs] = useState<AmcOption[]>([])
  const [selectedAmc, setSelectedAmc] = useState<AmcOption | null>(null)
  const [amcOpen, setAmcOpen] = useState(false)
  const [loadingAmcs, setLoadingAmcs] = useState(false)

  // Client dropdown state (Individual type)
  const [clients, setClients] = useState<ClientOption[]>([])
  const [clientOpen, setClientOpen] = useState(false)
  const [loadingClients, setLoadingClients] = useState(false)

  const formatAmountWithCurrency = (amount: number) => {
    const code = selectedCurrency || preferences?.currency || 'INR'
    const curr = CURRENCIES.find(c => c.value === code)
    const symbol = curr?.symbol || '₹'
    const locale = code === 'INR' ? 'en-IN' : 'en-US'
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
  const [projects, setProjects] = useState<Project[]>([])
  const [loadingProjects, setLoadingProjects] = useState(true)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<number | null>(null)

  // Inventory items for description combobox
  const [inventoryItems, setInventoryItems] = useState<{ id: string; name: string; unit: string; category: string }[]>([])
  const [loadingInventory, setLoadingInventory] = useState(true)

  useEffect(() => {
    fetch("/api/inventory/stock?limit=500&page=1&sortBy=name&sortOrder=asc")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setInventoryItems(
            (d.data?.items || []).map((r: any) => ({
              id: r.id,
              name: r.name,
              unit: r.unit || "",
              category: r.category || "",
            }))
          )
        }
      })
      .catch(() => {})
      .finally(() => setLoadingInventory(false))
  }, [])

  // Feature limits
  const { canCreate, getCurrentCount, getLimit, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  // Payment terms dynamic state
  const [paymentTermsList, setPaymentTermsList] = useState<{ id: string; label: string; days: number }[]>([])
  const [showAddTermModal, setShowAddTermModal] = useState(false)

  useEffect(() => {
    api.get("/api/payment-terms", { suppressErrorToast: true }).then(res => setPaymentTermsList(res.data.data || [])).catch(() => {})
  }, [])

  // Proof Documents state
  const [proofFiles, setProofFiles] = useState<File[]>([])
  const [fileError, setFileError] = useState<string | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])
    const allowedTypes = ["image/jpeg", "image/png", "application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"]
    const maxSize = 5 * 1024 * 1024 // 5MB

    const validFiles: File[] = []
    let error: string | null = null

    selectedFiles.forEach((file) => {
      if (!allowedTypes.includes(file.type)) {
        error = `File type ${file.type} is not allowed.`
      } else if (file.size > maxSize) {
        error = `File ${file.name} exceeds the 5MB limit.`
      } else {
        validFiles.push(file)
      }
    })

    if (error) {
      setFileError(error)
      toast.error(error)
    } else {
      setFileError(null)
      setProofFiles((prev) => [...prev, ...validFiles])
    }
  }

  const removeFile = (index: number) => {
    setProofFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // React Hook Form setup
  const form = useForm<CreateInvoiceInput>({
    resolver: zodResolver(createInvoiceSchema) as any,
    defaultValues: {
      projectId: "",
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      invoiceDate: new Date().toISOString(),
      dueDate: "",
      status: "draft" as const,
      receivedAmount: 0,
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientAddress: "",
      milestone: "",
      paymentTerms: "30",
      notes: "",
      items: [{
        description: "",
        quantity: 1,
        unitPrice: 0,
        totalPrice: 0,
        receivedAmount: 0,
      }],
    },
    mode: "onChange",
  })

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  })

  // Type assertion for form control to fix TypeScript inference issues
  const formControl = form.control as any

  // Watch form values for calculations
  const watchedItems = form.watch("items")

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

  // Load projects on component mount (only needed for PROJECT type)
  useEffect(() => {
    if (invoiceType === "PROJECT") loadProjects()
  }, [invoiceType])

  // Load AMCs (only for SERVICE type)
  useEffect(() => {
    if (invoiceType !== "SERVICE") return
    setLoadingAmcs(true)
    api.get("/api/amc", { suppressErrorToast: true })
      .then((res) => { if (res.data?.success) setAmcs(res.data.data || []) })
      .catch(() => {})
      .finally(() => setLoadingAmcs(false))
  }, [invoiceType])

  // Load clients (only for INDIVIDUAL type)
  useEffect(() => {
    if (invoiceType !== "INDIVIDUAL") return
    setLoadingClients(true)
    api.get("/api/clients?limit=500", { suppressErrorToast: true })
      .then((res) => {
        if (res.data?.success) {
          const raw = res.data.data?.data || res.data.data || []
          setClients(raw.map((c: any) => ({ id: c.id, name: c.name, phone: c.phone, email: c.email })))
        }
      })
      .catch(() => {})
      .finally(() => setLoadingClients(false))
  }, [invoiceType])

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

  // Check feature limits on mount (fallback in case user navigates directly)
  useEffect(() => {
    const checkLimits = async () => {
      if (!limitsLoading && !(await canCreate(FeatureModule.FINANCIAL))) {
        setShowUpgradeModalState(true)
      }
    }
    checkLimits()
  }, [limitsLoading, canCreate])

  const loadProjects = async () => {
    try {
      setLoadingProjects(true)
      const response = await projectService.getProjects({ limit: "100" } as any)
      if (response.success && response.data) {
        setProjects(response.data.data.projects);
      } else {
        toast.error("Failed to load projects")
      }
    } catch (error) {
      toast.error("Failed to load projects")
    } finally {
      setLoadingProjects(false)
    }
  }

  const handleProjectChange = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId)
    if (project) {
      // Set values and trigger validation
      form.setValue("projectId", projectId, { shouldValidate: true })

      // Set client details and clear errors immediately, then validate
      form.setValue("clientName", project.clientName, { shouldValidate: false })
      form.clearErrors("clientName")

      form.setValue("clientEmail", project.clientEmail || "", { shouldValidate: false })
      form.clearErrors("clientEmail")
      form.setValue("clientPhone", project.clientPhone || "", { shouldValidate: false })

      // Trigger validation for these fields after setting values
      form.trigger("clientName")
      form.trigger("clientEmail")
    }
  }

  const addLineItem = () => {
    append({
      description: "",
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0,
      receivedAmount: 0,
    })
  }

  const handleDeleteClick = (id: number) => {
    setItemToDelete(id)
    setShowDeleteModal(true)
  }

  const confirmDelete = () => {
    if (itemToDelete !== null && fields.length > 1) {
      remove(itemToDelete)
      toast.success("Line item removed successfully")
    }
    setShowDeleteModal(false)
    setItemToDelete(null)
  }

  const cancelDelete = () => {
    setShowDeleteModal(false)
    setItemToDelete(null)
  }

  // Update totalPrice for each item when quantity or unitPrice changes
  // Use stringified watchedItems to prevent unnecessary updates from reference changes
  const watchedItemsKey = JSON.stringify(watchedItems.map(item => ({
    qty: item.quantity,
    price: item.unitPrice
  })))

  useEffect(() => {
    watchedItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0
      const price = Number(item.unitPrice) || 0
      const itemTotal = qty * price
      const currentTotal = Number(item.totalPrice) || 0
      // Only update if the value actually changed to prevent unnecessary re-renders
      if (Math.abs(itemTotal - currentTotal) > 0.01) {
        form.setValue(`items.${index}.totalPrice`, itemTotal, { shouldValidate: false, shouldDirty: false })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedItemsKey])

  // Calculate totals from watched items (read-only, no setValue calls)
  const subtotal = watchedItems.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0
    const price = Number(item.unitPrice) || 0
    return sum + (qty * price)
  }, 0)

  const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase()) && (selectedCurrency || preferences?.currency || "INR") === "INR"
  const taxRate = isIndia ? (taxConfig?.taxRateDefault || 0) : 0
  const tax = Math.round(subtotal * (taxRate / 100) * 100) / 100
  const total = subtotal + tax

  const onSubmit = async (data: CreateInvoiceInput) => {
    if (!(await canCreate(FeatureModule.FINANCIAL))) {
      setShowUpgradeModalState(true)
      return
    }

    // Type-specific validation
    if (invoiceType === "PROJECT" && !data.projectId) {
      toast.error("Please select a project")
      return
    }
    if (invoiceType === "SERVICE" && !selectedAmc) {
      toast.error("Please select an AMC contract")
      return
    }

    try {
      setLoading(true)

      const invoicePayload = {
        ...data,
        invoiceType,
        projectId: invoiceType === "PROJECT" ? data.projectId : undefined,
        amcId: invoiceType === "SERVICE" ? selectedAmc?.id : undefined,
        invoiceDate: data.invoiceDate,
        dueDate: data.dueDate,
        currency: selectedCurrency || undefined,
        taxAmount: tax,
        taxRate: taxRate,
        taxType: taxConfig?.taxType || undefined,
      }

      let response: any
      if (proofFiles.length > 0) {
        const formData = new FormData()
        formData.append("data", JSON.stringify(invoicePayload))
        proofFiles.forEach((file) => {
          formData.append("proofs", file)
        })

        // Use custom fetch for multipart since axios might need interceptor config for FormData
        const res = await fetch("/api/invoices", {
          method: "POST",
          body: formData,
        })
        response = { data: await res.json() }
      } else {
        response = await invoiceService.createInvoice(invoicePayload)
      }

      if (response.data.success) {
        toast.success("Invoice created successfully")
        router.push("/invoices")
      } else {
        toast.error(response.data.error || "Failed to create invoice")
      }
    } catch (error: any) {
      console.error('Form submission error:', error.response?.data || error)
      toast.error(error.response?.data?.error || "Failed to create invoice")
    } finally {
      setLoading(false)
    }
  }

  // No type param — show selector before the form
  if (!hasType) {
    return (
      <InvoiceTypeSelector
        open={true}
        onClose={() => router.push("/invoices")}
        onSelect={(type) => router.push(`/invoices/new?type=${type.toLowerCase()}`)}
      />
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
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create New Invoice</h1>
          <p className="text-muted-foreground">
            {invoiceType === "PROJECT" && "Invoice against a project — client details auto-filled."}
            {invoiceType === "INDIVIDUAL" && "Direct invoice to a client or person."}
            {invoiceType === "SERVICE" && "Invoice under an AMC contract — client details auto-filled from AMC."}
          </p>
        </div>

        {/* Payment Summary Card */}
        {/* <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-sm font-medium text-muted-foreground">Total Amount</p>
                <p className="text-2xl font-bold text-gray-900">{formatAmountWithCurrency(total)}</p>
              </div>
            </div>
          </CardContent>
        </Card> */}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit as any)} className="space-y-6">

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Invoice Details */}
            <Card>
              <CardHeader>
                <CardTitle>Invoice Details</CardTitle>
                <CardDescription>
                  {invoiceType === "PROJECT" && "Basic invoice information and project selection"}
                  {invoiceType === "INDIVIDUAL" && "Basic invoice information"}
                  {invoiceType === "SERVICE" && "Basic invoice information and AMC contract selection"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={formControl}
                  name="invoiceNumber"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="invoiceNumber">
                        Invoice Number <span className="text-red-500">*</span>
                      </Label>
                      <FormControl>
                        <Input id="invoiceNumber" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* PROJECT: project dropdown */}
                {invoiceType === "PROJECT" && (
                  <FormField
                    control={formControl}
                    name="projectId"
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="projectId">
                          Project <span className="text-red-500">*</span>
                        </Label>
                        <FormControl>
                          <select
                            id="projectId"
                            {...field}
                            disabled={loadingProjects}
                            onChange={(e) => {
                              field.onChange(e)
                              handleProjectChange(e.target.value)
                            }}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value="">Select a project</option>
                            {projects.map((project) => (
                              <option key={project.id} value={project.id}>
                                {project.name} - {project.clientName}
                              </option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* SERVICE: AMC contract dropdown */}
                {invoiceType === "SERVICE" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label>AMC Contract <span className="text-red-500">*</span></Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => router.push("/amc/register?action=create")}
                      >
                        <ExternalLink className="h-3 w-3" /> New AMC
                      </Button>
                    </div>
                    <Popover open={amcOpen} onOpenChange={setAmcOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                          {selectedAmc ? (
                            <span>
                              {selectedAmc.contractNo}
                              {selectedAmc.client && ` · ${selectedAmc.client.name}`}
                              {new Date(selectedAmc.endDate) < new Date() && (
                                <Badge variant="destructive" className="ml-2 text-xs">Expired</Badge>
                              )}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">{loadingAmcs ? "Loading AMCs..." : "Select AMC contract..."}</span>
                          )}
                          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[420px] p-0">
                        <Command>
                          <CommandInput placeholder="Search AMC contract..." />
                          <CommandList>
                            <CommandEmpty>No AMC found.</CommandEmpty>
                            <CommandGroup>
                              {amcs.map((a) => (
                                <CommandItem
                                  key={a.id}
                                  value={`${a.contractNo} ${a.client?.name || ""}`}
                                  onSelect={() => {
                                    setSelectedAmc(a)
                                    setAmcOpen(false)
                                    if (a.client) {
                                      form.setValue("clientName", a.client.name, { shouldValidate: true })
                                      form.setValue("clientPhone", a.client.phone || "", { shouldValidate: false })
                                      form.setValue("clientEmail", a.client.email || "", { shouldValidate: false })
                                    }
                                  }}
                                >
                                  <Check className={`mr-2 h-4 w-4 ${selectedAmc?.id === a.id ? "opacity-100" : "opacity-0"}`} />
                                  <div className="flex flex-col">
                                    <span className="font-medium">{a.contractNo}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {a.client?.name && `${a.client.name} · `}
                                      {formatDate(new Date(a.startDate))} – {formatDate(new Date(a.endDate))}
                                      {new Date(a.endDate) < new Date() && " · Expired"}
                                    </span>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                )}

                {/* Milestone — only for PROJECT type */}
                {invoiceType === "PROJECT" && (
                  <FormField
                    control={formControl}
                    name="milestone"
                    render={({ field }) => (
                      <FormItem>
                        <Label htmlFor="milestone">Milestone/Phase</Label>
                        <FormControl>
                          <select
                            id="milestone"
                            {...field}
                            className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Select milestone</option>
                            <option value="initial">Initial Assessment & Planning</option>
                            <option value="phase1">Phase 1 - Ductwork Installation</option>
                            <option value="phase2">Phase 2 - AC Installation</option>
                            <option value="phase3">Phase 3 - Testing & Commissioning</option>
                            <option value="final">Final Installation & Handover</option>
                            <option value="maintenance">Maintenance Service</option>
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <FormField
                    control={formControl}
                    name="invoiceDate"
                    render={({ field }) => (
                      <FormItem>
                        <Label>
                          Invoice Date <span className="text-red-500">*</span>
                        </Label>
                        <FormControl>
                          <DatePicker
                            value={field.value ? new Date(field.value) : undefined}
                            onChange={(d) => field.onChange(d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString() : undefined)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={formControl}
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem>
                        <Label>
                          Due Date <span className="text-red-500">*</span>
                        </Label>
                        <FormControl>
                          <DatePicker
                            value={field.value ? new Date(field.value) : undefined}
                            onChange={(d) => field.onChange(d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).toISOString() : undefined)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={formControl}
                  name="paymentTerms"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="paymentTerms">Payment Terms</Label>
                      <FormControl>
                        <select
                          id="paymentTerms"
                          value={field.value}
                          onChange={(e) => {
                            if (e.target.value === "__add_new__") {
                              setShowAddTermModal(true)
                            } else {
                              field.onChange(e.target.value)
                            }
                          }}
                          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Select terms</option>
                          <option value="__add_new__">+ Add New</option>
                          {paymentTermsList.map((term) => (
                            <option key={term.id} value={term.label}>{term.label}</option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <select
                    id="currency"
                    value={selectedCurrency}
                    onChange={e => setSelectedCurrency(e.target.value)}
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

              </CardContent>
            </Card>

            {/* Client Information */}
            <Card>
              <CardHeader>
                <CardTitle>Bill To</CardTitle>
                <CardDescription>
                  {invoiceType === "INDIVIDUAL"
                    ? "Enter client billing information"
                    : "Client billing information — auto-filled from selected record"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={formControl}
                  name="clientName"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="clientName">
                          Client Name <span className="text-red-500">*</span>
                        </Label>
                        {invoiceType === "INDIVIDUAL" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => router.push("/clients?action=add")}
                          >
                            <ExternalLink className="h-3 w-3" /> New Client
                          </Button>
                        )}
                      </div>
                      {invoiceType === "INDIVIDUAL" ? (
                        <Popover open={clientOpen} onOpenChange={setClientOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                className="w-full justify-between font-normal"
                              >
                                <span className={field.value ? "text-foreground" : "text-muted-foreground"}>
                                  {field.value || (loadingClients ? "Loading clients..." : "Select or type client name...")}
                                </span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50 shrink-0" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[400px] p-0">
                            <Command>
                              <CommandInput
                                placeholder="Search or type new name..."
                                onValueChange={(val) => {
                                  field.onChange(val.replace(/[^A-Za-z\s]/g, ""))
                                }}
                              />
                              <CommandList>
                                <CommandEmpty>
                                  {field.value ? `Use "${field.value}" as client name` : "Type a name above"}
                                </CommandEmpty>
                                <CommandGroup heading="Existing Clients">
                                  {clients.map((c) => (
                                    <CommandItem
                                      key={c.id}
                                      value={c.name}
                                      onSelect={() => {
                                        field.onChange(c.name)
                                        form.setValue("clientPhone", c.phone || "", { shouldValidate: false })
                                        form.setValue("clientEmail", c.email || "", { shouldValidate: false })
                                        setClientOpen(false)
                                      }}
                                    >
                                      <Check className={`mr-2 h-4 w-4 ${field.value === c.name ? "opacity-100" : "opacity-0"}`} />
                                      <div className="flex flex-col">
                                        <span className="font-medium">{c.name}</span>
                                        {(c.phone || c.email) && (
                                          <span className="text-xs text-muted-foreground">
                                            {[c.phone, c.email].filter(Boolean).join(" · ")}
                                          </span>
                                        )}
                                      </div>
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      ) : (
                        <FormControl>
                          <Input
                            id="clientName"
                            {...field}
                            placeholder="ABC Corporation"
                            disabled
                            readOnly
                          />
                        </FormControl>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={formControl}
                  name="clientEmail"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="clientEmail">Email Address</Label>
                      <FormControl>
                        <Input id="clientEmail" type="email" {...field} placeholder="billing@abccorp.com" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={formControl}
                  name="clientPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <PhoneInput
                          key={form.watch("projectId") || "default"}
                          label="Phone Number"
                          value={field.value || ''}
                          onChange={field.onChange}
                          placeholder="Enter phone number"
                          required={true}
                          defaultCountry={field.value ? (detectCountryFromPhone(field.value) ?? defaultPhoneCountry) : defaultPhoneCountry}
                          error={undefined}
                          showFlags={true}
                          autoDetectCountry={true}
                          showSuccessMessage={false}
                        />
                      </FormControl>
                      {/* Don't show FormMessage since PhoneInput already shows error */}
                    </FormItem>
                  )}
                />

                <FormField
                  control={formControl}
                  name="clientAddress"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="clientAddress">
                        Billing Address <span className="text-red-500">*</span>
                      </Label>
                      <FormControl>
                        <Textarea
                          id="clientAddress"
                          {...field}
                          placeholder="123 Business Avenue&#10;New York, NY 10001"
                          rows={3}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
                  {fields.map((field, index) => {
                    const item = watchedItems[index]
                    const itemTotal = (Number(item?.quantity) || 0) * (Number(item?.unitPrice) || 0)
                    return (
                      <TableRow key={field.id}>
                        <TableCell>
                          <FormField
                            control={formControl}
                            name={`items.${index}.description`}
                            render={({ field: itemField }) => (
                              <FormItem>
                                <FormControl>
                                  <InventoryCombobox
                                    value={itemField.value}
                                    onChange={(val) => {
                                      itemField.onChange(val)
                                      form.setValue(`items.${index}.inventoryItemId` as any, undefined)
                                    }}
                                    onSelectItem={(inv) => {
                                      form.setValue(`items.${index}.inventoryItemId` as any, inv.id)
                                    }}
                                    items={inventoryItems}
                                    loading={loadingInventory}
                                    placeholder="HVAC installation services"
                                  />
                                </FormControl>
                                <FormMessage className="text-xs mt-1 " />
                              </FormItem>
                            )}
                          />
                        </TableCell>
                        <TableCell>
                          <FormField
                            control={formControl}
                            name={`items.${index}.quantity`}
                            render={({ field: itemField }) => (
                              <FormItem className="min-w-40">
                                <FormControl className="min-w-40">
                                  <Input className="max-w-24 min-w-24"
                                    type="number"
                                    {...itemField}
                                    value={itemField.value === 0 ? "" : itemField.value}
                                    onChange={(e) => {
                                      const value = e.target.value === "" ? 0 : Number(e.target.value)
                                      itemField.onChange(value)
                                    }}
                                    min="0"
                                    step="0.01"
                                  />
                                </FormControl>
                                <FormMessage className="text-xs mt-1" />
                              </FormItem>
                            )}
                          />
                        </TableCell>
                        <TableCell>
                          <FormField
                            control={formControl}
                            name={`items.${index}.unitPrice`}
                            render={({ field: itemField }) => (
                              <FormItem>
                                <FormControl>
                                  <Input className="min-w-40"
                                    type="number"
                                    {...itemField}
                                    value={itemField.value === 0 ? "" : itemField.value}
                                    onChange={(e) => {
                                      const value = e.target.value === "" ? 0 : Number(e.target.value)
                                      itemField.onChange(value)
                                    }}
                                    min="0"
                                    step="0.01"
                                  />
                                </FormControl>
                                <FormMessage className="text-xs mt-1" />
                              </FormItem>
                            )}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{formatAmountWithCurrency(itemTotal)}</div>
                        </TableCell>
                        <TableCell>
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(index)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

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

          {/* Notes & Attachments */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Additional Notes</CardTitle>
                <CardDescription>Terms, conditions, or special instructions</CardDescription>
              </CardHeader>
              <CardContent>
                <FormField
                  control={formControl}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="Payment terms, warranty information, or other important notes..."
                          rows={6}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Proof Documents</CardTitle>
                <CardDescription>Upload supporting documents (PDF, Excel, Images)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="proof-documents">Select Files (Max 5MB each)</Label>
                  <div className="flex border-2 border-dashed border-gray-200 rounded-lg p-6 justify-center bg-gray-50/50 hover:bg-gray-50 hover:border-blue-400 transition-all cursor-pointer relative">
                    <input
                      id="proof-documents"
                      type="file"
                      multiple
                      onChange={handleFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".jpg,.jpeg,.png,.pdf,.xls,.xlsx"
                    />
                    <div className="text-center space-y-2">
                      <Upload className="mx-auto h-10 w-10 text-gray-400" />
                      <div className="text-sm text-gray-600">
                        <span className="font-semibold text-blue-600">Click to upload</span> or drag and drop
                      </div>
                      <p className="text-xs text-gray-500">JPG, PNG, PDF, XLS, XLSX (max 5MB)</p>
                    </div>
                  </div>
                </div>

                {proofFiles.length > 0 && (
                  <div className="space-y-2 mt-4">
                    <Label>Selected Files ({proofFiles.length})</Label>
                    <div className="grid gap-2">
                      {proofFiles.map((file, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-white rounded-md border text-sm group hover:border-blue-200 transition-all">
                          <div className="flex items-center gap-3 overflow-hidden">
                            {file.type.startsWith('image/') ? (
                              <div className="h-10 w-10 rounded border overflow-hidden bg-gray-50 flex-shrink-0">
                                <img src={URL.createObjectURL(file)} alt="preview" className="h-full w-full object-cover" />
                              </div>
                            ) : (
                              <div className="h-10 w-10 rounded border bg-gray-50 flex items-center justify-center flex-shrink-0 text-blue-500">
                                <FileText className="h-5 w-5" />
                              </div>
                            )}
                            <div className="flex flex-col overflow-hidden">
                              <span className="font-medium truncate">{file.name}</span>
                              <span className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                            </div>
                          </div>
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-gray-400 hover:text-red-500"
                            onClick={() => removeFile(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => router.push("/invoices")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              <FileText className="mr-2 h-4 w-4" />
              {loading ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </form>
      </Form>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent>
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

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Invoices"
        currentCount={getCurrentCount(FeatureModule.FINANCIAL)}
        limit={getLimit(FeatureModule.FINANCIAL)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Invoices')
        }}
      />

      <AddPaymentTermModal
        open={showAddTermModal}
        onClose={() => setShowAddTermModal(false)}
        onCreated={(term) => {
          setPaymentTermsList(prev => [...prev, term])
          form.setValue("paymentTerms", term.label)
        }}
        onUpdated={(term) => {
          setPaymentTermsList(prev => prev.map(t => t.id === term.id ? term : t))
        }}
        onDeleted={(id) => {
          setPaymentTermsList(prev => prev.filter(t => t.id !== id))
        }}
      />
    </div>
  )
}

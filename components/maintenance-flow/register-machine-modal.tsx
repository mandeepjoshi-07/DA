"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Cpu, FileText, Package, Loader2, ChevronsUpDown, Check,
  User, Phone, Mail, MapPin, Calendar, Clock, Info, AlertTriangle, X, ChevronDown,
} from "lucide-react"
import { format, addYears, addMonths, addWeeks, addDays } from "date-fns"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { PlacesAutocomplete } from "@/components/ui/places-autocomplete"
import { GoogleMapPicker } from "@/components/ui/google-map-picker"
import { DatePicker } from "@/components/ui/date-picker"

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : ""

interface RegisterMachineModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
  editContract?: any
}

interface ServiceItem {
  id: string
  name: string
  category: string
  qty: number
  unit: string
}

interface VisitRow {
  visitNo: number
  date: string
  assignedTo: string
  status?: string
}

const EMPTY_FORM = {
  serviceNo:        "",
  installationDate: "",
  endDate:          "",
  templateId:       "",
  templateName:     "",
  serviceType:      "",
  cost:             "",
  clientName:       "",
  clientPhone:      "",
  clientEmail:      "",
  clientAddress:    "",
  latitude:         null as number | null,
  longitude:        null as number | null,
  status:           "active",
  notes:            "",
}

const FREQUENCY_LABEL: Record<string, string> = {
  daily:     "Daily",
  weekly:    "Weekly",
  monthly:   "Monthly",
  quarterly: "Quarterly (every 3 months)",
  yearly:    "Yearly (annual)",
  custom:    "Custom interval",
}

function generateVisits(
  frequency: string,
  installationDate: string,
  options: { frequencyDays?: number; visitsPerYear?: number; endDate?: string } = {}
): VisitRow[] {
  if (!installationDate) return []
  const base = new Date(installationDate)

  // Duration in years — always minimum 1 year
  let totalYears = 1
  if (options.endDate) {
    const end = new Date(options.endDate)
    const diffDays = (end.getTime() - base.getTime()) / (1000 * 60 * 60 * 24)
    totalYears = Math.max(1, Math.ceil(diffDays / 365))
  }

  // Visits per year: from template override, else from frequency
  let vpy: number
  if (options.visitsPerYear && options.visitsPerYear > 0) {
    vpy = options.visitsPerYear
  } else {
    switch (frequency) {
      case "daily":     vpy = 365; break
      case "weekly":    vpy = 52;  break
      case "monthly":   vpy = 12;  break
      case "quarterly": vpy = 4;   break
      case "yearly":    vpy = 1;   break
      case "custom":
        vpy = options.frequencyDays && options.frequencyDays > 0
          ? Math.round(365 / options.frequencyDays)
          : 12
        break
      default: vpy = 12
    }
  }

  const totalVisits = vpy * totalYears
  const intervalDays = Math.round(365 / vpy)

  return Array.from({ length: totalVisits }, (_, i) => ({
    visitNo:    i + 1,
    date:       format(addDays(base, intervalDays * (i + 1)), "yyyy-MM-dd"),
    assignedTo: "",
  }))
}

function workerName(w: any) {
  return `${w.firstName || ""} ${w.lastName || ""}`.trim() || w.email || ""
}

function fmtCurrency(amount: number, currency?: string | null) {
  const curr = currency || "INR"
  try {
    return new Intl.NumberFormat(curr === "INR" ? "en-IN" : "en-US", {
      style: "currency", currency: curr, minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `₹${amount.toLocaleString()}`
  }
}

function VisitMultiAssign({ value, workers, onChange }: { value: string[]; workers: any[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const toggle = (id: string) => {
    onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id])
  }
  const label = value.length === 0
    ? "Select technician(s)..."
    : value.length === 1
      ? (() => { const w = workers.find(w => w.id === value[0]); return w ? `${w.firstName || ""} ${w.lastName || ""}`.trim() : value[0] })()
      : `${value.length} technicians selected`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`flex h-8 w-52 items-center justify-between rounded-md border border-input bg-background px-2 text-xs text-left focus:outline-none ${value.length === 0 ? "text-muted-foreground" : "text-foreground"}`}
        >
          <span className="truncate flex-1">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 ml-1 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1" align="start">
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {workers.map(w => {
            const checked = value.includes(w.id)
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => toggle(w.id)}
                className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-left hover:bg-muted transition-colors ${checked ? "bg-primary/5" : ""}`}
              >
                <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-muted-foreground"}`}>
                  {checked && <Check className="h-2.5 w-2.5 text-white" />}
                </div>
                <span className="truncate">{workerName(w)}</span>
                {w.role && <span className="ml-auto text-muted-foreground capitalize shrink-0">({w.role})</span>}
              </button>
            )
          })}
        </div>
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="w-full mt-1 text-[11px] text-muted-foreground hover:text-destructive text-center py-1 border-t">
            Clear all
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function RegisterMachineModal({ open, onOpenChange, onCreated, editContract }: RegisterMachineModalProps) {
  const { formatDate, getDatePlaceholder } = usePreferences()
  const isEditMode = !!editContract
  // Client selection
  const [clients, setClients]             = useState<any[]>([])
  const [clientsLoading, setClientsLoading] = useState(false)
  const [clientOpen, setClientOpen]       = useState(false)
  const [clientSearch, setClientSearch]   = useState("")
  const [selectedClient, setSelectedClient] = useState<any>(null)

  // Invoice selection
  const [allInvoices, setAllInvoices]     = useState<any[]>([])
  const [invoicesLoading, setInvoicesLoading] = useState(false)
  const [invoiceOpen, setInvoiceOpen]     = useState(false)
  const [invoiceSearch, setInvoiceSearch] = useState("")
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [invoiceDetailLoading, setInvoiceDetailLoading] = useState(false)

  // Service data
  const [items, setItems]                 = useState<ServiceItem[]>([])
  const [inventoryItems, setInventoryItems] = useState<ServiceItem[]>([])
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [noAcItems, setNoAcItems]         = useState(false)
  const [invCategoryMap, setInvCategoryMap] = useState<Record<string, string>>({})
  const [templates, setTemplates]         = useState<any[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null)
  const [workers, setWorkers]             = useState<any[]>([])
  const [visits, setVisits]               = useState<VisitRow[]>([])
  const [form, setForm]                   = useState(EMPTY_FORM)
  const [errors, setErrors]               = useState<Record<string, string>>({})
  const [submitting, setSubmitting]       = useState(false)

  const set = (key: keyof typeof form, val: string) => {
    setForm(f => ({ ...f, [key]: val }))
    setErrors(e => ({ ...e, [key]: "" }))
  }

  useEffect(() => {
    if (!open) return
    // Load clients
    setClientsLoading(true)
    api.get("/api/clients?limit=500&sortBy=name&sortOrder=asc", { suppressErrorToast: true } as any)
      .then(r => setClients(r.data.data?.data || r.data.data || []))
      .catch(() => {})
      .finally(() => setClientsLoading(false))

    // Load all invoices
    setInvoicesLoading(true)
    api.get("/api/invoices?limit=500&sortBy=createdAt&sortOrder=desc&invoiceType=SERVICE", { suppressErrorToast: true } as any)
      .then(r => setAllInvoices(r.data?.data?.items || r.data?.data || []))
      .catch(() => {})
      .finally(() => setInvoicesLoading(false))

    // Load inventory AC Systems as default items
    api.get("/api/inventory/stock?limit=500&sortBy=name&sortOrder=asc&category=AC+Systems", { suppressErrorToast: true } as any)
      .then(r => {
        const list: any[] = r.data?.data?.items || r.data?.data || []
        const mapped: ServiceItem[] = list.map((i: any) => ({
          id:       i.id,
          name:     i.name || "Unknown Item",
          category: i.category || "AC Systems",
          qty:      i.quantity || i.qty || 1,
          unit:     i.unit || "units",
        }))
        setInventoryItems(mapped)
        if (!editContract) {
          setItems(mapped)
          setSelectedItemIds(new Set())
        }
      })
      .catch(() => {})

    // Build name→category map for fallback category resolution on old invoices
    api.get("/api/inventory/items?limit=500", { suppressErrorToast: true } as any)
      .then(r => {
        const list: any[] = r.data?.data?.items || r.data?.data || []
        const map: Record<string, string> = {}
        list.forEach((i: any) => { if (i.name && i.category) map[i.name.toLowerCase().trim()] = i.category })
        setInvCategoryMap(map)
      })
      .catch(() => {})

    api.get("/api/maintenance-templates?all=true", { suppressErrorToast: true } as any)
      .then(r => {
        const d = r.data?.data
        setTemplates(Array.isArray(d) ? d : d?.items ?? d?.templates ?? [])
      })
      .catch(() => {})

    api.get("/api/maintenance-flow/contracts/next-number", { suppressErrorToast: true } as any)
      .then(r => set("serviceNo", r.data?.data || ""))
      .catch(() => {})

    api.get("/api/users?role=worker,technician", { suppressErrorToast: true } as any)
      .then(r => setWorkers(r.data?.data || r.data?.users || []))
      .catch(() => {})
  }, [open])

  // Pre-populate form in edit mode
  useEffect(() => {
    if (!open || !editContract) return
    const pc = (editContract.paidConfig as any) || {}
    setForm({
      serviceNo:        editContract.machineNo || "",
      installationDate: editContract.installationDate ? format(new Date(editContract.installationDate), "yyyy-MM-dd") : "",
      endDate:          editContract.warrantyEndDate   ? format(new Date(editContract.warrantyEndDate),   "yyyy-MM-dd") : "",
      templateId:       pc.templateId   || "",
      templateName:     pc.templateName || "",
      serviceType:      pc.serviceType  || "",
      cost:             pc.cost != null  ? String(pc.cost) : "",
      clientName:       editContract.clientName  || "",
      clientPhone:      editContract.clientPhone || "",
      clientEmail:      editContract.clientEmail || "",
      clientAddress:    editContract.location    || "",
      latitude:         editContract.latitude != null ? Number(editContract.latitude) : null,
      longitude:        editContract.longitude != null ? Number(editContract.longitude) : null,
      status:           editContract.status      || "active",
      notes:            editContract.notes       || "",
    })
    // Pre-select client (synthetic object so dropdown shows name)
    setSelectedClient({ id: pc.clientId || "", name: editContract.clientName || "" })
    if (pc.invoiceId) {
      // Set minimal invoice for immediate display, then fetch full details for amount/client/currency
      setSelectedInvoice({ id: pc.invoiceId, invoiceNumber: pc.invoiceNumber || pc.invoiceId })
      api.get(`/api/invoices/${pc.invoiceId}`, { suppressErrorToast: true } as any)
        .then(r => {
          const detail = r.data?.data
          if (detail) setSelectedInvoice((prev: any) => ({ ...(prev || {}), ...detail }))
        })
        .catch(() => {})
    }
    if (Array.isArray(pc.serviceItems)) {
      const mapped = pc.serviceItems.map((i: any, idx: number) => ({
        id: i.id || `edit-${idx}`, name: i.name || "", category: i.category || "AC Systems", qty: i.qty || 1, unit: i.unit || "units",
      }))
      setItems(mapped)
      setSelectedItemIds(new Set(mapped.map((i: any) => i.id)))
    }
    if (Array.isArray(pc.scheduledVisits)) {
      setVisits(pc.scheduledVisits.map((v: any) => ({
        visitNo: v.visitNo, date: v.date || "", assignedTo: v.assignedTo || "", status: v.status,
      })))
    }
    setErrors({})
  }, [open, editContract])

  // Set selectedTemplate when templates load in edit mode
  useEffect(() => {
    if (!isEditMode || !templates.length) return
    const pc = (editContract.paidConfig as any) || {}
    if (pc.templateId) {
      const tpl = templates.find((t: any) => t.id === pc.templateId)
      if (tpl) setSelectedTemplate(tpl)
    }
  }, [templates, isEditMode])

  // Re-generate visits when template, installation date, or end date changes (new mode only)
  useEffect(() => {
    if (isEditMode) return
    if (!selectedTemplate || !form.installationDate) { setVisits([]); return }
    const generated = generateVisits(selectedTemplate.frequency, form.installationDate, {
      frequencyDays: selectedTemplate.frequencyDays,
      visitsPerYear: selectedTemplate.visitsPerYear || undefined,
      endDate: form.endDate || undefined,
    })
    setVisits(generated)
  }, [selectedTemplate, form.installationDate, form.endDate])

  // Filter clients
  const filteredClients = clientSearch.trim()
    ? clients.filter(c =>
        c.name?.toLowerCase().includes(clientSearch.toLowerCase()) ||
        c.phone?.toLowerCase().includes(clientSearch.toLowerCase())
      )
    : clients

  // Filter invoices by selected client (client-side)
  const clientInvoices = useMemo(() => {
    if (!selectedClient) return []
    const name = selectedClient.name?.toLowerCase() || ""
    return allInvoices.filter(inv =>
      inv.clientName?.toLowerCase().includes(name) ||
      inv.project?.clientName?.toLowerCase().includes(name) ||
      (selectedClient.id && inv.clientId === selectedClient.id)
    )
  }, [allInvoices, selectedClient])

  const filteredInvoices = invoiceSearch.trim()
    ? clientInvoices.filter(inv =>
        inv.invoiceNumber?.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
        inv.project?.name?.toLowerCase().includes(invoiceSearch.toLowerCase())
      )
    : clientInvoices

  function selectClient(client: any) {
    setSelectedClient(client)
    setClientSearch("")
    setClientOpen(false)
    // Reset invoice and revert to inventory items when client changes
    setSelectedInvoice(null)
    setNoAcItems(false)
    setItems(inventoryItems)
    setSelectedItemIds(new Set())
    setForm(f => ({
      ...f,
      clientName:    client.name    || "",
      clientPhone:   client.phone   || "",
      clientEmail:   client.email   || "",
      clientAddress: "",
      latitude:      null,
      longitude:     null,
    }))
    setErrors(e => ({ ...e, client: "", invoice: "" }))
  }

  function handleClearInvoice() {
    setSelectedInvoice(null)
    setInvoiceSearch("")
    setNoAcItems(false)
    setItems(inventoryItems)
    setSelectedItemIds(new Set())
  }

  async function handleInvoiceSelect(invoice: any) {
    setInvoiceOpen(false)
    setInvoiceDetailLoading(true)
    try {
      const r = await api.get(`/api/invoices/${invoice.id}`, { suppressErrorToast: true } as any)
      const detail = r.data?.data
      setSelectedInvoice({ ...invoice, detail })

      const allInvoiceItems: ServiceItem[] = (detail?.items || []).map((i: any) => {
        const catFromDb = i.inventoryItem?.category
        const catFromMap = invCategoryMap[(i.description || "").toLowerCase().trim()]
        return {
          id:       i.id,
          name:     i.description || "Unknown Item",
          category: catFromDb || catFromMap || "—",
          qty:      i.quantity || 1,
          unit:     i.inventoryItem?.unit || "units",
        }
      })
      const acItems = allInvoiceItems.filter(i => i.category === "AC Systems")
      const displayItems = acItems.length > 0 ? acItems : allInvoiceItems
      setItems(displayItems)
      setSelectedItemIds(new Set())
      setNoAcItems(allInvoiceItems.length > 0 && acItems.length === 0)

      // Keep client info from selected client (already filled), but fill from invoice if missing
      setForm(f => ({
        ...f,
        clientName:    f.clientName    || detail?.clientName    || detail?.project?.clientName    || "",
        clientEmail:   f.clientEmail   || detail?.clientEmail   || detail?.project?.clientEmail   || "",
        clientPhone:   f.clientPhone   || detail?.clientPhone   || detail?.project?.clientPhone   || "",
        clientAddress: f.clientAddress || "",
      }))
      setErrors(e => ({ ...e, invoice: "" }))
    } catch {
      toast.error("Failed to load invoice details")
    } finally {
      setInvoiceDetailLoading(false)
    }
  }

  function onTemplateChange(templateId: string) {
    const tpl = templates.find(t => t.id === templateId)
    if (!tpl) {
      setSelectedTemplate(null)
      setVisits([])
      setForm(f => ({ ...f, templateId: "", templateName: "", serviceType: "", cost: "" }))
      return
    }
    setSelectedTemplate(tpl)
    setForm(f => ({
      ...f,
      templateId:   tpl.id,
      templateName: tpl.name,
      serviceType:  tpl.serviceType || "free",
      // For paid service type, cost must be filled manually — do not auto-fill from template
      cost:         tpl.serviceType === "paid" ? "" : (tpl.servicePrice != null ? String(tpl.servicePrice) : ""),
    }))
    setErrors(e => ({ ...e, templateId: "" }))
  }

  function updateVisit(visitNo: number, field: keyof VisitRow, value: string) {
    setVisits(prev => prev.map(v => v.visitNo === visitNo ? { ...v, [field]: value } : v))
  }


  function getDefaultEndDate(installationDate: string) {
    const base = installationDate ? new Date(installationDate) : new Date()
    return format(addYears(base, 1), "yyyy-MM-dd")
  }

  // Minimum end date = 1 year from installation date
  const minEndDate = useMemo(() => {
    if (!form.installationDate) return ""
    return format(addYears(new Date(form.installationDate), 1), "yyyy-MM-dd")
  }, [form.installationDate])

  function validate() {
    const errs: Record<string, string> = {}
    if (!selectedClient)        errs.client           = "Please select a client"
    if (items.length > 0 && selectedItemIds.size === 0) errs.items = "Please select at least one item"
    if (!form.installationDate) errs.installationDate = "Required"
    if (form.endDate && form.installationDate) {
      const minEnd = format(addYears(new Date(form.installationDate), 1), "yyyy-MM-dd")
      if (form.endDate < minEnd) {
        errs.endDate = "End date must be at least 1 year from installation date"
      }
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit() {
    if (!validate()) return
    setSubmitting(true)
    const endDate = form.endDate || getDefaultEndDate(form.installationDate)
    const selectedItems = items.filter(i => selectedItemIds.has(i.id))

    const buildPayload = (item: ServiceItem | null, serviceNo: string) => ({
      machineNo:        serviceNo,
      machineName:      item ? item.name : (selectedInvoice?.invoiceNumber ? `Service for ${selectedInvoice.invoiceNumber}` : "Service Record"),
      source:           "Service",
      clientName:       form.clientName,
      clientPhone:      form.clientPhone || null,
      clientEmail:      form.clientEmail || null,
      location:         form.clientAddress || null,
      latitude:         form.latitude,
      longitude:        form.longitude,
      installationDate: form.installationDate,
      warrantyEndDate:  endDate,
      status:           form.status,
      notes:            form.notes || null,
      freeMonths:       form.serviceType === "paid" ? 0 : 12,
      freeServiceCount: visits.filter(v => !v.status || v.status !== "done").length || visits.length || 4,
      alertDays:        7,
      paidConfig: {
        type:            "service",
        serviceType:     form.serviceType || "free",
        cost:            form.cost ? parseFloat(form.cost) : null,
        templateId:      form.templateId || null,
        templateName:    form.templateName || null,
        invoiceId:       selectedInvoice?.id || null,
        invoiceNumber:   selectedInvoice?.invoiceNumber || null,
        invoiceCurrency: selectedInvoice?.currency || null,
        clientId:        selectedClient?.id || null,
        serviceItems:    item ? [{ name: item.name, category: item.category, qty: item.qty, unit: item.unit }] : selectedItems.map(i => ({ name: i.name, category: i.category, qty: i.qty, unit: i.unit })),
        scheduledVisits: visits.map(v => {
          const existing = isEditMode ? (editContract.paidConfig as any)?.scheduledVisits?.find((x: any) => x.visitNo === v.visitNo) : null
          return {
            ...(existing || {}),
            visitNo:      v.visitNo,
            date:         v.date,
            assignedTo:   v.assignedTo || null,
            assignedName: v.assignedTo ? v.assignedTo.split(",").map((id: string) => workerName(workers.find(w => w.id === id.trim()) || {})).filter(Boolean).join(", ") : null,
          }
        }),
      },
    })

    try {
      if (isEditMode) {
        await api.post(`/api/maintenance-flow/contracts/${editContract.id}`, buildPayload(null, form.serviceNo))
        toast.success("Service updated successfully")
      } else if (selectedItems.length > 1) {
        // Create one contract per item
        for (const item of selectedItems) {
          const numRes = await api.get("/api/maintenance-flow/contracts/next-number", { suppressErrorToast: true } as any)
          const serviceNo = numRes.data?.data || form.serviceNo
          await api.post("/api/maintenance-flow/contracts", buildPayload(item, serviceNo))
        }
        toast.success(`${selectedItems.length} services created successfully`)
      } else {
        await api.post("/api/maintenance-flow/contracts", buildPayload(selectedItems[0] || null, form.serviceNo))
        toast.success("Service added successfully")
      }
      onCreated()
      handleClose(false)
    } catch {
      // global toast
    } finally {
      setSubmitting(false)
    }
  }

  function handleClose(val: boolean) {
    if (!val) {
      setSelectedClient(null)
      setSelectedInvoice(null)
      setSelectedTemplate(null)
      setClientSearch("")
      setInvoiceSearch("")
      setClientOpen(false)
      setInvoiceOpen(false)
      setItems([])
      setInventoryItems([])
      setSelectedItemIds(new Set())
      setNoAcItems(false)
      setVisits([])
      setForm(EMPTY_FORM)
      setErrors({})
    }
    onOpenChange(val)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden" onOpenAutoFocus={e => e.preventDefault()}>
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" />
            {isEditMode ? "Edit Service" : "Add Service"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 py-2 px-1 pr-2">

          {/* ── Step 1: Select Client ── */}
          <div className="space-y-1.5">
            <Label>Select Client <span className="text-red-500">*</span></Label>
            <Popover open={clientOpen} onOpenChange={setClientOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={clientOpen}
                  className={cn(
                    "w-full justify-between font-normal h-10",
                    errors.client && "border-red-500",
                    !selectedClient && "text-muted-foreground"
                  )}
                >
                  {selectedClient ? (
                    <span className="flex items-center gap-2">
                      <User className="h-4 w-4 text-primary shrink-0" />
                      <span className="font-medium">{selectedClient.name}</span>
                      {selectedClient.phone && (
                        <span className="text-muted-foreground text-xs">— {selectedClient.phone}</span>
                      )}
                    </span>
                  ) : (
                    <span>Select a client...</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search clients..."
                    value={clientSearch}
                    onValueChange={setClientSearch}
                  />
                  <CommandList className="max-h-60">
                    {clientsLoading ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading...
                      </div>
                    ) : filteredClients.length === 0 ? (
                      <CommandEmpty>No clients found.</CommandEmpty>
                    ) : (
                      <CommandGroup>
                        {filteredClients.map(c => (
                          <CommandItem
                            key={c.id}
                            value={c.id}
                            onSelect={() => selectClient(c)}
                            className="cursor-pointer"
                          >
                            <Check className={cn(
                              "mr-2 h-4 w-4 shrink-0",
                              selectedClient?.id === c.id ? "opacity-100" : "opacity-0"
                            )} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium">{c.name}</p>
                              {c.phone && <p className="text-xs text-muted-foreground">{c.phone}</p>}
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {errors.client && <p className="text-xs text-red-500">{errors.client}</p>}
          </div>

          {/* ── Step 2: Select Invoice (optional, filtered by client) ── */}
          {selectedClient && (
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                Select Invoice
                <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                <span className="text-xs text-muted-foreground font-normal">
                  — {invoicesLoading ? "loading..." : `${clientInvoices.length} found`}
                </span>
              </Label>
              <div className="flex gap-2">
                <Popover open={invoiceOpen} onOpenChange={setInvoiceOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={invoiceOpen}
                      disabled={invoicesLoading}
                      className={cn(
                        "flex-1 justify-between font-normal h-10",
                        !selectedInvoice && "text-muted-foreground"
                      )}
                    >
                      {invoicesLoading ? (
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" /> Loading...
                        </span>
                      ) : selectedInvoice ? (
                        <span className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary shrink-0" />
                          <span className="font-medium">{selectedInvoice.invoiceNumber}</span>
                          <span className="text-muted-foreground text-xs">
                            {fmtCurrency(Number(selectedInvoice.total || 0), selectedInvoice.currency)}
                          </span>
                        </span>
                      ) : clientInvoices.length === 0 ? (
                        <span>No invoices for this client</span>
                      ) : (
                        <span>Select an invoice...</span>
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  {clientInvoices.length > 0 && (
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder="Search by invoice no or project..."
                          value={invoiceSearch}
                          onValueChange={setInvoiceSearch}
                        />
                        <CommandList className="max-h-60">
                          {filteredInvoices.length === 0 ? (
                            <CommandEmpty>No invoices found.</CommandEmpty>
                          ) : (
                            <CommandGroup>
                              {filteredInvoices.map(inv => (
                                <CommandItem
                                  key={inv.id}
                                  value={inv.id}
                                  onSelect={() => handleInvoiceSelect(inv)}
                                  className="cursor-pointer"
                                >
                                  <Check className={cn(
                                    "mr-2 h-4 w-4 shrink-0",
                                    selectedInvoice?.id === inv.id ? "opacity-100" : "opacity-0"
                                  )} />
                                  <div className="flex-1 min-w-0">
                                    <span className="font-medium text-sm">{inv.invoiceNumber}</span>
                                    {inv.project?.name && (
                                      <span className="ml-2 text-xs text-muted-foreground">· {inv.project.name}</span>
                                    )}
                                  </div>
                                  <span className="text-xs text-muted-foreground shrink-0 ml-2">
                                    {fmtCurrency(Number(inv.total || 0), inv.currency)}
                                  </span>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          )}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  )}
                </Popover>
                {selectedInvoice && (
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={handleClearInvoice}
                    title="Clear invoice"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          )}

          {invoiceDetailLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading invoice details...
            </div>
          )}

          {/* Invoice summary card */}
          {selectedInvoice && !invoiceDetailLoading && (
            <div className="rounded-lg border bg-muted/30 p-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <p><span className="text-muted-foreground">Invoice:</span> <span className="font-medium">{selectedInvoice.invoiceNumber}</span></p>
              <p><span className="text-muted-foreground">Amount:</span> <span className="font-medium">{fmtCurrency(Number(selectedInvoice.total || 0), selectedInvoice.currency)}</span></p>
              {selectedInvoice.project?.name && (
                <p><span className="text-muted-foreground">Project:</span> {selectedInvoice.project.name}</p>
              )}
              {selectedInvoice.issueDate && (
                <p><span className="text-muted-foreground">Date:</span> {formatDate(selectedInvoice.issueDate)}</p>
              )}
            </div>
          )}

          {/* Client Info (auto-filled from client selection) */}
          {selectedClient && (
            <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Client Info</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5"><User className="h-3 w-3" /> Client Name</Label>
                  <Input value={form.clientName} readOnly className="bg-muted/50 text-sm" placeholder="—" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5"><Phone className="h-3 w-3" /> Phone</Label>
                  <Input value={form.clientPhone} readOnly className="bg-muted/50 text-sm" placeholder="—" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1.5"><Mail className="h-3 w-3" /> Email</Label>
                  <Input value={form.clientEmail} readOnly className="bg-muted/50 text-sm" placeholder="—" />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs flex items-center gap-1.5"><MapPin className="h-3 w-3" /> Site Address</Label>
                  <PlacesAutocomplete
                    value={form.clientAddress}
                    onChange={v => setForm(f => ({ ...f, clientAddress: v }))}
                    onPlaceSelect={(place: any) => {
                      setForm(f => ({
                        ...f,
                        clientAddress: place.formatted_address || place.name || f.clientAddress,
                        latitude: place.geometry?.location?.lat ?? f.latitude,
                        longitude: place.geometry?.location?.lng ?? f.longitude,
                      }))
                    }}
                    onLocationSelect={(lat: number, lng: number) => {
                      setForm(f => ({ ...f, latitude: lat, longitude: lng }))
                    }}
                    placeholder="Search or enter site address..."
                  />
                  <GoogleMapPicker
                    latitude={form.latitude ?? undefined}
                    longitude={form.longitude ?? undefined}
                    onLocationChange={(lat, lng) => setForm(f => ({ ...f, latitude: lat, longitude: lng }))}
                    onAddressChange={address => setForm(f => ({ ...f, clientAddress: address }))}
                    height="h-44"
                  />
                  {(form.latitude && form.longitude) && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {Number(form.latitude).toFixed(6)}, {Number(form.longitude).toFixed(6)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── Items (selectable) ── */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                Items
                <span className="text-xs text-muted-foreground font-normal ml-1">
                  {selectedInvoice ? "(AC Systems, from invoice)" : "(AC Systems, from inventory)"}
                </span>
                {items.length > 0 && (
                  <span className="ml-2 text-xs font-semibold text-primary">{selectedItemIds.size}/{items.length} selected</span>
                )}
              </p>
              {items.length > 1 && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() => {
                    if (selectedItemIds.size === items.length) setSelectedItemIds(new Set())
                    else setSelectedItemIds(new Set(items.map(i => i.id)))
                  }}
                >
                  {selectedItemIds.size === items.length ? "Deselect All" : "Select All"}
                </button>
              )}
            </div>
            {noAcItems ? (
              <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 px-4 py-3">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  This invoice has no <span className="font-semibold">AC Systems</span> items. Showing all invoice items instead.
                </p>
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-5 text-muted-foreground text-sm border rounded-lg border-dashed">
                <Package className="h-6 w-6 mx-auto mb-1.5 opacity-30" />
                {selectedInvoice ? "No items on this invoice." : "No AC Systems items found in inventory."}
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10 pl-3">
                        <input
                          type="checkbox"
                          checked={selectedItemIds.size === items.length}
                          onChange={e => setSelectedItemIds(e.target.checked ? new Set(items.map(i => i.id)) : new Set())}
                          className="rounded border-border accent-primary cursor-pointer"
                        />
                      </TableHead>
                      <TableHead>Item Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="w-16 text-center">Qty</TableHead>
                      <TableHead className="w-16">Unit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map(item => {
                      const checked = selectedItemIds.has(item.id)
                      return (
                        <TableRow
                          key={item.id}
                          className={`cursor-pointer transition-colors ${checked ? "" : "opacity-50 bg-muted/20"}`}
                          onClick={() => {
                            setSelectedItemIds(prev => {
                              const next = new Set(prev)
                              if (next.has(item.id)) next.delete(item.id)
                              else next.add(item.id)
                              return next
                            })
                          }}
                        >
                          <TableCell className="pl-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="rounded border-border accent-primary cursor-pointer"
                            />
                          </TableCell>
                          <TableCell className="font-medium text-sm">{item.name}</TableCell>
                          <TableCell>
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-700">
                              {item.category}
                            </span>
                          </TableCell>
                          <TableCell className="text-center text-sm">{item.qty}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{item.unit}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          {errors.items && <p className="text-xs text-red-500">{errors.items}</p>}

          {/* ── Service Details ── */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Service Number</Label>
              <Input value={form.serviceNo} readOnly className="bg-muted/50 font-mono text-sm" />
            </div>

            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Installation Date <span className="text-red-500">*</span>
              </Label>
              <DatePicker
                value={strToDate(form.installationDate)}
                onChange={d => set("installationDate", dateToStr(d))}
                className={errors.installationDate ? "border-red-500" : ""}
              />
              {errors.installationDate && <p className="text-xs text-red-500">{errors.installationDate}</p>}
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                End Date
                <span className="text-xs text-muted-foreground font-normal">(optional, default 1 year)</span>
              </Label>
              <DatePicker
                value={strToDate(form.endDate)}
                onChange={d => set("endDate", dateToStr(d))}
                disabled={minEndDate ? (date) => {
                  const minDate = new Date(minEndDate + "T00:00:00")
                  return date < minDate
                } : undefined}
                className={errors.endDate ? "border-red-500" : ""}
              />
              {errors.endDate
                ? <p className="text-xs text-red-500">{errors.endDate}</p>
                : minEndDate && !form.endDate && (
                    <p className="text-xs text-muted-foreground">
                      Min: {formatDate(minEndDate)}
                      {visits.length > 0 ? ` (covers all ${visits.length} visits)` : ""}
                    </p>
                  )
              }
            </div>

            <div className="space-y-1">
              <Label>Maintenance Template</Label>
              <Select value={form.templateId} onValueChange={onTemplateChange}>
                <SelectTrigger><SelectValue placeholder="Select template..." /></SelectTrigger>
                <SelectContent>
                  {(templates || []).map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                      <span className="ml-2 text-xs text-muted-foreground capitalize">({t.serviceType})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Service Type</Label>
              <Select
                value={form.serviceType || "free"}
                onValueChange={v => setForm(f => ({ ...f, serviceType: v, cost: v === "free" ? "" : f.cost }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.serviceType === "paid" && (
              <div className="space-y-1">
                <Label>
                  Cost <span className="text-red-500">*</span>
                  {selectedInvoice?.currency && selectedInvoice.currency !== "INR" && (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">({selectedInvoice.currency})</span>
                  )}
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none select-none">
                    {(() => {
                      const curr = selectedInvoice?.currency || "INR"
                      try { return new Intl.NumberFormat("en", { style: "currency", currency: curr, minimumFractionDigits: 0, maximumFractionDigits: 0 }).formatToParts(0).find(p => p.type === "currency")?.value || curr } catch { return "₹" }
                    })()}
                  </span>
                  <Input
                    type="number"
                    value={form.cost}
                    onChange={e => set("cost", e.target.value)}
                    placeholder="0.00"
                    className="pl-8"
                  />
                </div>
              </div>
            )}
          </div>

          {/* ── Template Info Card ── */}
          {selectedTemplate && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-primary shrink-0" />
                <p className="text-sm font-semibold text-primary">{selectedTemplate.name} — Schedule Info</p>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs mt-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>Frequency:</span>
                  <span className="text-foreground font-medium">
                    {FREQUENCY_LABEL[selectedTemplate.frequency] || selectedTemplate.frequency}
                    {selectedTemplate.frequency === "custom" && selectedTemplate.frequencyDays
                      ? ` (every ${selectedTemplate.frequencyDays} days)` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <span>Service Type:</span>
                  <span className="text-foreground font-medium capitalize">{selectedTemplate.serviceType || "—"}</span>
                </div>
                {selectedTemplate.servicePrice != null && selectedTemplate.serviceType !== "paid" && (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span>Price:</span>
                    <span className="text-foreground font-medium">{fmtCurrency(Number(selectedTemplate.servicePrice), selectedInvoice?.currency)}</span>
                  </div>
                )}
                {selectedTemplate.description && (
                  <div className="col-span-2 text-muted-foreground leading-relaxed mt-0.5">
                    {selectedTemplate.description}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Scheduled Visits ── */}
          {visits.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">
                    Service Visits
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      ({visits.length} visit{visits.length !== 1 ? "s" : ""} scheduled)
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Adjust dates and assign technicians per visit.</p>
                </div>
                <div />
              </div>

              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Visit</TableHead>
                      <TableHead>Scheduled Date</TableHead>
                      <TableHead>Assign To</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visits.map(v => {
                      const isDone = v.status === "done"
                      return (
                        <TableRow key={v.visitNo} className={isDone ? "opacity-60 bg-muted/20" : ""}>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-8 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                                S{v.visitNo}
                              </span>
                              {isDone && <span className="text-[10px] font-semibold text-green-700 bg-green-100 px-1.5 py-0.5 rounded-full">Done</span>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <DatePicker
                              value={strToDate(v.date)}
                              onChange={d => updateVisit(v.visitNo, "date", dateToStr(d))}
                              disabled={isDone}
                              className="h-8 w-40 font-normal"
                            />
                          </TableCell>
                          <TableCell>
                            {isDone ? (
                              <span className="text-xs text-muted-foreground">
                                {v.assignedTo ? v.assignedTo.split(",").map((id: string) => workerName(workers.find(w => w.id === id.trim()) || {})).filter(Boolean).join(", ") || v.assignedTo : "—"}
                              </span>
                            ) : (
                              <VisitMultiAssign
                                value={v.assignedTo ? v.assignedTo.split(",").map((s: string) => s.trim()).filter(Boolean) : []}
                                workers={workers}
                                onChange={ids => updateVisit(v.visitNo, "assignedTo", ids.join(","))}
                              />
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

          {/* ── Notes ── */}
          <div className="space-y-1">
            <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} placeholder="Any additional notes..." />
          </div>

        </div>

        <DialogFooter className="shrink-0 pt-3 border-t">
          <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : isEditMode ? "Save Changes" : "Add Service"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

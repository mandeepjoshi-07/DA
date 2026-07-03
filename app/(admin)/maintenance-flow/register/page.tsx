"use client"

import React from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { toast } from "sonner"
import {
  Loader2, Plus, Wrench, Search, FileText, Edit, Trash2,
  Phone, Mail, User, MapPin, CheckCircle2, Clock, AlertCircle,
  ChevronDown, ChevronRight, CalendarCheck, Package, Check,
  Eye, X, Camera, ImagePlus, RefreshCw,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { RegisterMachineModal } from "@/components/maintenance-flow/register-machine-modal"
import { AddServiceModal } from "@/components/maintenance-flow/add-service-modal"
import { EditProjectServiceModal } from "@/components/maintenance-flow/edit-project-service-modal"
import { ScrollableTable } from "@/components/ui/scrollable-table"

// ── helpers ──────────────────────────────────────────────────────────────────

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


function getVisitStatus(date: string | null, status: string | null | undefined) {
  if (status === "done") return { type: "done" as const, diff: 0 }
  if (!date) return { type: "notset" as const, diff: 0 }
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(date); d.setHours(0, 0, 0, 0)
  const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000)
  if (diff < 0)  return { type: "overdue" as const, diff }
  if (diff === 0) return { type: "today" as const, diff: 0 }
  if (diff <= 7)  return { type: "soon" as const, diff }
  return { type: "upcoming" as const, diff }
}

const VISIT_COLORS = [
  { border: "border-sky-300 dark:border-sky-700",         bg: "bg-sky-50 dark:bg-sky-900/20",         text: "text-sky-700 dark:text-sky-300",         dot: "bg-sky-400"     },
  { border: "border-emerald-300 dark:border-emerald-700", bg: "bg-emerald-50 dark:bg-emerald-900/20", text: "text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500" },
  { border: "border-amber-300 dark:border-amber-700",     bg: "bg-amber-50 dark:bg-amber-900/20",     text: "text-amber-700 dark:text-amber-300",     dot: "bg-amber-400"   },
  { border: "border-rose-300 dark:border-rose-700",       bg: "bg-rose-50 dark:bg-rose-900/20",       text: "text-rose-700 dark:text-rose-300",       dot: "bg-rose-400"    },
  { border: "border-violet-300 dark:border-violet-700",   bg: "bg-violet-50 dark:bg-violet-900/20",   text: "text-violet-700 dark:text-violet-300",   dot: "bg-violet-400" },
  { border: "border-orange-300 dark:border-orange-700",   bg: "bg-orange-50 dark:bg-orange-900/20",   text: "text-orange-700 dark:text-orange-300",   dot: "bg-orange-400" },
]
function visitColor(i: number) { return VISIT_COLORS[i % VISIT_COLORS.length] }

function VisitChip({ date, status }: { date: string | null; status?: string | null }) {
  const { formatDate } = usePreferences()
  const fmtShort = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  const s = getVisitStatus(date, status)
  if (s.type === "done")
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 bg-green-100 dark:bg-green-900/40 dark:text-green-400 rounded-md px-1.5 py-0.5 whitespace-nowrap"><CheckCircle2 className="h-3 w-3" />Done</span>
  if (s.type === "notset") return <span className="text-[11px] text-muted-foreground">—</span>
  if (s.type === "overdue")
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-100 dark:bg-red-900/40 dark:text-red-400 rounded-md px-1.5 py-0.5 whitespace-nowrap"><AlertCircle className="h-3 w-3" />{Math.abs(s.diff)}d</span>
  if (s.type === "today")
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 rounded-md px-1.5 py-0.5 whitespace-nowrap"><Clock className="h-3 w-3" />Today</span>
  if (s.type === "soon")
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400 rounded-md px-1.5 py-0.5 whitespace-nowrap"><Clock className="h-3 w-3" />In {s.diff}d</span>
  return <span className="text-[11px] text-muted-foreground whitespace-nowrap">{fmtShort(date)}</span>
}

// ── main component ────────────────────────────────────────────────────────────

export default function ServiceRegisterPage() {
  const { formatDate, getDatePlaceholder } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  const fmtShort = fmt
  const [contracts, setContracts]   = React.useState<any[]>([])
  const [total, setTotal]           = React.useState(0)
  const [loading, setLoading]       = React.useState(true)
  const [search, setSearch]         = React.useState("")
  const [filterType, setFilterType]     = React.useState("all")
  const [filterStatus, setFilterStatus] = React.useState("all")
  const [page, setPage]             = React.useState(1)
  const [pageSize, setPageSize]     = React.useState(10)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  // Choice dialog + modals
  const [showChoiceDialog, setShowChoiceDialog] = React.useState(false)
  const [showRegister, setShowRegister]         = React.useState(false)
  const [showAddService, setShowAddService]     = React.useState(false)

  // Edit
  const [editContract, setEditContract]       = React.useState<any>(null)
  const [showEditIndividual, setShowEditIndividual] = React.useState(false)
  const [showEditService, setShowEditService]       = React.useState(false)
  const [showEditProject, setShowEditProject]       = React.useState(false)

  function handleEdit(contract: any) {
    setEditContract(contract)
    const type = (contract.paidConfig as any)?.type
    if (type === "service")  setShowEditService(true)
    else if (type === "project") setShowEditProject(true)
    else setShowEditIndividual(true)
  }

  // Service Report
  const [serviceReport, setServiceReport] = React.useState<{ visit: any; label: string; clientName: string; contract: any } | null>(null)

  // Delete
  const [deleteId, setDeleteId]   = React.useState<string | null>(null)
  const [deleting, setDeleting]   = React.useState(false)

  // Mark done – step 1
  const [confirmDone, setConfirmDone] = React.useState<{ contractId: string; visitNo: number; label: string; contract: any } | null>(null)
  // Mark done – step 2
  const [showCompletion, setShowCompletion]   = React.useState(false)
  const [timeTaken, setTimeTaken]             = React.useState("")
  const [completionNotes, setCompletionNotes] = React.useState("")
  const [partsEnabled, setPartsEnabled]       = React.useState(false)
  const [parts, setParts]                     = React.useState<{ id: string; name: string; qtyStr: string; priceStr: string }[]>([])
  const [inventoryItems, setInventoryItems]   = React.useState<any[]>([])
  const [partPopovers, setPartPopovers]       = React.useState<Record<string, boolean>>({})
  const [partSearches, setPartSearches]       = React.useState<Record<string, string>>({})
  const [markingDone, setMarkingDone]         = React.useState(false)
  const [beforeImages, setBeforeImages]       = React.useState<any[]>([])
  const [afterImages, setAfterImages]         = React.useState<any[]>([])
  const [uploadingImg, setUploadingImg]       = React.useState<"before" | "after" | null>(null)
  const [completionErrors, setCompletionErrors] = React.useState<Record<string, string>>({})

  // Tax config from company settings
  const [taxConfig, setTaxConfig] = React.useState<{ taxRateDefault?: number; taxType?: string; taxCountry?: string } | null>(null)

  // Renew
  const [renewContract, setRenewContract]         = React.useState<any>(null)
  const [renewInstallDate, setRenewInstallDate]   = React.useState("")
  const [renewEndDate, setRenewEndDate]           = React.useState("")
  const [renewTemplateId, setRenewTemplateId]     = React.useState("")
  const [renewVisitsPerYear, setRenewVisitsPerYear] = React.useState("4")
  const [renewServiceType, setRenewServiceType]   = React.useState("free")
  const [renewCost, setRenewCost]                 = React.useState("")
  const [renewCurrency, setRenewCurrency]         = React.useState("INR")
  const [renewing, setRenewing]                   = React.useState(false)
  const [templates, setTemplates]                 = React.useState<any[]>([])

  // ── data loading ──────────────────────────────────────────────────────────

  const load = React.useCallback(async (q?: string, pg?: number, ps?: number) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (q) params.set("search", q)
      params.set("page", String(pg ?? page))
      params.set("limit", String(ps ?? pageSize))
      const r = await api.get(`/api/maintenance-flow/contracts?${params}`)
      setContracts(r.data.data || [])
      setTotal(r.data.total || 0)
    } catch {
      toast.error("Failed to load service records")
    } finally {
      setLoading(false)
    }
  }, [page, pageSize])

  React.useEffect(() => { load() }, [load])

  React.useEffect(() => {
    api.get("/api/inventory?limit=500&category=all", { suppressErrorToast: true } as any)
      .then(r => setInventoryItems(r.data?.data?.items || r.data?.data || []))
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    fetch("/api/company/tax-config")
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setTaxConfig(d.data) })
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    api.get("/api/maintenance-templates?all=true", { suppressErrorToast: true } as any)
      .then(r => {
        const d = r.data?.data
        setTemplates(Array.isArray(d) ? d : d?.items ?? d?.templates ?? [])
      })
      .catch(() => {})
  }, [])

  // ── max visits across all contracts (for column count) ────────────────────

  const maxVisits = React.useMemo(() => {
    let m = 0
    for (const c of contracts) {
      const pc = c.paidConfig as any
      const n = Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits.length : 0
      if (n > m) m = n
    }
    return Math.min(m, 12)
  }, [contracts])

  // ── helpers ───────────────────────────────────────────────────────────────

  function getVisits(c: any): any[] {
    const pc = c.paidConfig as any
    return Array.isArray(pc?.scheduledVisits) ? pc.scheduledVisits : []
  }

  function getServiceType(c: any): string {
    const pc = c.paidConfig as any
    if (pc?.serviceType) return pc.serviceType
    if (c.freeMonths > 0) return "free"
    return "—"
  }

  function getAmount(c: any): string | null {
    const pc = c.paidConfig as any
    if (pc?.cost != null) return fmtCurrency(Number(pc.cost), pc?.invoiceCurrency)
    return null
  }

  function getItems(c: any): any[] {
    const pc = c.paidConfig as any
    return Array.isArray(pc?.serviceItems) ? pc.serviceItems : []
  }

  // ── delete ────────────────────────────────────────────────────────────────

  async function handleDelete() {
    if (!deleteId) return
    setDeleting(true)
    try {
      await api.delete(`/api/maintenance-flow/contracts/${deleteId}`)
      toast.success("Service record deleted")
      setDeleteId(null)
      load(search || undefined)
    } catch {
      // global toast
    } finally {
      setDeleting(false)
    }
  }

  // ── renew ─────────────────────────────────────────────────────────────────

  function openRenew(contract: any) {
    setRenewContract(contract)
    const today = new Date().toISOString().split("T")[0]
    const oneYearLater = new Date(); oneYearLater.setFullYear(oneYearLater.getFullYear() + 1)
    setRenewInstallDate(today)
    setRenewEndDate(oneYearLater.toISOString().split("T")[0])
    const pc = contract.paidConfig as any
    setRenewTemplateId(pc?.templateId || "")
    setRenewServiceType(pc?.serviceType || "free")
    setRenewCost("")
    setRenewCurrency(pc?.invoiceCurrency || "INR")
  }

  async function handleRenew() {
    if (!renewContract || !renewEndDate || !renewInstallDate) return
    setRenewing(true)
    try {
      await api.patch(`/api/maintenance-flow/contracts/${renewContract.id}/renew`, {
        newInstallationDate: renewInstallDate,
        newEndDate:          renewEndDate,
        templateId:          renewTemplateId || null,
        serviceType:         renewServiceType,
        cost:                renewServiceType === "paid" && renewCost ? Number(renewCost) : null,
        invoiceCurrency:     renewCurrency,
      })
      toast.success("Service renewed successfully")
      setRenewContract(null)
      load(search || undefined)
    } catch {
      // global toast
    } finally {
      setRenewing(false)
    }
  }

  // ── mark done ─────────────────────────────────────────────────────────────

  function openMarkDone(contractId: string, visitNo: number, label: string, contract: any) {
    setConfirmDone({ contractId, visitNo, label, contract })
    setShowCompletion(false)
    setTimeTaken("")
    setCompletionNotes("")
    setPartsEnabled(false)
    setParts([])
    setCompletionErrors({})
    const v = getVisits(contract).find((x: any) => x.visitNo === visitNo)
    const alreadyDone = v?.status === "completed" || v?.completedAt
    setBeforeImages(alreadyDone ? (v?.beforeImages || []) : [])
    setAfterImages(alreadyDone ? (v?.afterImages || []) : [])
  }

  async function handleUploadImage(type: "before" | "after", file: File) {
    if (!confirmDone) return
    setUploadingImg(type)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("type", type)
      const r = await api.post(
        `/api/maintenance-flow/contracts/${confirmDone.contractId}/visit/${confirmDone.visitNo}/images`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      )
      if (type === "before") { setBeforeImages(prev => [...prev, r.data.data]); setCompletionErrors(e => ({ ...e, beforeImages: "" })) }
      else { setAfterImages(prev => [...prev, r.data.data]); setCompletionErrors(e => ({ ...e, afterImages: "" })) }
    } catch {
      toast.error("Image upload failed")
    } finally {
      setUploadingImg(null)
    }
  }

  async function handleRemoveImage(type: "before" | "after", filename: string) {
    if (!confirmDone) return
    try {
      await api.post(
        `/api/maintenance-flow/contracts/${confirmDone.contractId}/visit/${confirmDone.visitNo}/images/remove`,
        { type, filename }
      )
      if (type === "before") setBeforeImages(prev => prev.filter(img => img.filename !== filename))
      else setAfterImages(prev => prev.filter(img => img.filename !== filename))
    } catch {
      toast.error("Failed to remove image")
    }
  }

  function addPart() {
    setParts(p => [...p, { id: `p-${Date.now()}`, name: "", qtyStr: "", priceStr: "" }])
  }

  function removePart(id: string) {
    setParts(p => p.filter(x => x.id !== id))
  }

  function updatePart(id: string, field: string, value: string) {
    setParts(p => p.map(x => x.id === id ? { ...x, [field]: value } : x))
  }

  const partsSubtotal = parts.reduce((sum, p) => sum + (parseFloat(p.priceStr) || 0) * (parseFloat(p.qtyStr) || 0), 0)

  // Derived from the contract being completed
  const completionPc         = confirmDone ? (confirmDone.contract.paidConfig as any) : null
  const completionCurrency   = completionPc?.invoiceCurrency || null
  const completionIsINR      = !completionCurrency || completionCurrency === "INR"
  const isIndiaTax           = completionIsINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
  const GST_RATE             = isIndiaTax ? (taxConfig?.taxRateDefault || 0) / 100 : 0
  const partsGst             = isIndiaTax && partsEnabled ? partsSubtotal * GST_RATE : 0
  const partsTotal           = partsSubtotal + partsGst
  const completionIsPaid     = completionPc?.serviceType === "paid"
  const completionServiceCost = completionIsPaid && completionPc?.cost != null ? Number(completionPc.cost) : 0
  const completionGrandTotal  = completionServiceCost + partsTotal

  async function confirmCompletion() {
    if (!confirmDone) return
    const errs: Record<string, string> = {}

    if (!timeTaken || parseFloat(timeTaken) <= 0) errs.timeTaken = "Time taken is required"

    if (partsEnabled) {
      parts.forEach((p, i) => {
        if (!p.name.trim()) errs[`part_name_${i}`] = "Item name is required"
        if (!p.qtyStr || parseFloat(p.qtyStr) <= 0) errs[`part_qty_${i}`] = "Required"
        if (!p.priceStr || parseFloat(p.priceStr) <= 0) errs[`part_price_${i}`] = "Required"
      })
      if (parts.length === 0) errs.parts = "Add at least one part"
    }

    if (beforeImages.length === 0) errs.beforeImages = "At least one before photo is required"
    if (afterImages.length === 0) errs.afterImages = "At least one after photo is required"

    setCompletionErrors(errs)
    if (Object.keys(errs).length > 0) return
    setMarkingDone(true)
    try {
      await api.post(`/api/maintenance-flow/contracts/${confirmDone.contractId}/visit`, {
        visitNo:   confirmDone.visitNo,
        timeTaken: timeTaken ? parseFloat(timeTaken) : null,
        notes:     completionNotes || null,
        parts:     partsEnabled && parts.length > 0
          ? parts.map(p => ({ name: p.name, qty: parseFloat(p.qtyStr) || 1, price: parseFloat(p.priceStr) || 0 }))
          : null,
      })
      toast.success(`${confirmDone.label} marked as done`)
      setConfirmDone(null)
      setShowCompletion(false)
      load(search || undefined)
    } catch {
      // global toast
    } finally {
      setMarkingDone(false)
    }
  }

  // ── render ────────────────────────────────────────────────────────────────

  const displayedContracts = React.useMemo(() => {
    return contracts.filter(c => {
      const typeMatch   = filterType === "all" || (c.paidConfig as any)?.type === filterType
      const statusMatch = filterStatus === "all" || c.status === filterStatus
      return typeMatch && statusMatch
    })
  }, [contracts, filterType, filterStatus])

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Wrench className="h-5 w-5" /> Service Management
            </h1>
            <PageInfoTooltip pageKey="maintenance-flow-register" />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{total} service record{total !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={() => setShowChoiceDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Service
        </Button>
      </div>

      {/* Search + Filter */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by service no, client..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); load(e.target.value || undefined, 1, pageSize) }}
                className="pl-9"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="Service Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="project">Project</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="service">Service</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full sm:w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : displayedContracts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
          <Wrench className="h-10 w-10 mb-3 opacity-25" />
          <p className="font-medium">{(filterType !== "all" || filterStatus !== "all") ? "No records for this filter" : "No service records found"}</p>
          {(filterType !== "all" || filterStatus !== "all")
            ? <Button variant="outline" size="sm" className="mt-4" onClick={() => { setFilterType("all"); setFilterStatus("all") }}>Clear Filters</Button>
            : <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowChoiceDialog(true)}>Add your first service</Button>
          }
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
        <ScrollableTable>
          <Table style={{ minWidth: `${900 + maxVisits * 80}px` }}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-9" />
                <TableHead className="w-8">#</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="whitespace-nowrap">Service No</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="whitespace-nowrap">Service Period</TableHead>
                <TableHead>Status</TableHead>
                {Array.from({ length: maxVisits }, (_, i) => (
                  <TableHead key={i} className="w-[80px]">S{i + 1}</TableHead>
                ))}
                <TableHead className="text-right w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedContracts.map((c, idx) => {
                const visits    = getVisits(c)
                const amount    = getAmount(c)
                const svcType   = getServiceType(c)
                const isExpanded = expandedId === c.id
                const installStart = c.installationDate ? fmtShort(c.installationDate) : "—"
                const effectiveEnd = c.warrantyEndDate || (c.installationDate ? new Date(new Date(c.installationDate).setFullYear(new Date(c.installationDate).getFullYear() + 1)).toISOString() : null)
                const installEnd   = effectiveEnd ? fmtShort(effectiveEnd) : "—"
                const isExpired    = effectiveEnd && new Date(effectiveEnd) < new Date()
                const allVisitsDone = visits.length > 0 && visits.every((v: any) => v.status === "done")
                const showRenew   = isExpired || allVisitsDone

                return (
                  <React.Fragment key={c.id}>
                    <TableRow
                      className={`cursor-pointer hover:bg-muted/50 ${isExpanded ? "bg-muted/30" : ""}`}
                      onClick={() => setExpandedId(isExpanded ? null : c.id)}
                    >
                      <TableCell className="text-muted-foreground">
                        {isExpanded
                          ? <ChevronDown className="h-4 w-4 text-primary" />
                          : <ChevronRight className="h-4 w-4" />}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell>
                        <p className="font-semibold text-foreground">{c.clientName || <span className="text-muted-foreground italic font-normal">No client</span>}</p>
                        {c.clientPhone && <p className="text-xs text-muted-foreground mt-0.5">{c.clientPhone}</p>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono whitespace-nowrap">{c.machineNo}</TableCell>
                      <TableCell className="font-semibold text-foreground whitespace-nowrap">
                        {amount || <span className="text-muted-foreground font-normal">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-[11px] font-semibold capitalize border-0 ${
                          svcType === "paid" ? "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400"
                          : svcType === "amc" ? "bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-400"
                          : "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
                        }`}>{svcType}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {installStart} – {installEnd}
                      </TableCell>
                      <TableCell>
                        <Badge className={`border-0 ${
                          c.status === "inactive"
                            ? "bg-slate-100 text-slate-600 dark:bg-slate-800/30 dark:text-slate-400"
                            : "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400"
                        }`}>
                          {c.status === "inactive" ? "Inactive" : "Active"}
                        </Badge>
                      </TableCell>
                      {Array.from({ length: maxVisits }, (_, i) => {
                        const v = visits[i]
                        return (
                          <TableCell key={i}>
                            {v ? <VisitChip date={v.date} status={v.status} /> : <span className="text-muted-foreground text-[11px]">—</span>}
                          </TableCell>
                        )
                      })}
                      <TableCell className="w-[80px]" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-end items-center gap-1">
                          {showRenew && (
                            <button
                              className="p-1.5 rounded-md hover:bg-green-50 dark:hover:bg-green-900/30 transition-colors"
                              onClick={() => openRenew(c)}
                              title={allVisitsDone && !isExpired ? "All visits done — Renew Service" : "Renew Service"}
                            >
                              <RefreshCw className="h-3.5 w-3.5 text-green-500" />
                            </button>
                          )}
                          {!allVisitsDone && (
                            <button className="p-1.5 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors" onClick={() => handleEdit(c)} title="Edit">
                              <Edit className="h-3.5 w-3.5 text-blue-400" />
                            </button>
                          )}
                          <button className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors" onClick={() => setDeleteId(c.id)} title="Delete">
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>

                    {/* ── Expanded row ── */}
                    {isExpanded && (
                      <TableRow className="bg-muted/10 hover:bg-muted/10">
                        <TableCell colSpan={9 + maxVisits} className="px-5 py-5">
                          <div className="flex gap-4 items-start">

                            {/* ── Left sidebar: Contact + Items ── */}
                            <div className="shrink-0 w-52 space-y-3">
                              {/* Contact card */}
                              <div className="bg-background border rounded-xl p-3.5 space-y-2.5">
                                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Contact</p>
                                <div className="space-y-1.5">
                                  {c.clientName && (
                                    <div className="flex items-start gap-2">
                                      <User className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                                      <span className="text-sm font-medium leading-tight">{c.clientName}</span>
                                    </div>
                                  )}
                                  {c.clientPhone && (
                                    <div className="flex items-center gap-2">
                                      <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                      <a href={`tel:${c.clientPhone}`} className="text-primary hover:underline text-xs">{c.clientPhone}</a>
                                    </div>
                                  )}
                                  {c.clientEmail && (
                                    <div className="flex items-center gap-2">
                                      <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                      <a href={`mailto:${c.clientEmail}`} className="text-primary hover:underline text-xs truncate">{c.clientEmail}</a>
                                    </div>
                                  )}
                                  {c.location && (
                                    <div className="flex items-start gap-2">
                                      <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                                      <span className="text-xs text-muted-foreground leading-snug">{c.location}</span>
                                    </div>
                                  )}
                                  {!c.clientName && !c.clientPhone && !c.clientEmail && (
                                    <p className="text-xs text-muted-foreground italic">No contact details</p>
                                  )}
                                </div>
                                {amount && (
                                  <div className="pt-2 border-t">
                                    <span className="text-sm font-semibold">{amount}</span>
                                  </div>
                                )}
                                {c.notes && (
                                  <div className="pt-2 border-t">
                                    <p className="text-xs text-muted-foreground leading-relaxed">{c.notes}</p>
                                  </div>
                                )}
                              </div>

                              {/* Items card */}
                              {getItems(c).length > 0 && (
                                <div className="bg-background border rounded-xl p-3.5 space-y-2.5">
                                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Items <span className="normal-case font-normal">({getItems(c).length})</span>
                                  </p>
                                  <div className="space-y-1.5">
                                    {getItems(c).map((item: any, i: number) => (
                                      <div key={i} className="flex items-start gap-1.5">
                                        <span className="inline-block mt-1.5 h-1.5 w-1.5 rounded-full bg-teal-400 shrink-0" />
                                        <div>
                                          <p className="text-xs font-medium leading-tight">{item.name}</p>
                                          <p className="text-[11px] text-muted-foreground">
                                            {[item.category !== "—" && item.category, item.qty && `${item.qty} ${item.unit || "pcs"}`].filter(Boolean).join(" · ")}
                                          </p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* ── Right: Visit cards grid ── */}
                            <div className="flex-1 min-w-0">
                              {visits.length > 0 ? (
                                <div className="grid gap-3" style={{ gridTemplateColumns: visits.length === 1 ? "minmax(0,210px)" : "repeat(auto-fill, minmax(185px, 1fr))" }}>
                                  {visits.map((v: any, i: number) => {
                                    const col    = visitColor(i)
                                    const s      = getVisitStatus(v.date, v.status)
                                    const isDone = s.type === "done"
                                    const label  = `S${v.visitNo}`

                                    return (
                                      <div key={v.visitNo} className={`bg-white dark:bg-background rounded-xl border-2 ${col.border} overflow-hidden flex flex-col`}>
                                        {/* Card header */}
                                        <div className={`${col.bg} px-3 py-2 flex items-center justify-between`}>
                                          <div className="flex items-center gap-2">
                                            <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                                            <span className={`font-bold text-sm ${col.text}`}>{label}</span>
                                          </div>
                                          {isDone && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 bg-green-100 dark:bg-green-900/40 dark:text-green-400 rounded-full px-2 py-0.5">
                                              <CheckCircle2 className="h-3 w-3" /> Done
                                            </span>
                                          )}
                                          {!isDone && s.type === "overdue" && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-100 dark:bg-red-900/40 dark:text-red-400 rounded-full px-2 py-0.5">
                                              <AlertCircle className="h-3 w-3" /> Overdue
                                            </span>
                                          )}
                                          {!isDone && (s.type === "today" || s.type === "soon") && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-100 dark:bg-amber-900/40 dark:text-amber-400 rounded-full px-2 py-0.5">
                                              <Clock className="h-3 w-3" /> {s.type === "today" ? "Today" : `In ${s.diff}d`}
                                            </span>
                                          )}
                                        </div>

                                        {/* Card body */}
                                        <div className="px-3 py-2.5 space-y-1.5 text-xs flex-1">
                                          <div className="flex justify-between text-muted-foreground">
                                            <span>Scheduled</span>
                                            <span className={`font-medium ${s.type === "overdue" ? "text-red-600" : "text-foreground"}`}>{fmt(v.date)}</span>
                                          </div>
                                          <div className="flex justify-between text-muted-foreground">
                                            <span>Assigned</span>
                                            <span className={`font-medium ${v.assignedName ? "text-foreground" : "opacity-40 italic"}`}>
                                              {v.assignedName || "Not assigned"}
                                            </span>
                                          </div>
                                          {isDone && v.completedAt && (
                                            <div className="border-t pt-1.5">
                                              <p className="text-[11px] text-green-700 dark:text-green-400 font-medium">
                                                ✓ Done on {fmt(v.completedAt)}{v.timeTaken ? ` · ${v.timeTaken}h` : ""}
                                              </p>
                                            </div>
                                          )}
                                        </div>

                                        {/* Card footer */}
                                        <div className="px-3 pb-3 space-y-1.5">
                                          {isDone ? (
                                            <button
                                              onClick={e => { e.stopPropagation(); setServiceReport({ visit: v, label, clientName: c.clientName, contract: c }) }}
                                              className="w-full flex items-center justify-center gap-1.5 h-7 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold transition-colors dark:bg-teal-900/20 dark:border-teal-700 dark:text-teal-400"
                                            >
                                              <FileText className="h-3.5 w-3.5" /> View Service Report
                                            </button>
                                          ) : (
                                            <button
                                              onClick={e => { e.stopPropagation(); openMarkDone(c.id, v.visitNo, label, c) }}
                                              className="w-full flex items-center justify-center gap-2 h-8 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                                            >
                                              <CalendarCheck className="h-3.5 w-3.5" /> Mark Done
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              ) : (
                                <div className="flex items-center justify-center py-8 border rounded-xl border-dashed text-muted-foreground text-sm h-full">
                                  <Package className="h-5 w-5 mr-2 opacity-40" /> No scheduled visits
                                </div>
                              )}
                            </div>

                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                )
              })}
            </TableBody>
          </Table>
        </ScrollableTable>
          {total > 0 && (
            <div className="border-t p-4">
              <PaginationControls
                currentPage={page}
                totalPages={Math.ceil(total / pageSize)}
                pageSize={pageSize}
                totalItems={total}
                onPageChange={newPage => setPage(newPage)}
                onPageSizeChange={newSize => { setPageSize(newSize); setPage(1) }}
              />
            </div>
          )}
          </CardContent>
        </Card>
      )}

      {/* ── Choice Dialog ── */}
      <Dialog open={showChoiceDialog} onOpenChange={setShowChoiceDialog}>
        <DialogContent className="max-w-md" onOpenAutoFocus={e => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-base">Add Service</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground -mt-2">Choose how you want to add a service record.</p>
          <div className="flex flex-col gap-2 mt-1">
            <button
              onClick={() => { setShowChoiceDialog(false); setShowAddService(true) }}
              className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-500/5 transition-all text-left"
            >
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">Individual</p>
                <p className="text-xs text-muted-foreground mt-0.5">Issue items with an invoice to a client or person</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-blue-500 shrink-0 transition-colors" />
            </button>

            <button
              onClick={() => { setShowChoiceDialog(false); setShowRegister(true) }}
              className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-orange-400 hover:bg-orange-50/40 dark:hover:bg-orange-500/5 transition-all text-left"
            >
              <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-500/15 flex items-center justify-center shrink-0">
                <Wrench className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">Service</p>
                <p className="text-xs text-muted-foreground mt-0.5">Issue items for a service job under an AMC contract</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-orange-500 shrink-0 transition-colors" />
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Step 1: View Details ── */}
      {confirmDone && !showCompletion && (
        <Dialog open onOpenChange={() => setConfirmDone(null)}>
          <DialogContent className="max-w-lg flex flex-col max-h-[90vh]" onOpenAutoFocus={e => e.preventDefault()}>
            <DialogHeader className="shrink-0">
              <DialogTitle className="flex items-center gap-2">
                {(() => {
                  const idx = (confirmDone.visitNo - 1) % VISIT_COLORS.length
                  const col = VISIT_COLORS[idx]
                  return (
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.bg} ${col.text} border ${col.border}`}>
                      {confirmDone.label}
                    </span>
                  )
                })()}
                <span>{confirmDone.contract.clientName}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto space-y-3 py-1 pr-1">
              {/* Schedule */}
              {(() => {
                const v = getVisits(confirmDone.contract).find((x: any) => x.visitNo === confirmDone.visitNo)
                const s = getVisitStatus(v?.date, v?.status)
                return (
                  <>
                    {s.type === "overdue" && (
                      <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 text-sm text-red-700 dark:text-red-400">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Servicing was due <strong>{Math.abs(s.diff)} day{Math.abs(s.diff) !== 1 ? "s" : ""} ago</strong>. Please complete as soon as possible.</span>
                      </div>
                    )}
                    {s.type === "today" && (
                      <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>Servicing is <strong>due today</strong>. Please complete it.</span>
                      </div>
                    )}
                    <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Schedule</p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">Servicing Date</p>
                          <p className={`font-semibold ${s.type === "overdue" ? "text-red-600" : "text-foreground"}`}>{fmt(v?.date)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Template</p>
                          <p className="font-medium">{(confirmDone.contract.paidConfig as any)?.templateName || "—"}</p>
                        </div>
                      </div>
                    </div>
                  </>
                )
              })()}

              {/* Client */}
              <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Client</p>
                <div className="text-sm space-y-1">
                  <p className="font-semibold">{confirmDone.contract.clientName}</p>
                  {confirmDone.contract.clientPhone && (
                    <a href={`tel:${confirmDone.contract.clientPhone}`} className="text-teal-600 hover:underline text-xs flex items-center gap-1">
                      <Phone className="h-3 w-3" />{confirmDone.contract.clientPhone}
                    </a>
                  )}
                  {confirmDone.contract.clientEmail && (
                    <a href={`mailto:${confirmDone.contract.clientEmail}`} className="text-teal-600 hover:underline text-xs flex items-center gap-1">
                      <Mail className="h-3 w-3" />{confirmDone.contract.clientEmail}
                    </a>
                  )}
                </div>
              </div>

              {/* Location */}
              {confirmDone.contract.location && (
                <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Location</p>
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <p className="leading-snug">{confirmDone.contract.location}</p>
                  </div>
                </div>
              )}

              {/* Items */}
              {getItems(confirmDone.contract).length > 0 && (
                <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Items ({getItems(confirmDone.contract).length})
                  </p>
                  <div className="space-y-1.5">
                    {getItems(confirmDone.contract).map((item: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-400 shrink-0" />
                        <span className="font-medium">{item.name}</span>
                        <span className="text-xs text-muted-foreground">· {item.qty} {item.unit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Assigned */}
              {(() => {
                const v = getVisits(confirmDone.contract).find((x: any) => x.visitNo === confirmDone.visitNo)
                return (
                  <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Assigned To</p>
                    {v?.assignedName ? (
                      <div className="flex items-center gap-2 text-sm">
                        <div className="h-7 w-7 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold text-xs shrink-0">
                          {v.assignedName.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                        <p className="font-medium">{v.assignedName}</p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Not assigned</p>
                    )}
                  </div>
                )
              })()}
            </div>

            <DialogFooter className="shrink-0 gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setConfirmDone(null)}>Cancel</Button>
              <Button onClick={() => setShowCompletion(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
                <CheckCircle2 className="h-4 w-4 mr-1.5" /> Mark as Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ── Step 2: Complete This Service ── */}
      {confirmDone && showCompletion && (
        <Dialog open onOpenChange={() => { setConfirmDone(null); setShowCompletion(false) }}>
          <DialogContent className="max-w-2xl flex flex-col max-h-[90vh]" onOpenAutoFocus={e => e.preventDefault()}>
            <DialogHeader className="shrink-0">
              <DialogTitle className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <CheckCircle2 className="h-5 w-5" /> Complete This Service
              </DialogTitle>
            </DialogHeader>

            <div className="bg-muted/30 rounded-lg px-4 py-2.5 text-sm font-medium flex items-center gap-2 shrink-0">
              {(() => {
                const idx = (confirmDone.visitNo - 1) % VISIT_COLORS.length
                const col = VISIT_COLORS[idx]
                return <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.bg} ${col.text} border ${col.border}`}>{confirmDone.label}</span>
              })()}
              {confirmDone.contract.clientName}
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 py-1 pr-2" style={{ scrollbarWidth: "thin" }}>
              <div className="space-y-1.5">
                <Label>Time Taken (hours) <span className="text-destructive">*</span></Label>
                <Input
                  type="number" min="0" step="0.5"
                  value={timeTaken}
                  onChange={e => { setTimeTaken(e.target.value); setCompletionErrors(e => ({ ...e, timeTaken: "" })) }}
                  placeholder="e.g. 2.5"
                  className={completionErrors.timeTaken ? "border-red-500" : ""}
                />
                {completionErrors.timeTaken && <p className="text-xs text-red-500">{completionErrors.timeTaken}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>What was done? <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Textarea
                  value={completionNotes}
                  onChange={e => setCompletionNotes(e.target.value)}
                  rows={3}
                  placeholder="Describe the work done, any issues found, etc."
                />
              </div>

              {/* Service Cost (paid only) */}
              {completionIsPaid && completionServiceCost > 0 && (
                <div className="rounded-lg bg-muted/30 border px-4 py-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground">Service Cost</span>
                  <span className="text-sm font-semibold">{fmtCurrency(completionServiceCost, completionCurrency)}</span>
                </div>
              )}

              {/* Parts */}
              <div className="rounded-lg border p-4 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={partsEnabled}
                    onChange={e => {
                    setPartsEnabled(e.target.checked)
                    if (e.target.checked && parts.length === 0) addPart()
                    if (!e.target.checked) setParts([])
                  }}
                    className="rounded border-border"
                  />
                  <span className="text-sm font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-primary" /> Part Replacement / Billing
                  </span>
                </label>

                {partsEnabled && (
                  <div className="space-y-3">
                    {parts.map((p, i) => (
                      <div key={p.id} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Popover open={!!partPopovers[p.id]} onOpenChange={o => setPartPopovers(prev => ({ ...prev, [p.id]: o }))}>
                            <PopoverTrigger asChild>
                              <Input
                                value={p.name}
                                onChange={e => { updatePart(p.id, "name", e.target.value); setPartSearches(prev => ({ ...prev, [p.id]: e.target.value })); setCompletionErrors(prev => ({ ...prev, [`part_name_${i}`]: "" })) }}
                                placeholder="Item Name"
                                className={`flex-1 ${completionErrors[`part_name_${i}`] ? "border-red-500" : ""}`}
                              />
                            </PopoverTrigger>
                            <PopoverContent className="p-0 w-64" align="start">
                              <Command>
                                <CommandInput placeholder="Search inventory..." value={partSearches[p.id] || ""} onValueChange={v => setPartSearches(prev => ({ ...prev, [p.id]: v }))} />
                                <CommandList className="max-h-48">
                                  <CommandEmpty>No items found</CommandEmpty>
                                  <CommandGroup>
                                    {inventoryItems
                                      .filter(inv => inv.name?.toLowerCase().includes((partSearches[p.id] || "").toLowerCase()))
                                      .slice(0, 20)
                                      .map((inv: any) => (
                                        <CommandItem
                                          key={inv.id}
                                          onSelect={() => {
                                            updatePart(p.id, "name", inv.name)
                                            if (inv.unitPrice) {
                                              updatePart(p.id, "priceStr", String(Number(inv.unitPrice)))
                                              setCompletionErrors(prev => ({ ...prev, [`part_price_${i}`]: "" }))
                                            }
                                            setPartPopovers(prev => ({ ...prev, [p.id]: false }))
                                            setCompletionErrors(prev => ({ ...prev, [`part_name_${i}`]: "" }))
                                          }}
                                        >
                                          <Check className="h-3.5 w-3.5 mr-2 opacity-0" />
                                          <span className="flex-1">{inv.name}</span>
                                          {inv.unitPrice && (
                                            <span className="text-xs text-muted-foreground ml-2">₹{Number(inv.unitPrice).toLocaleString("en-IN")}</span>
                                          )}
                                        </CommandItem>
                                      ))
                                    }
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                          <div className="flex flex-col gap-0.5">
                            <Input type="number" min="1" value={p.qtyStr} onChange={e => { updatePart(p.id, "qtyStr", e.target.value); setCompletionErrors(prev => ({ ...prev, [`part_qty_${i}`]: "" })) }} className={`w-16 text-center ${completionErrors[`part_qty_${i}`] ? "border-red-500" : ""}`} placeholder="Qty" />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <Input type="number" min="0.01" step="0.01" value={p.priceStr} onChange={e => { updatePart(p.id, "priceStr", e.target.value); setCompletionErrors(prev => ({ ...prev, [`part_price_${i}`]: "" })) }} className={`w-24 ${completionErrors[`part_price_${i}`] ? "border-red-500" : ""}`} placeholder="0.00" />
                          </div>
                          {parts.length > 1 && (
                            <button onClick={() => removePart(p.id)} className="p-1 text-muted-foreground hover:text-red-500 transition-colors shrink-0">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        {(completionErrors[`part_name_${i}`] || completionErrors[`part_qty_${i}`] || completionErrors[`part_price_${i}`]) && (
                          <div className="flex gap-2 text-xs text-red-500 pl-1">
                            {completionErrors[`part_name_${i}`] && <span> {completionErrors[`part_name_${i}`]}</span>}
                            {completionErrors[`part_qty_${i}`] && <span>Qty: {completionErrors[`part_qty_${i}`]}</span>}
                            {completionErrors[`part_price_${i}`] && <span>Price: {completionErrors[`part_price_${i}`]}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-1">
                      <Button type="button" variant="outline" size="sm" onClick={addPart}>+ Add Part</Button>
                      {partsSubtotal > 0 && (
                        <span className="text-sm text-muted-foreground">
                          Parts subtotal: <span className="font-semibold text-foreground">{fmtCurrency(partsSubtotal, completionCurrency)}</span>
                        </span>
                      )}
                    </div>
                    {/* Tax breakdown (India INR only) */}
                    {isIndiaTax && partsSubtotal > 0 && GST_RATE > 0 && (
                      <div className="border-t pt-2 space-y-1 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Parts Subtotal</span>
                          <span>{fmtCurrency(partsSubtotal, completionCurrency)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault || 0}%)</span>
                          <span>{fmtCurrency(partsGst, completionCurrency)}</span>
                        </div>
                        <div className="flex justify-between font-semibold border-t pt-1">
                          <span>Parts Total (incl. {taxConfig?.taxType || "GST"})</span>
                          <span>{fmtCurrency(partsTotal, completionCurrency)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Grand Total */}
              {(completionGrandTotal > 0) && (
                <div className="rounded-lg bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-700 px-4 py-3">
                  <div className="space-y-1.5">
                    {completionIsPaid && completionServiceCost > 0 && (
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Service Cost</span>
                        <span>{fmtCurrency(completionServiceCost, completionCurrency)}</span>
                      </div>
                    )}
                    {partsEnabled && partsTotal > 0 && (
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Parts / Billing {isIndiaTax && GST_RATE > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                        <span>{fmtCurrency(partsTotal, completionCurrency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-teal-700 dark:text-teal-400 border-t border-teal-200 dark:border-teal-700 pt-1.5">
                      <span>Grand Total</span>
                      <span>{fmtCurrency(completionGrandTotal, completionCurrency)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Before / After Images */}
              {(["before", "after"] as const).map(imgType => {
                const imgs        = imgType === "before" ? beforeImages : afterImages
                const label       = imgType === "before" ? "Before Service Photos" : "After Service Photos"
                const imgError    = imgType === "before" ? completionErrors.beforeImages : completionErrors.afterImages
                const headerBg    = imgType === "before" ? "bg-blue-50 border-b border-blue-200 dark:bg-blue-900/20 dark:border-blue-700" : "bg-emerald-50 border-b border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700"
                const iconColor   = imgType === "before" ? "text-blue-600 dark:text-blue-400" : "text-emerald-600 dark:text-emerald-400"
                const titleColor  = imgType === "before" ? "text-blue-700 dark:text-blue-400" : "text-emerald-700 dark:text-emerald-400"
                const badgeCls    = imgType === "before" ? "bg-blue-100 text-blue-500 dark:bg-blue-800 dark:text-blue-300" : "bg-emerald-100 text-emerald-500 dark:bg-emerald-800 dark:text-emerald-300"
                const btnCls      = imgType === "before"
                  ? "text-blue-600 hover:text-blue-800 border border-blue-200 hover:bg-blue-50 dark:text-blue-400 dark:border-blue-700"
                  : "text-emerald-600 hover:text-emerald-800 border border-emerald-200 hover:bg-emerald-50 dark:text-emerald-400 dark:border-emerald-700"
                return (
                  <div key={imgType} className={`border rounded-lg overflow-hidden ${imgError ? "border-red-400" : ""}`}>
                    <div className={`flex items-center justify-between px-3 py-2 ${headerBg}`}>
                      <div className="flex items-center gap-2">
                        <Camera className={`h-4 w-4 ${iconColor}`} />
                        <span className={`text-sm font-semibold ${titleColor}`}>{label} <span className="text-destructive">*</span></span>
                        {imgs.length > 0 && (
                          <span className={`text-xs rounded-full px-2 py-0.5 ${badgeCls}`}>{imgs.length}</span>
                        )}
                      </div>
                      <label className={`flex items-center gap-1 text-xs font-medium cursor-pointer bg-white dark:bg-background rounded-md px-2 py-1 transition-colors ${btnCls}`}>
                        {uploadingImg === imgType ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><ImagePlus className="h-3.5 w-3.5" /> Add Photo</>}
                        <input type="file" accept="image/*" className="hidden" disabled={uploadingImg === imgType}
                          onChange={e => { const f = e.target.files?.[0]; if (f) { handleUploadImage(imgType, f); e.target.value = "" } }}
                        />
                      </label>
                    </div>
                    <div className="p-3">
                      {imgs.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic text-center py-2">No photos uploaded yet</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {imgs.map((img: any) => (
                            <div key={img.filename} className="relative group">
                              <img src={img.url} alt={img.originalName} className="h-16 w-16 object-cover rounded-md border" />
                              <div className="absolute inset-0 rounded-md bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <button onClick={() => handleRemoveImage(imgType, img.filename)} className="text-white bg-red-500/80 rounded p-1 hover:bg-red-600">
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {imgError && <p className="text-xs text-red-500 mt-1">{imgError}</p>}
                    </div>
                  </div>
                )
              })}

              <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                Once marked done, this visit cannot be reverted to pending.
              </div>
            </div>

            <DialogFooter className="shrink-0 gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setShowCompletion(false)}>Back</Button>
              <Button onClick={confirmCompletion} disabled={markingDone} className="bg-teal-600 hover:bg-teal-700 text-white">
                {markingDone ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : <><CheckCircle2 className="h-4 w-4 mr-2" />Confirm Completion</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ── Service Report ── */}
      {serviceReport && (
        <Dialog open onOpenChange={() => setServiceReport(null)}>
          <DialogContent className="max-w-lg flex flex-col max-h-[90vh]" onOpenAutoFocus={e => e.preventDefault()}>
            <DialogHeader className="shrink-0">
              <DialogTitle className="flex items-center gap-2 text-base">
                <FileText className="h-5 w-5 text-teal-600" />
                Service Report — {serviceReport.label} · {serviceReport.clientName}
              </DialogTitle>
            </DialogHeader>

            {(() => {
              const rpc            = serviceReport.contract?.paidConfig as any
              const rCurrency      = rpc?.invoiceCurrency || null
              const rIsINR         = !rCurrency || rCurrency === "INR"
              const rIsIndiaTax    = rIsINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
              const R_GST_RATE     = rIsIndiaTax ? (taxConfig?.taxRateDefault || 0) / 100 : 0
              const rIsPaid        = rpc?.serviceType === "paid"
              const rCost          = rIsPaid && rpc?.cost != null ? Number(rpc.cost) : 0
              const rPartsSubtotal = (serviceReport.visit.parts || []).reduce((s: number, p: any) => s + (p.qty || 0) * (p.price || 0), 0)
              const rPartsGst      = rIsIndiaTax && rPartsSubtotal > 0 ? rPartsSubtotal * R_GST_RATE : 0
              const rPartsTotal    = rPartsSubtotal + rPartsGst
              const rGrandTotal    = rCost + rPartsTotal

              return (
            <div className="flex-1 overflow-y-auto space-y-4 py-1 no-scrollbar">
              {/* Completed banner */}
              <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg px-4 py-3">
                <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                <span className="text-green-700 dark:text-green-400 font-semibold text-sm">
                  Completed on {fmt(serviceReport.visit.completedAt)}
                  {serviceReport.visit.timeTaken ? ` · ${serviceReport.visit.timeTaken}h taken` : ""}
                </span>
              </div>

              {/* Notes */}
              {serviceReport.visit.notes && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Work Done</p>
                  <p className="text-sm text-foreground leading-relaxed bg-muted/30 rounded-lg px-3 py-2">{serviceReport.visit.notes}</p>
                </div>
              )}

              {/* Parts table */}
              {serviceReport.visit.parts?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                    <Package className="h-4 w-4" /> Parts / Items Used
                  </p>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Item</th>
                          <th className="px-3 py-2 text-center text-xs font-semibold text-muted-foreground w-16">Qty</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground w-24">Price</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground w-24">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {serviceReport.visit.parts.map((p: any, i: number) => (
                          <tr key={i} className="border-t">
                            <td className="px-3 py-2 font-medium">{p.name}</td>
                            <td className="px-3 py-2 text-center text-muted-foreground">{p.qty}</td>
                            <td className="px-3 py-2 text-right text-muted-foreground">{fmtCurrency(Number(p.price), rCurrency)}</td>
                            <td className="px-3 py-2 text-right font-medium">{fmtCurrency(p.qty * p.price, rCurrency)}</td>
                          </tr>
                        ))}
                        <tr className="border-t bg-muted/20">
                          <td colSpan={3} className="px-3 py-2 text-right font-semibold text-sm">Parts Subtotal</td>
                          <td className="px-3 py-2 text-right font-bold">{fmtCurrency(rPartsSubtotal, rCurrency)}</td>
                        </tr>
                        {rIsIndiaTax && rPartsGst > 0 && (
                          <tr className="bg-muted/10">
                            <td colSpan={3} className="px-3 py-2 text-right text-sm text-muted-foreground">{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault || 0}%)</td>
                            <td className="px-3 py-2 text-right text-muted-foreground">{fmtCurrency(rPartsGst, rCurrency)}</td>
                          </tr>
                        )}
                        {rIsIndiaTax && rPartsGst > 0 && (
                          <tr className="border-t bg-amber-50/50 dark:bg-amber-900/20">
                            <td colSpan={3} className="px-3 py-2 text-right font-semibold text-sm">Parts Total (incl. {taxConfig?.taxType || "GST"})</td>
                            <td className="px-3 py-2 text-right font-bold text-amber-700 dark:text-amber-400">{fmtCurrency(rPartsTotal, rCurrency)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Grand Total (service cost + parts) */}
              {rGrandTotal > 0 && (
                <div className="rounded-lg bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-700 px-4 py-3 space-y-1.5">
                  {rIsPaid && rCost > 0 && (
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Service Cost</span>
                      <span>{fmtCurrency(rCost, rCurrency)}</span>
                    </div>
                  )}
                  {rPartsTotal > 0 && (
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Parts / Billing {rIsIndiaTax && R_GST_RATE > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                      <span>{fmtCurrency(rPartsTotal, rCurrency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-teal-700 dark:text-teal-400 border-t border-teal-200 dark:border-teal-700 pt-1.5">
                    <span>Grand Total</span>
                    <span>{fmtCurrency(rGrandTotal, rCurrency)}</span>
                  </div>
                </div>
              )}

              {/* Before/After photos */}
              {(["before", "after"] as const).map(imgType => {
                const imgs  = imgType === "before" ? (serviceReport.visit.beforeImages || []) : (serviceReport.visit.afterImages || [])
                const label = imgType === "before" ? "Before Service Photos" : "After Service Photos"
                const dotColor = imgType === "before" ? "bg-blue-500" : "bg-emerald-500"
                const titleColor = imgType === "before" ? "text-blue-600 dark:text-blue-400" : "text-emerald-600 dark:text-emerald-400"
                return (
                  <div key={imgType}>
                    <p className={`text-sm font-semibold flex items-center gap-2 mb-2 ${titleColor}`}>
                      <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                      {label} <span className="text-xs font-normal text-muted-foreground">({imgs.length})</span>
                    </p>
                    <div className="border-b pb-3">
                      {imgs.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic text-center py-2">No {imgType} photos uploaded</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {imgs.map((img: any) => (
                            <img key={img.filename} src={img.url} alt={img.originalName} className="h-16 w-16 object-cover rounded-md border" />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
              )
            })()}

            <DialogFooter className="shrink-0 pt-2 border-t">
              <Button variant="outline" onClick={() => setServiceReport(null)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ── Delete Confirm ── */}
      <AlertDialog open={!!deleteId} onOpenChange={o => !o && !deleting && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service Record?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. All visit data will be permanently deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {deleting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Deleting...</> : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Renew Dialog ── */}
      <Dialog open={!!renewContract} onOpenChange={o => !o && !renewing && setRenewContract(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-green-600" />
              Renew Service
            </DialogTitle>
          </DialogHeader>
          {renewContract && (
            <div className="space-y-4 py-1">
              {/* Service info */}
              <div className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1 text-sm">
                <p className="font-semibold">{renewContract.clientName}</p>
                <p className="text-xs text-muted-foreground">{renewContract.machineNo}{renewContract.machineName ? ` — ${renewContract.machineName}` : ""}</p>
                {renewContract.warrantyEndDate && (
                  <p className="text-xs text-red-500 font-medium">
                    Previous end: {formatDate(renewContract.warrantyEndDate)}
                  </p>
                )}
              </div>

              {/* Dates — side by side */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">New Installation Date <span className="text-destructive">*</span></Label>
                  <DatePicker
                    value={renewInstallDate ? new Date(renewInstallDate + "T12:00:00") : undefined}
                    onChange={date => {
                      const str = date ? date.toISOString().split("T")[0] : ""
                      setRenewInstallDate(str)
                      if (str) {
                        const d = new Date(str + "T12:00:00")
                        d.setFullYear(d.getFullYear() + 1)
                        setRenewEndDate(d.toISOString().split("T")[0])
                      }
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">New End Date <span className="text-destructive">*</span></Label>
                  <DatePicker
                    value={renewEndDate ? new Date(renewEndDate + "T12:00:00") : undefined}
                    onChange={date => setRenewEndDate(date ? date.toISOString().split("T")[0] : "")}
                    disabled={date => {
                      const minDateStr = renewInstallDate || new Date().toISOString().split("T")[0]
                      return date < new Date(minDateStr + "T00:00:00")
                    }}
                  />
                </div>
              </div>

              {/* Template — full width */}
              <div className="space-y-1.5">
                <Label className="text-xs">Maintenance Template</Label>
                <Select
                  value={renewTemplateId || "__none__"}
                  onValueChange={v => setRenewTemplateId(v === "__none__" ? "" : v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No template</SelectItem>
                    {templates.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Service Type + Cost — side by side when paid, full width when free */}
              <div className={`grid gap-3 ${renewServiceType === "paid" ? "grid-cols-2" : "grid-cols-1"}`}>
                <div className="space-y-1.5">
                  <Label className="text-xs">Service Type</Label>
                  <Select value={renewServiceType} onValueChange={v => { setRenewServiceType(v); if (v === "free") setRenewCost("") }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {renewServiceType === "paid" && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      Cost {renewCurrency && renewCurrency !== "INR" && <span className="font-normal text-muted-foreground">({renewCurrency})</span>}
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                        {renewCurrency === "INR" ? "₹" : renewCurrency}
                      </span>
                      <Input
                        type="number"
                        min="0"
                        value={renewCost}
                        onChange={e => setRenewCost(e.target.value)}
                        className="pl-7"
                        placeholder="0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenewContract(null)} disabled={renewing}>Cancel</Button>
            <Button
              onClick={handleRenew}
              disabled={!renewEndDate || !renewInstallDate || renewing}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {renewing ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Renewing...</> : <><RefreshCw className="h-4 w-4 mr-2" />Renew Service</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RegisterMachineModal open={showRegister} onOpenChange={setShowRegister} onCreated={() => load(search || undefined)} />
      <AddServiceModal open={showAddService} onOpenChange={setShowAddService} onCreated={() => load(search || undefined)} />

      {/* Edit modals */}
      <AddServiceModal
        open={showEditIndividual}
        onOpenChange={v => { setShowEditIndividual(v); if (!v) setEditContract(null) }}
        onCreated={() => load(search || undefined)}
        editContract={editContract}
      />
      <RegisterMachineModal
        open={showEditService}
        onOpenChange={v => { setShowEditService(v); if (!v) setEditContract(null) }}
        onCreated={() => load(search || undefined)}
        editContract={editContract}
      />
      <EditProjectServiceModal
        open={showEditProject}
        onOpenChange={v => { setShowEditProject(v); if (!v) setEditContract(null) }}
        onSaved={() => load(search || undefined)}
        contract={editContract}
      />
    </div>
  )
}

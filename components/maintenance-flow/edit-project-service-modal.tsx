"use client"

import { useState, useEffect, useMemo } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, Calendar, Package, Info, Check, ChevronDown } from "lucide-react"
import { format, addYears } from "date-fns"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { toast } from "sonner"

interface EditProjectServiceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
  contract: any | null
}

function workerName(w: any) {
  return `${w.firstName || ""} ${w.lastName || ""}`.trim() || w.email || ""
}

function getCurrencySymbol(code: string | null | undefined): string {
  const map: Record<string, string> = {
    INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥",
    AED: "د.إ", SAR: "﷼", CAD: "C$", AUD: "A$", SGD: "S$",
  }
  if (!code) return "₹"
  return map[code] ?? code
}

function VisitMultiAssign({ value, workers, onChange }: { value: string[]; workers: any[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id])
  const label = value.length === 0
    ? "Select technician(s)..."
    : value.length === 1
      ? (() => { const w = workers.find(w => w.id === value[0]); return w ? `${w.firstName || ""} ${w.lastName || ""}`.trim() : value[0] })()
      : `${value.length} technicians selected`
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={`flex h-8 w-52 items-center justify-between rounded-md border border-input bg-background px-2 text-xs text-left focus:outline-none ${value.length === 0 ? "text-muted-foreground" : "text-foreground"}`}>
          <span className="truncate flex-1">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 ml-1 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1" align="start">
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {workers.map((w: any) => {
            const checked = value.includes(w.id)
            return (
              <button key={w.id} type="button" onClick={() => toggle(w.id)} className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-left hover:bg-muted transition-colors ${checked ? "bg-primary/5" : ""}`}>
                <div className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-muted-foreground"}`}>
                  {checked && <Check className="h-2.5 w-2.5 text-white" />}
                </div>
                <span className="truncate">{workerName(w)}</span>
                {w.role && <span className="ml-auto text-muted-foreground capitalize shrink-0">({w.role})</span>}
              </button>
            )
          })}
        </div>
        {value.length > 0 && <button type="button" onClick={() => onChange([])} className="w-full mt-1 text-[11px] text-muted-foreground hover:text-destructive text-center py-1 border-t">Clear all</button>}
      </PopoverContent>
    </Popover>
  )
}

export function EditProjectServiceModal({ open, onOpenChange, onSaved, contract }: EditProjectServiceModalProps) {
  const { formatDate, getDatePlaceholder } = usePreferences()
  const [workers, setWorkers]         = useState<any[]>([])
  const [templates, setTemplates]     = useState<any[]>([])
  const [visits, setVisits]           = useState<any[]>([])
  const [endDate, setEndDate]         = useState("")
  const [status, setStatus]           = useState("active")
  const [notes, setNotes]             = useState("")
  const [templateId, setTemplateId]   = useState("")
  const [templateName, setTemplateName] = useState("")
  const [serviceType, setServiceType] = useState<"free" | "paid">("free")
  const [cost, setCost]               = useState("")
  const [currency, setCurrency]       = useState("INR")
  const [taxConfig, setTaxConfig]     = useState<{ taxRateDefault?: number; taxType?: string; taxCountry?: string } | null>(null)
  const [submitting, setSubmitting]   = useState(false)
  const [costError, setCostError]     = useState("")

  const pc = (contract?.paidConfig as any) || {}

  // Pre-fill on open
  useEffect(() => {
    if (!open || !contract) return

    setEndDate(contract.warrantyEndDate ? format(new Date(contract.warrantyEndDate), "yyyy-MM-dd") : "")
    setStatus(contract.status || "active")
    setNotes(contract.notes || "")
    setServiceType(pc.serviceType === "paid" ? "paid" : "free")
    setCost(pc.cost != null ? String(pc.cost) : "")
    setTemplateId(pc.templateId || "")
    setTemplateName(pc.templateName || "")
    setCostError("")
    setVisits(
      Array.isArray(pc.scheduledVisits)
        ? pc.scheduledVisits.map((v: any) => ({ ...v }))
        : []
    )

    // Determine currency: from project → from settings fallback
    if (pc.projectCurrency) {
      setCurrency(pc.projectCurrency)
    } else {
      // Fetch project currency if we have projectId
      const projectId = pc.projectId
      if (projectId) {
        api.get(`/api/projects/${projectId}`, { suppressErrorToast: true } as any)
          .then(r => {
            const proj = r.data?.data
            setCurrency(proj?.currency || "INR")
          })
          .catch(() => {})
      } else {
        // Fall back to company currency settings
        api.get("/api/currency-settings", { suppressErrorToast: true } as any)
          .then(r => { if (r.data.success) setCurrency(r.data.data?.currencyConfig?.currency || "INR") })
          .catch(() => {})
      }
    }
  }, [open, contract])

  // Load workers + tax config + templates on open
  useEffect(() => {
    if (!open) return
    api.get("/api/users?role=worker,technician", { suppressErrorToast: true } as any)
      .then(r => setWorkers(r.data?.data || r.data?.users || []))
      .catch(() => {})
    fetch("/api/company/tax-config")
      .then(r => r.json())
      .then(d => { if (d.success) setTaxConfig(d.data) })
      .catch(() => {})
    api.get("/api/maintenance-templates?all=true", { suppressErrorToast: true } as any)
      .then(r => {
        const d = r.data?.data
        setTemplates(Array.isArray(d) ? d : d?.items ?? d?.templates ?? [])
      })
      .catch(() => {})
  }, [open])

  const isINR = currency === "INR"
  const isIndiaTax = isINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
  const taxRate = isIndiaTax && taxConfig?.taxRateDefault ? Number(taxConfig.taxRateDefault) : 0
  const costNum = parseFloat(cost) || 0
  const taxAmount = serviceType === "paid" && taxRate > 0 ? costNum * taxRate / 100 : 0
  const totalWithTax = costNum + taxAmount

  const minEndDate = useMemo(() => {
    if (!contract?.installationDate) return ""
    return format(addYears(new Date(contract.installationDate), 1), "yyyy-MM-dd")
  }, [contract])

  function updateVisit(visitNo: number, field: string, value: string) {
    setVisits(prev => prev.map(v => v.visitNo === visitNo ? { ...v, [field]: value } : v))
  }


  async function handleSave() {
    if (serviceType === "paid" && !cost.trim()) {
      setCostError("Cost is required for paid service")
      return
    }
    setCostError("")
    setSubmitting(true)
    try {
      const updatedVisits = visits.map(v => ({
        ...v,
        assignedName: v.assignedTo ? v.assignedTo.split(",").map((id: string) => workerName(workers.find((w: any) => w.id === id.trim()) || {})).filter(Boolean).join(", ") : null,
      }))
      await api.post(`/api/maintenance-flow/contracts/${contract.id}`, {
        warrantyEndDate: endDate || null,
        status,
        notes: notes || null,
        paidConfig: {
          ...pc,
          templateId:       templateId || null,
          templateName:     templateName || null,
          serviceType,
          cost:             serviceType === "paid" ? parseFloat(cost) : null,
          invoiceCurrency:  currency,
          projectCurrency:  currency,
          scheduledVisits:  updatedVisits,
        },
      })
      toast.success("Project service updated")
      onSaved()
      onOpenChange(false)
    } catch {
      // global toast
    } finally {
      setSubmitting(false)
    }
  }

  if (!contract) return null

  const installationDateStr = contract.installationDate
    ? formatDate(contract.installationDate)
    : "—"

  const sym = getCurrencySymbol(currency)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden" onOpenAutoFocus={e => e.preventDefault()}>
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Edit Project Service
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 py-2 px-1 pr-2">

          {/* Read-only summary */}
          <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5" /> Service Details (auto-generated from stock out)
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Service No.</p>
                <p className="font-medium font-mono">{contract.machineNo}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Item / Machine</p>
                <p className="font-medium">{contract.machineName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Client</p>
                <p className="font-medium">{contract.clientName || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Project</p>
                <p className="font-medium">{contract.projectName || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Installation Date (Stock Out)</p>
                <p className="font-medium">{installationDateStr}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Template</p>
                <p className="font-medium">{templateName || pc.templateName || "—"}</p>
              </div>
              {pc.serviceItems?.length > 0 && (
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground mb-1">Service Items</p>
                  <div className="flex flex-wrap gap-1.5">
                    {pc.serviceItems.map((si: any, i: number) => (
                      <span key={i} className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                        {si.name} ({si.qty} {si.unit})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Editable fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                End Date
                <span className="text-xs text-muted-foreground font-normal">(optional, default 1 year)</span>
              </Label>
              <DatePicker
                value={endDate ? new Date(endDate + "T12:00:00") : undefined}
                onChange={date => setEndDate(date ? date.toISOString().split("T")[0] : "")}
                disabled={date => {
                  if (!minEndDate) return false
                  return date < new Date(minEndDate + "T00:00:00")
                }}
              />
              {minEndDate && !endDate && (
                <p className="text-xs text-muted-foreground">Min: {formatDate(minEndDate)}</p>
              )}
            </div>

            {/* Maintenance Template */}
            <div className="space-y-1">
              <Label>Maintenance Template</Label>
              <Select
                value={templateId || "__none__"}
                onValueChange={v => {
                  if (v === "__none__") { setTemplateId(""); setTemplateName("") }
                  else {
                    const tpl = templates.find(t => t.id === v)
                    setTemplateId(v)
                    setTemplateName(tpl?.name || "")
                  }
                }}
              >
                <SelectTrigger><SelectValue placeholder="Select template..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No template</SelectItem>
                  {templates.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                      <span className="ml-2 text-xs text-muted-foreground capitalize">({t.serviceType})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Service Type */}
            <div className="space-y-1">
              <Label>Service Type</Label>
              <Select value={serviceType} onValueChange={(v: "free" | "paid") => { setServiceType(v); if (v === "free") { setCost(""); setCostError("") } }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Cost — only when paid */}
            {serviceType === "paid" && (
              <div className="space-y-1">
                <Label>
                  Cost <span className="text-red-500">*</span>
                  {currency && currency !== "INR" && (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">({currency})</span>
                  )}
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none select-none">
                    {sym}
                  </span>
                  <Input
                    type="number"
                    value={cost}
                    onChange={e => { setCost(e.target.value); setCostError("") }}
                    placeholder="0.00"
                    className={`pl-7 ${costError ? "border-red-500" : ""}`}
                  />
                </div>
                {costError && <p className="text-xs text-red-500">{costError}</p>}
                {/* Tax info for INR */}
                {isIndiaTax && taxRate > 0 && cost && (
                  <p className="text-[11px] text-teal-700 bg-teal-50 border border-teal-200 rounded px-2 py-1">
                    {taxConfig?.taxType || "Tax"} {taxRate}% incl. — Tax: {sym}{taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} · Total: {sym}{totalWithTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Any additional notes..." />
          </div>

          {/* Scheduled Visits */}
          {visits.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">
                    Service Visits
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      ({visits.length} visit{visits.length !== 1 ? "s" : ""})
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
                    {visits.map((v: any) => {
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
                              value={v.date ? new Date(v.date + "T12:00:00") : undefined}
                              onChange={date => updateVisit(v.visitNo, "date", date ? date.toISOString().split("T")[0] : "")}
                              fullWidth={false}
                              className="w-40"
                              buttonClassName="h-8"
                              disabled={isDone}
                            />
                          </TableCell>
                          <TableCell>
                            {isDone ? (
                              <span className="text-xs text-muted-foreground">
                                {v.assignedTo ? v.assignedTo.split(",").map((id: string) => workerName(workers.find((w: any) => w.id === id.trim()) || {})).filter(Boolean).join(", ") || v.assignedTo : "—"}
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
        </div>

        <DialogFooter className="shrink-0 pt-3 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={handleSave} disabled={submitting}>
            {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

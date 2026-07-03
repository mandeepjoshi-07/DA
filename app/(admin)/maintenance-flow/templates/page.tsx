"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { FileText, Search, Zap } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api from "@/lib/axios"
import Link from "next/link"
import { toast } from "sonner"
import { ScrollableTable } from "@/components/ui/scrollable-table"

export default function PaidTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [applyOpen, setApplyOpen] = useState(false)
  const [applyTemplate, setApplyTemplate] = useState<any>(null)
  const [contracts, setContracts] = useState<any[]>([])
  const [applyForm, setApplyForm] = useState({ machineContractId: "", startDate: new Date().toISOString().split("T")[0], price: "", billingCycle: "monthly" })
  const [applyLoading, setApplyLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "50" })
      if (search) params.set("search", search)
      const r = await api.get(`/api/maintenance-templates?${params}`)
      setTemplates(r.data.data?.templates || r.data.templates || [])
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => { load() }, [load])

  function openApply(template: any) {
    setApplyTemplate(template)
    setApplyForm({ machineContractId: "", startDate: new Date().toISOString().split("T")[0], price: "", billingCycle: "monthly" })
    if (contracts.length === 0) {
      api.get("/api/maintenance-flow/contracts?limit=100").then((r) => setContracts(r.data.data || [])).catch(() => {})
    }
    setApplyOpen(true)
  }

  async function handleApply() {
    if (!applyForm.machineContractId || !applyForm.startDate) {
      toast.error("Please select a machine and start date")
      return
    }
    setApplyLoading(true)
    try {
      await api.post(`/api/maintenance-flow/contracts/${applyForm.machineContractId}`, {
        paidConfig: {
          templateId: applyTemplate?.id,
          templateName: applyTemplate?.name,
          startDate: applyForm.startDate,
          price: parseFloat(applyForm.price) || 0,
          billingCycle: applyForm.billingCycle,
          appliedAt: new Date().toISOString(),
        },
      })
      toast.success(`Paid template "${applyTemplate?.name}" applied successfully`)
      setApplyOpen(false)
    } catch {
      // global error toast
    } finally {
      setApplyLoading(false)
    }
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><FileText className="h-5 w-5" />Paid Templates</h1>
          <p className="text-sm text-muted-foreground">Apply paid service contract templates to machines after free period ends</p>
        </div>
        <Link href="/maintenance/templates"><Button variant="outline">Manage Templates</Button></Link>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search templates..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <ScrollableTable>
        <Table className="min-w-[900px]">
          <TableHeader>
            <TableRow>
              <TableHead>Template Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Service Type</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead className="w-[120px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Loading...</TableCell></TableRow>}
            {!loading && templates.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                  No paid templates found. Create maintenance templates from the{" "}
                  <Link href="/maintenance" className="underline text-primary">Maintenance</Link> module.
                </TableCell>
              </TableRow>
            )}
            {templates.map((t: any) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell>{t.category || "—"}</TableCell>
                <TableCell><Badge variant="outline">{t.serviceType || "paid"}</Badge></TableCell>
                <TableCell>{t.frequency || "—"}</TableCell>
                <TableCell>
                  <Button size="sm" variant="outline" className="gap-1" onClick={() => openApply(t)}>
                    <Zap className="h-3 w-3" /> Apply
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollableTable>

      {/* Apply Template Dialog */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Apply Paid Template</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="p-3 bg-muted rounded text-sm">
              Template: <span className="font-medium">{applyTemplate?.name}</span>
            </div>
            <div className="space-y-1">
              <Label>Machine <span className="text-red-500">*</span></Label>
              <Select value={applyForm.machineContractId} onValueChange={(v) => setApplyForm((f) => ({ ...f, machineContractId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select machine" /></SelectTrigger>
                <SelectContent>
                  {contracts.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.machineNo} — {c.machineName} ({c.clientName})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Start Date <span className="text-red-500">*</span></Label>
              <DatePicker
                value={applyForm.startDate ? new Date(applyForm.startDate + "T12:00:00") : undefined}
                onChange={(date) => setApplyForm((f) => ({ ...f, startDate: date ? date.toISOString().split("T")[0] : "" }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Service Price (₹)</Label>
              <Input value={applyForm.price} onChange={(e) => setApplyForm((f) => ({ ...f, price: e.target.value }))} type="number" min="0" step="0.01" placeholder="0.00" />
            </div>
            <div className="space-y-1">
              <Label>Billing Cycle</Label>
              <Select value={applyForm.billingCycle} onValueChange={(v) => setApplyForm((f) => ({ ...f, billingCycle: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="half-yearly">Half-Yearly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                  <SelectItem value="per-visit">Per Visit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button onClick={handleApply} disabled={applyLoading}>
              {applyLoading ? "Applying..." : "Apply Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

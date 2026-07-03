"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import api from "@/lib/axios"
import { toast } from "sonner"
import { usePreferences } from "@/lib/contexts/preferences-context"

interface AssignModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
  preselectedContractId?: string
  preselectedContractLabel?: string
}

const EMPTY_FORM = {
  machineContractId: "",
  technicianId: "",
  scheduledDate: new Date().toISOString().split("T")[0],
  dueDate: "",
  visitDate: "",
  priority: "Normal",
  purpose: "",
  notes: "",
}

export function AssignModal({ open, onOpenChange, onCreated, preselectedContractId, preselectedContractLabel }: AssignModalProps) {
  const { getDatePlaceholder } = usePreferences()
  const [loading, setLoading] = useState(false)
  const [contracts, setContracts] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [form, setForm] = useState({ ...EMPTY_FORM, machineContractId: preselectedContractId || "" })

  const set = (key: keyof typeof form, val: string) => setForm((f) => ({ ...f, [key]: val }))

  useEffect(() => {
    if (!open) return
    setForm({ ...EMPTY_FORM, machineContractId: preselectedContractId || "" })
    api.get("/api/users?limit=100").then((r) => setTechnicians(r.data.data || r.data.users || [])).catch(() => {})
    if (!preselectedContractId) {
      api.get("/api/maintenance-flow/contracts?limit=100").then((r) => setContracts(r.data.data || [])).catch(() => {})
    }
  }, [open, preselectedContractId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.machineContractId || !form.technicianId || !form.scheduledDate) {
      toast.error("Machine, technician and scheduled date are required")
      return
    }
    setLoading(true)
    try {
      await api.post("/api/maintenance-flow/assignments", {
        ...form,
        dueDate: form.dueDate || null,
        visitDate: form.visitDate || null,
      })
      toast.success("Assignment created")
      onCreated()
      onOpenChange(false)
    } catch {
      // global toast
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col overflow-hidden" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="shrink-0">
          <DialogTitle>Assign Technician</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-2 gap-4 p-1 pr-2">

            {/* Machine — full width */}
            <div className="col-span-2 space-y-1">
              <Label>Machine <span className="text-red-500">*</span></Label>
              {preselectedContractId ? (
                <Input value={preselectedContractLabel || preselectedContractId} readOnly className="bg-muted" />
              ) : (
                <Select value={form.machineContractId} onValueChange={(v) => set("machineContractId", v)}>
                  <SelectTrigger><SelectValue placeholder="Select machine" /></SelectTrigger>
                  <SelectContent>
                    {contracts.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.machineNo} — {c.machineName} ({c.clientName})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Technician */}
            <div className="space-y-1">
              <Label>Technician <span className="text-red-500">*</span></Label>
              <Select value={form.technicianId} onValueChange={(v) => set("technicianId", v)}>
                <SelectTrigger><SelectValue placeholder="Select technician" /></SelectTrigger>
                <SelectContent>
                  {technicians.map((t: any) => (
                    <SelectItem key={t.id} value={t.id}>{t.firstName} {t.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Priority */}
            <div className="space-y-1">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => set("priority", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Normal">Normal</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Scheduled Date */}
            <div className="space-y-1">
              <Label>Scheduled Date <span className="text-red-500">*</span></Label>
              <DatePicker
                value={form.scheduledDate ? new Date(form.scheduledDate + "T12:00:00") : undefined}
                onChange={(date) => set("scheduledDate", date ? date.toISOString().split("T")[0] : "")}
              />
            </div>

            {/* Due Date */}
            <div className="space-y-1">
              <Label>Due Date</Label>
              <DatePicker
                value={form.dueDate ? new Date(form.dueDate + "T12:00:00") : undefined}
                onChange={(date) => set("dueDate", date ? date.toISOString().split("T")[0] : "")}
              />
            </div>

            {/* Visit Date */}
            <div className="space-y-1">
              <Label>Visit Date <span className="text-xs text-muted-foreground">(actual)</span></Label>
              <DatePicker
                value={form.visitDate ? new Date(form.visitDate + "T12:00:00") : undefined}
                onChange={(date) => set("visitDate", date ? date.toISOString().split("T")[0] : "")}
              />
            </div>

            {/* Purpose */}
            <div className="space-y-1">
              <Label>Purpose</Label>
              <Input value={form.purpose} onChange={(e) => set("purpose", e.target.value)} placeholder="e.g. Routine service" />
            </div>

            {/* Notes — full width */}
            <div className="col-span-2 space-y-1">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} placeholder="Any additional notes..." />
            </div>
          </div>
        </div>
        <DialogFooter className="shrink-0 pt-2 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>{loading ? "Assigning..." : "Create Assignment"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

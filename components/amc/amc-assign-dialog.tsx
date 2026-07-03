"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Loader2, ChevronDown, Check, UserPlus } from "lucide-react"
import api from "@/lib/axios"
import { showErrorToast, showSuccessToast } from "@/lib/utils/toast"
import { usePreferences } from "@/lib/contexts/preferences-context"

const QUARTER_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Q1: { bg: "bg-sky-50",     text: "text-sky-700",     border: "border-sky-300"     },
  Q2: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-300" },
  Q3: { bg: "bg-amber-50",   text: "text-amber-700",   border: "border-amber-300"   },
  Q4: { bg: "bg-violet-50",  text: "text-violet-700",  border: "border-violet-300"  },
}

interface VisitRow {
  amcId: string
  contractNo: string
  customerName: string
  quarter: string
  scheduledDate?: string | null
}

interface AmcAssignDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  visit?: VisitRow | null
  onSuccess?: () => void
}

export function AmcAssignDialog({
  open,
  onOpenChange,
  visit,
  onSuccess,
}: AmcAssignDialogProps) {
  const { formatDate } = usePreferences()
  const fmtDate = (d: string | null | undefined) => (!d ? "—" : formatDate(new Date(d)))

  const [workers, setWorkers] = useState<Array<{ id: string; firstName: string; lastName: string; role: string }>>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [fetchingWorkers, setFetchingWorkers] = useState(false)
  const [loading, setLoading] = useState(false)

  // Fetch workers on mount — same as maintenance pattern (not on dialog open)
  useEffect(() => {
    api.get("/api/users?limit=200&role=worker,technician,user", { suppressErrorToast: true } as any)
      .then(r => setWorkers(r.data.data || r.data.users || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!open) {
      setSelectedIds([])
      setPickerOpen(false)
    }
  }, [open])

  const toggleWorker = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const handleAssign = async () => {
    if (!visit || selectedIds.length === 0) return
    try {
      setLoading(true)
      await api.post(`/api/amc/${visit.amcId}/assign`, {
        quarter: visit.quarter.toLowerCase(),
        userIds: selectedIds,
      })
      showSuccessToast(
        selectedIds.length === 1
          ? "Associate assigned successfully"
          : `${selectedIds.length} associates assigned successfully`
      )
      onSuccess?.()
      onOpenChange(false)
      setSelectedIds([])
    } catch (err: any) {
      showErrorToast(err?.response?.data?.error || "Failed to assign associate")
    } finally {
      setLoading(false)
    }
  }

  const selectedLabel = () => {
    if (selectedIds.length === 0) return "Select technician(s)..."
    if (selectedIds.length === 1) {
      const w = workers.find(w => w.id === selectedIds[0])
      return w ? `${w.firstName} ${w.lastName}`.trim() : selectedIds[0]
    }
    return `${selectedIds.length} technicians selected`
  }

  const col = visit ? (QUARTER_COLORS[visit.quarter] || QUARTER_COLORS.Q1) : QUARTER_COLORS.Q1

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-primary" />
            Assign Technician
          </DialogTitle>
        </DialogHeader>

        {visit && (
          <div className="space-y-4 py-1">
            {/* Visit info card */}
            <div className="rounded-lg border bg-muted/30 px-4 py-3 space-y-1 text-sm">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${col.bg} ${col.text} ${col.border}`}>
                  {visit.quarter}
                </span>
                <span className="font-semibold font-mono">{visit.contractNo}</span>
              </div>
              <p className="font-medium">{visit.customerName}</p>
              <p className="text-xs text-muted-foreground">
                Scheduled: <span>{fmtDate(visit.scheduledDate)}</span>
              </p>
            </div>

            {/* Worker multi-select */}
            <div className="space-y-1.5">
              <Label>Assign to <span className="text-destructive">*</span></Label>
              {fetchingWorkers ? (
                <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading associates…
                </div>
              ) : workers.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No workers / technicians found</p>
              ) : (
                <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className={`flex w-full h-10 items-center justify-between rounded-md border border-input bg-background px-3 text-sm text-left focus:outline-none ${selectedIds.length === 0 ? "text-muted-foreground" : "text-foreground"}`}
                    >
                      <span className="truncate flex-1">{selectedLabel()}</span>
                      <ChevronDown className="h-4 w-4 shrink-0 ml-2 text-muted-foreground" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-1" align="start">
                    <div className="max-h-52 overflow-y-auto space-y-0.5">
                      {workers.map(w => {
                        const checked = selectedIds.includes(w.id)
                        const name = `${w.firstName} ${w.lastName}`.trim() || w.id
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => toggleWorker(w.id)}
                            className={`flex w-full items-center gap-2 rounded px-2 py-2 text-sm text-left hover:bg-muted transition-colors ${checked ? "bg-primary/5" : ""}`}
                          >
                            <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-muted-foreground"}`}>
                              {checked && <Check className="h-3 w-3 text-white" />}
                            </div>
                            <span className="truncate">{name}</span>
                            {w.role && <span className="ml-auto text-xs text-muted-foreground capitalize shrink-0">({w.role})</span>}
                          </button>
                        )
                      })}
                    </div>
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="w-full mt-1 text-xs text-muted-foreground hover:text-destructive text-center py-1.5 border-t"
                      >
                        Clear all
                      </button>
                    )}
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleAssign} disabled={loading || selectedIds.length === 0 || fetchingWorkers}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

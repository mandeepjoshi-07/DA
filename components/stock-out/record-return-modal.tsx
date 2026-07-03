"use client"

import React, { useState, useMemo, useEffect } from "react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { RotateCcw, AlertTriangle, CheckCircle, Package, FolderOpen } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"

export interface PendingReturnItem {
  stockOutItemId: string
  inventoryId:    string
  itemName:       string
  category:       string
  unit:           string
  capacity:       number | null
  maxQty:         number
  projectId:      string
  projectName:    string
  clientName:     string
  date:           string
}

interface ReturnRow {
  stockOutItemId: string
  inventoryId:    string
  itemName:       string
  category:       string
  unit:           string
  capacity:       number | null
  projectName:    string
  clientName:     string
  date:           string
  maxQty:         number   // in pieces (DB value)
  quantity:       number   // in pieces (what gets stored)
  inputValue:     string   // user-facing input (feet/units based on capacity)
  condition:      "good" | "damaged"
  remarks:        string
  enabled:        boolean
}

interface RecordReturnModalProps {
  open:         boolean
  onClose:      () => void
  pendingItems: PendingReturnItem[]
  onSuccess:    () => void
}

export function RecordReturnModal({ open, onClose, pendingItems, onSuccess }: RecordReturnModalProps) {
  const { formatDate } = useFormatting()
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [rows,            setRows]            = useState<ReturnRow[]>([])
  const [notes,           setNotes]           = useState("")
  const [submitting,      setSubmitting]      = useState(false)

  // Unique project list derived from pending items
  const projects = useMemo(() => {
    const map = new Map<string, { projectId: string; projectName: string; clientName: string; count: number }>()
    for (const item of pendingItems) {
      if (!map.has(item.projectId)) {
        map.set(item.projectId, { projectId: item.projectId, projectName: item.projectName, clientName: item.clientName, count: 0 })
      }
      map.get(item.projectId)!.count++
    }
    return Array.from(map.values()).sort((a, b) => a.projectName.localeCompare(b.projectName))
  }, [pendingItems])

  // When project changes, rebuild rows for all items in that project
  useEffect(() => {
    if (!selectedProject) { setRows([]); return }
    const matching = pendingItems.filter(i => i.projectId === selectedProject)
    setRows(matching.map(item => {
      const maxFeet = item.capacity && item.unit !== "TR"
        ? item.maxQty * item.capacity
        : item.maxQty
      return {
        stockOutItemId: item.stockOutItemId,
        inventoryId:    item.inventoryId,
        itemName:       item.itemName,
        category:       item.category,
        unit:           item.unit,
        capacity:       item.capacity ?? null,
        projectName:    item.projectName,
        clientName:     item.clientName,
        date:           item.date,
        maxQty:         item.maxQty,
        quantity:       item.maxQty,
        inputValue:     String(maxFeet),
        condition:      "good" as const,
        remarks:        "",
        enabled:        false,
      }
    }))
  }, [selectedProject, pendingItems])

  // Reset when modal closes
  useEffect(() => {
    if (!open) {
      setSelectedProject("")
      setRows([])
      setNotes("")
    }
  }, [open])

  const updateRow = (idx: number, patch: Partial<ReturnRow>) =>
    setRows(prev => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))

  const selectedCount = rows.filter(r => r.enabled && r.quantity > 0).length
  const allEnabled    = rows.length > 0 && rows.every(r => r.enabled)

  const handleToggleAll = () =>
    setRows(prev => prev.map(r => ({ ...r, enabled: !allEnabled })))

  const handleSubmit = async () => {
    const selected = rows.filter(r => r.enabled && r.quantity > 0)
    if (selected.length === 0) { toast.error("Select at least one item to return"); return }
    for (const r of selected) {
      const maxDisplay = r.capacity && r.unit !== "TR" ? r.maxQty * r.capacity : r.maxQty
      const inputNum = parseFloat(r.inputValue) || 0
      if (inputNum <= 0) {
        toast.error(`Enter a valid return quantity for "${r.itemName}"`)
        return
      }
      if (inputNum > maxDisplay) {
        toast.error(`Qty for "${r.itemName}" cannot exceed ${maxDisplay} ${r.unit}`)
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await api.post("/api/stock-return", {
        projectId: selectedProject || null,
        notes:     notes || null,
        items: selected.map(r => {
          // Convert user input (feet/units) back to pieces for DB storage
          const inputNum = parseFloat(r.inputValue) || 0
          const piecesQty = r.capacity && r.unit !== "TR"
            ? Math.max(1, Math.round(inputNum / r.capacity))
            : Math.round(inputNum)
          return {
            stockOutItemId: r.stockOutItemId,
            inventoryId:    r.inventoryId,
            quantity:       Math.min(piecesQty, r.maxQty),
            condition:      r.condition,
            remarks:        r.remarks || null,
          }
        }),
      })
      if (res.data.success) {
        toast.success(`${selected.length} item(s) returned to inventory`)
        onSuccess()
        onClose()
      } else {
        toast.error(res.data.error || "Failed to process return")
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Something went wrong")
    } finally {
      setSubmitting(false)
    }
  }

  const selectedProjectMeta = projects.find(p => p.projectId === selectedProject)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl flex flex-col max-h-[90vh]">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-blue-600" />
            Record Item Return
          </DialogTitle>
          <DialogDescription>
            Select a product, then choose which stock-out transactions to return.
          </DialogDescription>
        </DialogHeader>

        {/* Step 1 — Project selection */}
        <div className="flex-shrink-0 space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Step 1 — Select Project
          </Label>
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a project..." />
            </SelectTrigger>
            <SelectContent>
              {projects.length === 0 ? (
                <div className="px-3 py-4 text-sm text-muted-foreground text-center">No pending items</div>
              ) : (
                projects.map(p => (
                  <SelectItem key={p.projectId} value={p.projectId}>
                    <div className="flex items-center gap-2">
                      <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">{p.projectName}</span>
                      {p.clientName && <span className="text-muted-foreground text-xs">· {p.clientName}</span>}
                      <Badge variant="secondary" className="text-xs ml-1">{p.count} item{p.count !== 1 ? "s" : ""}</Badge>
                    </div>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        {/* Step 2 — Items for selected project */}
        {selectedProject && (
          <>
            <div className="flex items-center justify-between flex-shrink-0">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Step 2 — Items to Return
                {selectedProjectMeta && (
                  <span className="ml-2 normal-case font-normal text-foreground">
                    from <span className="font-semibold">{selectedProjectMeta.projectName}</span>
                  </span>
                )}
              </Label>
              {rows.length > 1 && (
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={handleToggleAll}>
                  {allEnabled ? "Deselect All" : "Select All"}
                </Button>
              )}
            </div>

            <div className="overflow-y-auto max-h-[45vh] -mx-6 px-6">
              <div className="space-y-3 pb-2">
                {rows.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    No pending transactions for this product.
                  </div>
                ) : rows.map((row, idx) => (
                  <div
                    key={row.stockOutItemId}
                    className={`border rounded-lg p-3.5 space-y-3 transition-colors ${
                      row.enabled
                        ? "border-blue-200 bg-blue-50/40 dark:border-blue-500/30 dark:bg-blue-500/5"
                        : "border-border bg-muted/20"
                    }`}
                  >
                    {/* Transaction header */}
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={row.enabled}
                          onChange={e => updateRow(idx, { enabled: e.target.checked })}
                          className="h-4 w-4 mt-0.5 rounded border-gray-300 text-blue-600 cursor-pointer"
                        />
                        <div className="min-w-0 space-y-0.5">
                          {/* Item name + category */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-sm">{row.itemName}</span>
                            {row.category && (
                              <Badge variant="outline" className="text-xs py-0 px-1.5">{row.category}</Badge>
                            )}
                            <Badge variant="secondary" className="text-xs py-0 px-1.5">{row.unit}</Badge>
                            {row.capacity && row.unit !== "TR" && (
                              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                {row.maxQty * row.capacity} {row.unit} available
                              </span>
                            )}
                          </div>
                          {/* Reference + client */}
                          <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                            {row.reference || "—"}
                            {row.clientName && (
                              <span className="text-xs">· {row.clientName}</span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground/70">
                            Issued: {formatDate(row.date)}
                          </div>
                        </div>
                      </label>
                      <div className="text-right shrink-0">
                        <div className="text-xs text-muted-foreground">Max returnable</div>
                        <div className="font-semibold text-sm">
                          {row.capacity && row.unit !== "TR"
                            ? `${row.maxQty * row.capacity} ${row.unit}`
                            : `${row.maxQty}${row.unit ? ` ${row.unit}` : ""}`}
                        </div>
                      </div>
                    </div>

                    {/* Return detail inputs */}
                    {row.enabled && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">
                            Return Quantity
                            {row.capacity && row.unit !== "TR" && (
                              <span className="ml-1 normal-case font-normal">({row.unit})</span>
                            )}
                          </Label>
                          <Input
                            type="number"
                            min={1}
                            max={row.capacity && row.unit !== "TR" ? row.maxQty * row.capacity : row.maxQty}
                            value={row.inputValue}
                            onChange={e => {
                              const raw = e.target.value
                              const num = parseFloat(raw) || 0
                              const maxDisplay = row.capacity && row.unit !== "TR"
                                ? row.maxQty * row.capacity
                                : row.maxQty
                              const piecesQty = row.capacity && row.unit !== "TR"
                                ? Math.max(1, Math.round(Math.min(num, maxDisplay) / row.capacity))
                                : Math.min(Math.max(1, Math.round(num)), row.maxQty)
                              updateRow(idx, { inputValue: raw, quantity: piecesQty })
                            }}
                            className="h-8 text-sm"
                          />
                          {row.capacity && row.unit !== "TR" && parseFloat(row.inputValue) > 0 && (
                            <div className="text-xs text-blue-600">
                              = {Math.max(1, Math.round(parseFloat(row.inputValue) / row.capacity))} pcs
                            </div>
                          )}
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Condition</Label>
                          <Select
                            value={row.condition}
                            onValueChange={(v: "good" | "damaged") => updateRow(idx, { condition: v })}
                          >
                            <SelectTrigger className="h-8 text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="good">
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                                  Good
                                </span>
                              </SelectItem>
                              <SelectItem value="damaged">
                                <span className="flex items-center gap-1.5">
                                  <AlertTriangle className="h-3.5 w-3.5 text-orange-500" />
                                  Damaged
                                </span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="col-span-2 space-y-1">
                          <Label className="text-xs text-muted-foreground">Remarks (optional)</Label>
                          <Input
                            placeholder="e.g. Minor wear, cleaned before return"
                            value={row.remarks}
                            onChange={e => updateRow(idx, { remarks: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>

                        {row.condition === "damaged" && (
                          <div className="col-span-2 flex items-center gap-2 text-xs text-orange-600 bg-orange-50 dark:bg-orange-500/10 dark:text-orange-400 px-3 py-2 rounded-md border border-orange-200 dark:border-orange-500/30">
                            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                            Damaged items will be returned to inventory but flagged for review.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="flex-shrink-0 space-y-1.5 pt-1">
              <Label className="text-xs text-muted-foreground">Return Notes (optional)</Label>
              <Textarea
                placeholder="Any general notes about this return..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="text-sm resize-none"
                rows={2}
              />
            </div>
          </>
        )}

        {/* Footer */}
        <div className="flex-shrink-0 flex items-center justify-between pt-3 border-t">
          <span className="text-xs text-muted-foreground">
            {!selectedProject
              ? "Select a project to continue"
              : selectedCount > 0
                ? <span className="text-blue-600 dark:text-blue-400 font-medium">{selectedCount} item{selectedCount !== 1 ? "s" : ""} selected</span>
                : "Check items to return"}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={submitting || selectedCount === 0 || !selectedProject}
            >
              {submitting
                ? "Processing..."
                : selectedCount > 0
                  ? `Confirm Return (${selectedCount})`
                  : "Confirm Return"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

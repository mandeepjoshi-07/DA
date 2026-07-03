"use client"

import React, { useState } from "react"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { RotateCcw, AlertTriangle, CheckCircle } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"

interface StockOutItemForReturn {
  id: string
  quantity: number
  serialNumber: string
  alreadyReturned?: number
  inventory: {
    id: string
    inventoryItem: {
      id: string
      name: string
      category: string
      unit: string
    }
  }
}

interface ReturnItemsModalProps {
  open: boolean
  onClose: () => void
  projectId: string
  projectName: string
  returnableItems: StockOutItemForReturn[]
  onSuccess: () => void
}

interface ReturnRow {
  stockOutItemId: string
  inventoryId: string
  itemName: string
  unit: string
  maxQty: number
  quantity: number
  condition: "good" | "damaged"
  remarks: string
  enabled: boolean
}

export function ReturnItemsModal({
  open,
  onClose,
  projectId,
  projectName,
  returnableItems,
  onSuccess,
}: ReturnItemsModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [notes, setNotes] = useState("")

  const [rows, setRows] = useState<ReturnRow[]>(() =>
    returnableItems.map(item => ({
      stockOutItemId: item.id,
      inventoryId: item.inventory.id,
      itemName: item.inventory.inventoryItem.name,
      unit: item.inventory.inventoryItem.unit,
      maxQty: item.quantity - (item.alreadyReturned ?? 0),
      quantity: item.quantity - (item.alreadyReturned ?? 0),
      condition: "good",
      remarks: "",
      enabled: (item.quantity - (item.alreadyReturned ?? 0)) > 0,
    }))
  )

  const updateRow = (idx: number, patch: Partial<ReturnRow>) => {
    setRows(prev => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  const handleSubmit = async () => {
    const selected = rows.filter(r => r.enabled && r.quantity > 0)
    if (selected.length === 0) {
      toast.error("Select at least one item to return")
      return
    }
    for (const r of selected) {
      if (r.quantity > r.maxQty) {
        toast.error(`Return qty for "${r.itemName}" cannot exceed ${r.maxQty}`)
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await api.post("/api/stock-return", {
        projectId,
        notes: notes || null,
        items: selected.map(r => ({
          stockOutItemId: r.stockOutItemId,
          inventoryId: r.inventoryId,
          quantity: r.quantity,
          condition: r.condition,
          remarks: r.remarks || null,
        })),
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

  const anyEnabled = rows.some(r => r.enabled && r.quantity > 0)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-blue-600" />
            Return Items to Inventory
          </DialogTitle>
          <DialogDescription>
            {projectName && (
              <>Project: <span className="font-medium text-foreground">{projectName}</span></>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {rows.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No returnable items found for this stock-out record.
            </div>
          )}

          {rows.map((row, idx) => (
            <div
              key={row.stockOutItemId}
              className={`border rounded-lg p-4 space-y-3 transition-colors ${
                row.enabled ? "border-blue-200 bg-blue-50/30" : "border-gray-200 bg-gray-50 opacity-60"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={e => updateRow(idx, { enabled: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600"
                    disabled={row.maxQty === 0}
                  />
                  <span className="font-medium text-sm">{row.itemName}</span>
                  <Badge variant="outline" className="text-xs">{row.unit}</Badge>
                </div>
                {row.maxQty === 0 ? (
                  <Badge variant="secondary" className="text-xs">Fully Returned</Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">Max returnable: {row.maxQty}</span>
                )}
              </div>

              {row.enabled && row.maxQty > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">Return Quantity</Label>
                    <Input
                      type="number"
                      min={1}
                      max={row.maxQty}
                      value={row.quantity}
                      onChange={e => {
                        const v = parseInt(e.target.value) || 0
                        updateRow(idx, { quantity: Math.min(v, row.maxQty) })
                      }}
                      className="h-8 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-gray-600">Condition</Label>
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
                    <Label className="text-xs text-gray-600">Remarks (optional)</Label>
                    <Input
                      placeholder="e.g. Minor wear, cleaned before return"
                      value={row.remarks}
                      onChange={e => updateRow(idx, { remarks: e.target.value })}
                      className="h-8 text-sm"
                    />
                  </div>

                  {row.condition === "damaged" && (
                    <div className="col-span-2 flex items-center gap-2 text-xs text-orange-600 bg-orange-50 px-3 py-2 rounded-md border border-orange-200">
                      <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                      Damaged items will be returned to inventory but flagged. Admin can decide to repair or write off.
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {rows.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Return Notes (optional)</Label>
              <Textarea
                placeholder="Any general notes about this return..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="text-sm resize-none"
                rows={2}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting || !anyEnabled}>
            {submitting ? "Processing..." : "Confirm Return"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

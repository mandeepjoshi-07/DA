"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"

export interface PaymentTerm {
  id: string
  label: string
  days: number
}

interface AddPaymentTermModalProps {
  open: boolean
  onClose: () => void
  onCreated: (term: PaymentTerm) => void
  onUpdated?: (term: PaymentTerm) => void
  onDeleted?: (id: string) => void
}

interface FormErrors {
  title?: string
  days?: string
}

export function AddPaymentTermModal({
  open,
  onClose,
  onCreated,
  onUpdated,
  onDeleted,
}: AddPaymentTermModalProps) {
  const [terms, setTerms] = useState<PaymentTerm[]>([])
  const [loadingTerms, setLoadingTerms] = useState(false)

  // form state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [days, setDays] = useState("")
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)

  // delete confirm
  const [deleteTarget, setDeleteTarget] = useState<PaymentTerm | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoadingTerms(true)
    api
      .get("/api/payment-terms", { suppressErrorToast: true })
      .then((res) => setTerms(res.data?.data || []))
      .catch(() => {})
      .finally(() => setLoadingTerms(false))
  }, [open])

  const resetForm = () => {
    setEditingId(null)
    setTitle("")
    setDays("")
    setErrors({})
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const startEdit = (term: PaymentTerm) => {
    // label is like "Net 30 Days" — strip " {days} Days" suffix to get the title prefix
    const suffix = ` ${term.days} Days`
    const titlePart = term.label.endsWith(suffix)
      ? term.label.slice(0, -suffix.length)
      : term.label
    setEditingId(term.id)
    setTitle(titlePart)
    setDays(String(term.days))
    setErrors({})
  }

  const validate = (): boolean => {
    const newErrors: FormErrors = {}
    if (!title.trim()) newErrors.title = "Title is required"
    const daysNum = parseInt(days, 10)
    if (!days) newErrors.days = "Number of days is required"
    else if (isNaN(daysNum) || daysNum <= 0) newErrors.days = "Enter a valid number of days"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    const daysNum = parseInt(days, 10)
    const label = `${title.trim()} ${daysNum} Days`
    setSubmitting(true)
    try {
      if (editingId) {
        const res = await api.post(`/api/payment-terms/${editingId}`, { label, days: daysNum })
        const updated: PaymentTerm = res.data.data
        setTerms((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
        onUpdated?.(updated)
        toast.success("Payment term updated")
      } else {
        const res = await api.post("/api/payment-terms", { label, days: daysNum })
        const created: PaymentTerm = res.data.data
        setTerms((prev) => [...prev, created])
        onCreated(created)
        toast.success("Payment term added")
      }
      resetForm()
    } catch {
      // global toast
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/api/payment-terms/${deleteTarget.id}`)
      setTerms((prev) => prev.filter((t) => t.id !== deleteTarget.id))
      onDeleted?.(deleteTarget.id)
      toast.success("Payment term deleted")
      if (editingId === deleteTarget.id) resetForm()
    } catch {
      // global toast
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  const preview = title.trim() && days ? `${title.trim()} ${days} Days` : ""

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent className="sm:max-w-[540px] max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Manage Payment Terms</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 min-h-0">
            {/* Add / Edit form */}
            <div className="border rounded-md p-4 space-y-3 bg-muted/20">
              <p className="text-sm font-medium text-foreground">
                {editingId ? "Edit Payment Term" : "Add New Payment Term"}
              </p>

              <div className="space-y-1.5">
                <Label>
                  Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder="e.g. Net, Advance, Due on Receipt"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }))
                  }}
                  className={errors.title ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.title && <p className="text-xs text-red-500">{errors.title}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>
                  Number of Days <span className="text-red-500">*</span>
                </Label>
                <Input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="e.g. 15"
                  value={days}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "")
                    setDays(val)
                    if (errors.days) setErrors((prev) => ({ ...prev, days: undefined }))
                  }}
                  className={errors.days ? "border-red-500 focus-visible:ring-red-500" : ""}
                />
                {errors.days && <p className="text-xs text-red-500">{errors.days}</p>}
              </div>

              {preview && (
                <p className="text-sm text-muted-foreground">
                  Preview: <span className="font-medium text-foreground">{preview}</span>
                </p>
              )}

              <div className="flex gap-2 pt-1">
                {editingId && (
                  <Button variant="outline" size="sm" onClick={resetForm} disabled={submitting}>
                    Cancel Edit
                  </Button>
                )}
                <Button size="sm" onClick={handleSubmit} disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingId ? "Update Term" : "Add Term"}
                </Button>
              </div>
            </div>

            {/* Existing terms list */}
            {loadingTerms ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : terms.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No payment terms yet.</p>
            ) : (
              <div className="border rounded-md overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted border-b sticky top-0 z-10">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Label</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground w-20">Days</th>
                      <th className="px-3 py-2 w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {terms.map((term, i) => (
                      <tr
                        key={term.id}
                        className={`border-b last:border-0 ${editingId === term.id ? "bg-primary/5" : i % 2 === 0 ? "" : "bg-muted/30"}`}
                      >
                        <td className="px-3 py-2">{term.label}</td>
                        <td className="px-3 py-2 text-muted-foreground">{term.days}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1 justify-end">
                            <button
                              onClick={() => startEdit(term)}
                              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(term)}
                              className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="pt-3 border-t flex justify-end">
            <Button variant="outline" onClick={handleClose}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Payment Term"
        description={`Are you sure you want to delete "${deleteTarget?.label}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </>
  )
}

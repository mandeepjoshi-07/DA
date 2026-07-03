"use client"

import { Loader2, TriangleAlert } from "lucide-react"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: "destructive" | "default"
  loading?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Are you sure?",
  description = "This action cannot be undone.",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-[580px] flex flex-col p-0 gap-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-4 pb-3 border-b shrink-0">
          <div className="flex items-center gap-3">
            {variant === "destructive" && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/20">
                <TriangleAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
            )}
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-4">
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-3 border-t shrink-0 bg-muted/30">
          <Button variant="outline" onClick={onClose} disabled={loading} className="min-w-[90px]">
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm} disabled={loading} className="min-w-[90px]">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

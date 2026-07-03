"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FolderOpen, User, Wrench } from "lucide-react"

export type InvoiceType = "PROJECT" | "INDIVIDUAL" | "SERVICE"

interface InvoiceTypeSelectorProps {
  open: boolean
  onClose: () => void
  onSelect: (type: InvoiceType) => void
}

const TYPES = [
  {
    type: "PROJECT" as InvoiceType,
    icon: FolderOpen,
    label: "Project",
    description: "Invoice against a project — client auto-filled from project",
    color: "text-blue-600 dark:text-blue-400",
    bg: "hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-blue-500/15 dark:hover:border-blue-500/30",
  },
  {
    type: "INDIVIDUAL" as InvoiceType,
    icon: User,
    label: "Individual",
    description: "Direct invoice to a client or person, not linked to a project",
    color: "text-green-600 dark:text-green-400",
    bg: "hover:bg-green-50 hover:border-green-300 dark:hover:bg-green-500/15 dark:hover:border-green-500/30",
  },
  {
    type: "SERVICE" as InvoiceType,
    icon: Wrench,
    label: "Service (AMC)",
    description: "Invoice under an AMC contract — client auto-filled from AMC",
    color: "text-orange-600 dark:text-orange-400",
    bg: "hover:bg-orange-50 hover:border-orange-300 dark:hover:bg-orange-500/15 dark:hover:border-orange-500/30",
  },
]

export function InvoiceTypeSelector({ open, onClose, onSelect }: InvoiceTypeSelectorProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle>Select Invoice Type</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          {TYPES.map(({ type, icon: Icon, label, description, color, bg }) => (
            <button
              key={type}
              onClick={() => onSelect(type)}
              className={`flex items-start gap-4 rounded-lg border p-4 text-left transition-colors ${bg} border-border`}
            >
              <div className={`mt-0.5 shrink-0 ${color}`}>
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FolderOpen, User, Wrench } from "lucide-react"

export type StockOutType = "PROJECT" | "INDIVIDUAL" | "SERVICE"

interface StockOutTypeSelectorProps {
  open: boolean
  onClose: () => void
  onSelect: (type: StockOutType) => void
}

const TYPES = [
  {
    type: "PROJECT" as StockOutType,
    icon: FolderOpen,
    label: "Project",
    description: "Issue items against a project's procurement list",
    color: "text-blue-600 dark:text-blue-400",
    bg: "hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-blue-500/15 dark:hover:border-blue-500/30",
  },
  {
    type: "INDIVIDUAL" as StockOutType,
    icon: User,
    label: "Individual",
    description: "Issue items with an invoice to a client or person",
    color: "text-green-600 dark:text-green-400",
    bg: "hover:bg-green-50 hover:border-green-300 dark:hover:bg-green-500/15 dark:hover:border-green-500/30",
  },
  {
    type: "SERVICE" as StockOutType,
    icon: Wrench,
    label: "Service",
    description: "Issue items for a service job under an AMC contract",
    color: "text-orange-600 dark:text-orange-400",
    bg: "hover:bg-orange-50 hover:border-orange-300 dark:hover:bg-orange-500/15 dark:hover:border-orange-500/30",
  },
]

export function StockOutTypeSelector({ open, onClose, onSelect }: StockOutTypeSelectorProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle>Select Stock Out Type</DialogTitle>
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

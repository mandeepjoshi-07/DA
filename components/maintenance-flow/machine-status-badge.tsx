"use client"

import { cn } from "@/lib/utils"
import type { MachineContractStatus } from "@/lib/maintenance-flow/machine-status"

interface MachineStatusBadgeProps {
  status: MachineContractStatus
  displayLabel: string
  color: string
  bgColor: string
  className?: string
}

export function MachineStatusBadge({ status, displayLabel, color, bgColor, className }: MachineStatusBadgeProps) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", bgColor, color, className)}>
      {displayLabel}
    </span>
  )
}

export function machineStatusColors(label: MachineContractStatus) {
  switch (label) {
    case "free-active": return { color: "text-green-700", bgColor: "bg-green-100" }
    case "free-upcoming": return { color: "text-yellow-700", bgColor: "bg-yellow-100" }
    case "paid-required": return { color: "text-orange-700", bgColor: "bg-orange-100" }
    case "paid-active": return { color: "text-purple-700", bgColor: "bg-purple-100" }
    case "expired": return { color: "text-red-700", bgColor: "bg-red-100" }
    case "inactive": return { color: "text-gray-500", bgColor: "bg-gray-100" }
  }
}

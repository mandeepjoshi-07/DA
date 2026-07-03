export type MachineContractStatus = "free-active" | "free-upcoming" | "paid-required" | "paid-active" | "expired" | "inactive"

export interface MachineStatusInput {
  installationDate: Date
  warrantyEndDate?: Date | null
  freeMonths: number
  freeServiceCount: number
  alertDays: number
  paidConfig?: {
    startDate?: string
    endDate?: string
    pricePerVisit?: number
    billingCycle?: string
  } | null
  status: string
  serviceEntriesCount: number
}

export interface MachineStatusResult {
  label: MachineContractStatus
  displayLabel: string
  color: string
  bgColor: string
  freeExpiry: Date
  daysUntilFreeExpiry: number
  isInAlertWindow: boolean
  servicesUsed: number
  servicesRemaining: number
}

export function computeMachineStatus(machine: MachineStatusInput): MachineStatusResult {
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  const installDate = new Date(machine.installationDate)
  installDate.setHours(0, 0, 0, 0)

  const freeExpiry = new Date(installDate)
  freeExpiry.setMonth(freeExpiry.getMonth() + machine.freeMonths)

  const daysUntilFreeExpiry = Math.ceil((freeExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  const isInAlertWindow = daysUntilFreeExpiry <= machine.alertDays && daysUntilFreeExpiry > 0
  const servicesUsed = machine.serviceEntriesCount
  const servicesRemaining = Math.max(0, machine.freeServiceCount - servicesUsed)

  if (machine.status === "inactive") {
    return {
      label: "inactive",
      displayLabel: "Inactive",
      color: "text-gray-500",
      bgColor: "bg-gray-100",
      freeExpiry,
      daysUntilFreeExpiry,
      isInAlertWindow: false,
      servicesUsed,
      servicesRemaining,
    }
  }

  // Check if paid contract is active (only needs startDate — endDate is optional)
  if (machine.paidConfig?.startDate) {
    const paidStart = new Date(machine.paidConfig.startDate)
    if (now >= paidStart) {
      // If endDate is set and has passed, fall through to expired
      if (machine.paidConfig.endDate) {
        const paidEnd = new Date(machine.paidConfig.endDate)
        if (now > paidEnd) {
          return {
            label: "expired",
            displayLabel: "Expired",
            color: "text-red-700",
            bgColor: "bg-red-100",
            freeExpiry,
            daysUntilFreeExpiry,
            isInAlertWindow,
            servicesUsed,
            servicesRemaining,
          }
        }
      }
      return {
        label: "paid-active",
        displayLabel: "Paid Active",
        color: "text-purple-700",
        bgColor: "bg-purple-100",
        freeExpiry,
        daysUntilFreeExpiry,
        isInAlertWindow,
        servicesUsed,
        servicesRemaining,
      }
    }
  }

  if (now > freeExpiry || servicesRemaining === 0) {
    return {
      label: "expired",
      displayLabel: "Expired",
      color: "text-red-700",
      bgColor: "bg-red-100",
      freeExpiry,
      daysUntilFreeExpiry,
      isInAlertWindow,
      servicesUsed,
      servicesRemaining,
    }
  }

  if (daysUntilFreeExpiry <= 30) {
    return {
      label: "free-upcoming",
      displayLabel: "Free (Expiring Soon)",
      color: "text-yellow-700",
      bgColor: "bg-yellow-100",
      freeExpiry,
      daysUntilFreeExpiry,
      isInAlertWindow,
      servicesUsed,
      servicesRemaining,
    }
  }

  return {
    label: "free-active",
    displayLabel: "Free Active",
    color: "text-green-700",
    bgColor: "bg-green-100",
    freeExpiry,
    daysUntilFreeExpiry,
    isInAlertWindow,
    servicesUsed,
    servicesRemaining,
  }
}

export function computeNextBillingDate(paidConfig: { startDate?: string; billingCycle?: string; price?: number } | null | undefined): Date | null {
  if (!paidConfig?.startDate || !paidConfig?.billingCycle) return null

  const start = new Date(paidConfig.startDate)
  const now = new Date()
  now.setHours(0, 0, 0, 0)

  const cycleMonths: Record<string, number> = {
    monthly: 1,
    quarterly: 3,
    "half-yearly": 6,
    yearly: 12,
    "per-visit": 0,
  }

  const months = cycleMonths[paidConfig.billingCycle] ?? 1
  if (months === 0) return null // per-visit — no fixed cycle

  let next = new Date(start)
  while (next <= now) {
    next.setMonth(next.getMonth() + months)
  }
  return next
}

export function getAlertMachines<T extends MachineStatusInput>(machines: T[]): T[] {
  return machines.filter((m) => {
    const result = computeMachineStatus(m)
    return result.isInAlertWindow || result.label === "paid-required" || result.label === "expired"
  })
}

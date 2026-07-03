import type { Notification } from "@/types/notification"
import {
  Bell,
  FolderKanban,
  MessageSquare,
  Package,
  CreditCard,
  Wrench,
  Users,
  Settings,
  type LucideIcon,
} from "lucide-react"

// ──────────────────────────────────────────────────────────────────────────────
// Criticality — ranked severity with bold visual distinction.
// ──────────────────────────────────────────────────────────────────────────────

export type Criticality = "critical" | "high" | "medium" | "low"

export const CRITICALITY_ORDER: Criticality[] = ["critical", "high", "medium", "low"]

export interface CriticalityMeta {
  label: string
  /** Tailwind classes for a small badge / pill. */
  badgeClass: string
  /** Tailwind class for a colored left-border stripe (border-l-4). */
  borderClass: string
  /** Tailwind class for the row background tint. */
  rowBgClass: string
  /** Tailwind class for the icon color. */
  iconColorClass: string
  /** Tailwind class for stat-card icon backgrounds. */
  statIconBg: string
}

export const CRITICALITY_META: Record<Criticality, CriticalityMeta> = {
  critical: {
    label: "Critical",
    badgeClass: "bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400",
    borderClass: "border-l-red-500",
    rowBgClass: "bg-red-50/40 dark:bg-red-950/20",
    iconColorClass: "text-red-600",
    statIconBg: "bg-red-100 text-red-600",
  },
  high: {
    label: "High",
    badgeClass: "bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-900/30 dark:text-orange-400",
    borderClass: "border-l-orange-500",
    rowBgClass: "bg-orange-50/40 dark:bg-orange-950/20",
    iconColorClass: "text-orange-600",
    statIconBg: "bg-orange-100 text-orange-600",
  },
  medium: {
    label: "Medium",
    badgeClass: "bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400",
    borderClass: "border-l-blue-500",
    rowBgClass: "bg-blue-50/30 dark:bg-blue-950/15",
    iconColorClass: "text-blue-600",
    statIconBg: "bg-blue-100 text-blue-600",
  },
  low: {
    label: "Low",
    badgeClass: "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400",
    borderClass: "border-l-emerald-500",
    rowBgClass: "bg-emerald-50/30 dark:bg-emerald-950/15",
    iconColorClass: "text-emerald-600",
    statIconBg: "bg-emerald-100 text-emerald-600",
  },
}

// ──────────────────────────────────────────────────────────────────────────────
// Categories — a notification's domain (Projects, Inventory, etc.).
// ──────────────────────────────────────────────────────────────────────────────

export type Category =
  | "projects"
  | "enquiries"
  | "inventory"
  | "finance"
  | "maintenance"
  | "hrms"
  | "system"
  | "general"

export interface CategoryMeta {
  label: string
  icon: LucideIcon
  /** Tailwind classes for the category badge. */
  badgeClass: string
  /** Tailwind class for the category icon color. */
  iconColorClass: string
}

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  projects: {
    label: "Projects",
    icon: FolderKanban,
    badgeClass: "bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400",
    iconColorClass: "text-indigo-600",
  },
  enquiries: {
    label: "CRM",
    icon: MessageSquare,
    badgeClass: "bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-400",
    iconColorClass: "text-purple-600",
  },
  inventory: {
    label: "Inventory",
    icon: Package,
    badgeClass: "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400",
    iconColorClass: "text-emerald-600",
  },
  finance: {
    label: "Finance",
    icon: CreditCard,
    badgeClass: "bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400",
    iconColorClass: "text-amber-600",
  },
  maintenance: {
    label: "Maintenance",
    icon: Wrench,
    badgeClass: "bg-cyan-100 text-cyan-700 border border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400",
    iconColorClass: "text-cyan-600",
  },
  hrms: {
    label: "HRMS",
    icon: Users,
    badgeClass: "bg-pink-100 text-pink-700 border border-pink-200 dark:bg-pink-900/30 dark:text-pink-400",
    iconColorClass: "text-pink-600",
  },
  system: {
    label: "System",
    icon: Settings,
    badgeClass: "bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400",
    iconColorClass: "text-slate-600",
  },
  general: {
    label: "General",
    icon: Bell,
    badgeClass: "bg-gray-100 text-gray-700 border border-gray-200 dark:bg-gray-900/30 dark:text-gray-400",
    iconColorClass: "text-gray-600",
  },
}

// ──────────────────────────────────────────────────────────────────────────────
// Heuristics — derive category + criticality from the notification's content.
// ──────────────────────────────────────────────────────────────────────────────

const CATEGORY_RULES: Array<[Category, RegExp]> = [
  ["finance",     /\binvoice|payment|paid|overdue|due|tax|billing|refund|wallet|subscription\b/i],
  ["inventory",   /\bstock|inventory|item|sku|warehouse|receiving|purchase order|po\b/i],
  ["maintenance", /\bmaintenance|service|breakdown|repair|inspection|technician\b/i],
  ["projects",    /\bproject|workflow|stage|task|milestone\b/i],
  ["enquiries",   /\benquir|lead|client|conversion|quote|quotation\b/i],
  ["hrms",        /\bemployee|attendance|leave|payroll|salary|hr\b/i],
  ["system",      /\bsystem|update|deploy|outage|backup|security|login\b/i],
]

const URL_RULES: Array<[Category, RegExp]> = [
  ["projects",    /^\/projects(\/|$)/],
  ["enquiries",   /^\/enquiries(\/|$)|^\/clients(\/|$)/],
  ["inventory",   /^\/(items|inventory|stock-out|suppliers|purchase-orders|receiving|procurement-projects)(\/|$)/],
  ["finance",     /^\/(invoices|payments|accounts|billing|subscription)(\/|$)/],
  ["maintenance", /^\/maintenance(\/|$)/],
  ["hrms",        /^\/(hrms|attendance)(\/|$)/],
  ["system",      /^\/(settings|users|notifications)(\/|$)/],
]

const CRITICALITY_KEYWORD_RULES: Array<[Criticality, RegExp]> = [
  ["critical", /\b(overdue|expired|outage|breach|failed|critical|urgent|out of stock|past due|incident)\b/i],
  ["high",     /\b(warning|low stock|expiring|expires|due soon|reminder|action required|pending approval)\b/i],
  ["low",      /\b(completed|received|approved|paid|success|resolved|closed)\b/i],
]

export function getCategory(notification: Notification): Category {
  const haystack = `${notification.title || ""} ${notification.message || ""}`
  // First try keyword-based detection on title + message.
  for (const [cat, re] of CATEGORY_RULES) {
    if (re.test(haystack)) return cat
  }
  // Then check the actionUrl prefix.
  if (notification.actionUrl) {
    try {
      const path = new URL(
        notification.actionUrl,
        typeof window !== "undefined" ? window.location.origin : "http://localhost"
      ).pathname
      for (const [cat, re] of URL_RULES) {
        if (re.test(path)) return cat
      }
    } catch {
      // ignore malformed urls
    }
  }
  return "general"
}

export function getCriticality(notification: Notification): Criticality {
  const haystack = `${notification.title || ""} ${notification.message || ""}`
  // Keyword overrides first — they're the most specific.
  for (const [level, re] of CRITICALITY_KEYWORD_RULES) {
    if (re.test(haystack)) return level
  }
  // Fall back to the type field — error → critical, warning → high, etc.
  switch (notification.type) {
    case "error":
      return "critical"
    case "warning":
      return "high"
    case "success":
      return "low"
    case "info":
    default:
      return "medium"
  }
}

export function classifyNotification(notification: Notification): {
  category: Category
  criticality: Criticality
} {
  return {
    category: getCategory(notification),
    criticality: getCriticality(notification),
  }
}

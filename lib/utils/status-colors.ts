/**
 * Centralized status color utility.
 * All status badges across the application should use these values
 * to ensure visual consistency.
 *
 * Color semantics:
 *  Green  – success / completed / active positive states
 *  Blue   – in-progress / sent / open states
 *  Yellow – waiting / pending / on-hold states
 *  Gray   – inactive / draft / neutral states
 *  Red    – error / rejected / cancelled / expired states
 *  Orange – partial states
 *  Purple – special pipeline states (quoted, etc.)
 */

export const STATUS_COLOR_MAP: Record<string, string> = {
  // ── Green (success / positive) ────────────────────────────────
  active:          "bg-green-100 text-green-800",
  approved:        "bg-green-100 text-green-800",
  paid:            "bg-green-100 text-green-800",
  completed:       "bg-green-100 text-green-800",
  received:        "bg-green-100 text-green-800",
  resolved:        "bg-green-100 text-green-800",
  available:       "bg-green-100 text-green-800",
  on_site:         "bg-green-100 text-green-800",
  delivered:       "bg-green-100 text-green-800",
  converted:       "bg-green-100 text-green-800",

  // ── Blue (in-progress / active pipeline) ─────────────────────
  in_progress:     "bg-blue-100 text-blue-800",
  "in-progress":   "bg-blue-100 text-blue-800",
  sent:            "bg-blue-100 text-blue-800",
  new:             "bg-blue-100 text-blue-800",
  en_route:        "bg-blue-100 text-blue-800",
  generated:       "bg-blue-100 text-blue-800",
  open:            "bg-blue-100 text-blue-800",
  coming_soon:     "bg-blue-100 text-blue-800",
  free_trial:      "bg-blue-100 text-blue-800",
  "free trial":    "bg-blue-100 text-blue-800",

  // ── Yellow (waiting / pending) ────────────────────────────────
  pending:         "bg-yellow-100 text-yellow-800",
  on_hold:         "bg-yellow-100 text-yellow-800",
  "on-hold":       "bg-yellow-100 text-yellow-800",
  "on hold":       "bg-yellow-100 text-yellow-800",
  scheduled:       "bg-yellow-100 text-yellow-800",
  on_break:        "bg-yellow-100 text-yellow-800",
  confirmed:       "bg-yellow-100 text-yellow-800",
  maintenance:     "bg-yellow-100 text-yellow-800",
  on_leave:        "bg-yellow-100 text-yellow-800",
  pending_receipt: "bg-yellow-100 text-yellow-800",

  // ── Gray (neutral / inactive) ─────────────────────────────────
  draft:           "bg-gray-100 text-gray-800",
  inactive:        "bg-gray-100 text-gray-800",
  offline:         "bg-gray-100 text-gray-800",
  closed:          "bg-gray-100 text-gray-800",
  paused:          "bg-gray-100 text-gray-800",

  // ── Red (error / failed / terminated) ────────────────────────
  rejected:           "bg-red-100 text-red-800",
  overdue:            "bg-red-100 text-red-800",
  cancelled:          "bg-red-100 text-red-800",
  suspended:          "bg-red-100 text-red-800",
  discontinued:       "bg-red-100 text-red-800",
  force_checked_out:  "bg-red-100 text-red-800",
  blocked:            "bg-red-100 text-red-800",
  resigned:           "bg-red-100 text-red-800",
  expired:            "bg-red-100 text-red-800",
  "trial expired":    "bg-red-100 text-red-800",
  trial_expired:      "bg-red-100 text-red-800",

  // ── Orange (partial) ──────────────────────────────────────────
  partially_paid:     "bg-orange-100 text-orange-800",
  partially_received: "bg-orange-100 text-orange-800",

  // ── Purple (special pipeline) ─────────────────────────────────
  quoted:             "bg-purple-100 text-purple-800",
}

/**
 * Returns the Tailwind color classes for a given status string.
 * Lookup is case-insensitive. Falls back to gray if status is unknown.
 */
export function getStatusColor(status: string): string {
  if (!status) return "bg-gray-100 text-gray-800"
  const key = status.toLowerCase().replace(/ /g, "_")
  // Try normalized key first, then the original lowercased value
  return (
    STATUS_COLOR_MAP[key] ??
    STATUS_COLOR_MAP[status.toLowerCase()] ??
    "bg-gray-100 text-gray-800"
  )
}

/**
 * Priority color map — badge background + text.
 * Semantic scale: low (green) → medium (yellow) → high (orange) → critical/urgent (red)
 */
export const PRIORITY_COLOR_MAP: Record<string, string> = {
  low:      "bg-green-100 text-green-800",
  medium:   "bg-yellow-100 text-yellow-800",
  high:     "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800",
  urgent:   "bg-red-100 text-red-800",
}

/**
 * Returns Tailwind badge classes for a given priority string.
 * Lookup is case-insensitive. Falls back to gray if unknown.
 */
export function getPriorityColor(priority: string): string {
  if (!priority) return "bg-gray-100 text-gray-800"
  return PRIORITY_COLOR_MAP[priority.toLowerCase()] ?? "bg-gray-100 text-gray-800"
}

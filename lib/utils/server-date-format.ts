/**
 * Server-side date formatting utility.
 * Mirrors the logic in lib/contexts/preferences-context.tsx so API routes,
 * email generators, and PDF builders can apply the company's stored dateFormat
 * without needing a React hook.
 *
 * Usage in an API route:
 *   const dateFormat = await getCompanyDateFormat(user.companyId)
 *   const formatted  = formatDateServer(someDate, dateFormat)
 */

import { prisma } from "@/lib/db"

/** Fetch a company's dateFormat setting from the DB. Falls back to "DD/MM/YYYY". */
export async function getCompanyDateFormat(companyId: string): Promise<string> {
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { dateFormat: true },
    })
    return company?.dateFormat || "DD/MM/YYYY"
  } catch {
    return "DD/MM/YYYY"
  }
}

/**
 * Format a date string / Date object using a dateFormat token.
 * Accepts the same token values that System Preferences → Date Format stores:
 *   MM/DD/YYYY | DD/MM/YYYY | YYYY-MM-DD | DD.MM.YYYY
 *   YYYY/MM/DD | DD-MM-YYYY | MM-DD-YYYY | DD MMM YYYY | MMMM DD, YYYY
 */
export function formatDateServer(
  date: Date | string | null | undefined,
  dateFormat: string
): string {
  if (!date) return "-"

  let d: Date
  if (typeof date === "string") {
    // ISO without timezone → treat as UTC to match client-side behaviour
    if (date.includes("T") && !date.includes("Z") && !date.includes("+") && !date.includes("-", 10)) {
      d = new Date(date + "Z")
    } else {
      d = new Date(date)
    }
  } else {
    d = date
  }

  if (isNaN(d.getTime())) return "-"

  switch (dateFormat) {
    case "MM/DD/YYYY":
      return d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
    case "DD/MM/YYYY":
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
    case "YYYY-MM-DD":
      return d.toLocaleDateString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" })
    case "DD.MM.YYYY":
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, ".")
    case "YYYY/MM/DD":
      return d.toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/-/g, "/")
    case "DD-MM-YYYY":
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    case "MM-DD-YYYY":
      return d.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }).replace(/\//g, "-")
    case "DD MMM YYYY":
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    case "MMMM DD, YYYY":
      return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    default:
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
  }
}

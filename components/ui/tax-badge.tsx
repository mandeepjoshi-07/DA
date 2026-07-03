"use client"

import { useFormatting } from "@/lib/hooks/use-formatting"

interface TaxConfig {
  taxCountry?: string | null
  taxRateDefault?: number | null
  taxType?: string | null
}

interface TaxBadgeProps {
  amount: number
  currency?: string | null
  taxConfig?: TaxConfig | null
  /** Fallback currency if currency prop is null/undefined */
  fallbackCurrency?: string
}

/**
 * Shows a "+GST → ₹X" badge when:
 *   - company country is India
 *   - currency is INR
 *   - tax rate > 0
 * For all other currencies, renders nothing.
 */
export function TaxBadge({ amount, currency, taxConfig, fallbackCurrency = "INR" }: TaxBadgeProps) {
  const { formatCurrencyFor } = useFormatting()

  if (!taxConfig || !amount) return null

  const curr = (currency || fallbackCurrency).toUpperCase()
  const isIndia = ["india", "in"].includes((taxConfig.taxCountry || "").trim().toLowerCase())
  const taxRate = Number(taxConfig.taxRateDefault || 0)

  if (!isIndia || curr !== "INR" || taxRate <= 0) return null

  const taxAmt = Math.round(amount * (taxRate / 100) * 100) / 100

  return (
    <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded px-1.5 py-0.5 whitespace-nowrap">
      +{taxConfig.taxType || "GST"} → {formatCurrencyFor(amount + taxAmt, curr)}
    </span>
  )
}

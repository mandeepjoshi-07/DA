"use client"

import { useFormatting } from "@/lib/hooks/use-formatting"

interface FormattedCurrencyProps {
  value: number | string
  fallback?: string
}

export function FormattedCurrency({ value, fallback = "-" }: FormattedCurrencyProps) {
  const { formatCurrency } = useFormatting()

  if (value === null || value === undefined || value === "") {
    return <span>{fallback}</span>
  }

  const num = typeof value === "string" ? Number(value) : value
  if (Number.isNaN(num)) {
    return <span>{fallback}</span>
  }

  return <span>{formatCurrency(num)}</span>
}



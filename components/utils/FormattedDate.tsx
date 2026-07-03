"use client"

import { useFormatting } from "@/lib/hooks/use-formatting"

interface FormattedDateProps {
  value: Date | string | number | null | undefined
  options?: {
    showTime?: boolean
    fallback?: string
  }
}

/**
 * FormattedDate component that displays dates according to company preferences
 * Uses the global dateFormat preference from preferences context
 */
export function FormattedDate({ value, options }: FormattedDateProps) {
  const { formatDate, formatDateTime } = useFormatting()

  if (!value) {
    return <span>{options?.fallback || "-"}</span>
  }

  try {
    const formatted = options?.showTime 
      ? formatDateTime(value) 
      : formatDate(value)
    
    return <span>{formatted}</span>
  } catch (error) {
    console.error("Error formatting date:", error)
    return <span>{options?.fallback || "Invalid Date"}</span>
  }
}


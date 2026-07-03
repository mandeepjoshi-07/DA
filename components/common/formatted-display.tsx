import React from 'react'
import { useFormatting } from '@/lib/hooks/use-formatting'

interface FormattedDisplayProps {
  type: 'date' | 'datetime' | 'currency' | 'percentage' | 'number' | 'time' | 'relative' | 'duration' | 'filesize'
  value: any
  className?: string
  options?: any
}

/**
 * A reusable component for displaying formatted values throughout the application
 * This component automatically uses the global preferences for formatting
 */
export function FormattedDisplay({ type, value, className = '', options }: FormattedDisplayProps) {
  const {
    formatDate,
    formatDateTime,
    formatCurrency,
    formatPercentage,
    formatNumberOnly,
    formatTime,
    formatRelativeTime,
    formatFileSize,
    formatDuration
  } = useFormatting()

  const renderValue = () => {
    if (value === null || value === undefined) return '—'

    switch (type) {
      case 'date':
        return formatDate(value)
      case 'datetime':
        return formatDateTime(value)
      case 'currency':
        return formatCurrency(value)
      case 'percentage':
        return formatPercentage(value, options?.decimals)
      case 'number':
        return formatNumberOnly(value, options)
      case 'time':
        return formatTime(value)
      case 'relative':
        return formatRelativeTime(value)
      case 'duration':
        return formatDuration(value)
      case 'filesize':
        return formatFileSize(value)
      default:
        return String(value)
    }
  }

  return (
    <span className={className}>
      {renderValue()}
    </span>
  )
}

// Convenience components for common use cases
export function FormattedDate({ value, className }: { value: Date | string; className?: string }) {
  return <FormattedDisplay type="date" value={value} className={className} />
}

export function FormattedDateTime({ value, className }: { value: Date | string; className?: string }) {
  return <FormattedDisplay type="datetime" value={value} className={className} />
}

export function FormattedCurrency({ value, className }: { value: number; className?: string }) {
  return <FormattedDisplay type="currency" value={value} className={className} />
}

export function FormattedPercentage({ value, decimals = 2, className }: { value: number; decimals?: number; className?: string }) {
  return <FormattedDisplay type="percentage" value={value} options={{ decimals }} className={className} />
}

export function FormattedNumber({ value, options, className }: { value: number; options?: any; className?: string }) {
  return <FormattedDisplay type="number" value={value} options={options} className={className} />
}

export function FormattedTime({ value, className }: { value: Date | string; className?: string }) {
  return <FormattedDisplay type="time" value={value} className={className} />
}

export function FormattedRelativeTime({ value, className }: { value: Date | string; className?: string }) {
  return <FormattedDisplay type="relative" value={value} className={className} />
}

export function FormattedDuration({ value, className }: { value: number; className?: string }) {
  return <FormattedDisplay type="duration" value={value} className={className} />
}

export function FormattedFileSize({ value, className }: { value: number; className?: string }) {
  return <FormattedDisplay type="filesize" value={value} className={className} />
}

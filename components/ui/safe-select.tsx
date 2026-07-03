"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

interface SafeSelectItemProps {
  value: string
  children: React.ReactNode
  disabled?: boolean
  className?: string
}

interface SafeSelectProps {
  value?: string
  onValueChange?: (value: string) => void
  defaultValue?: string
  children: React.ReactNode
  placeholder?: string
  disabled?: boolean
  className?: string
}

// Safe SelectItem that validates value is not empty string
export const SafeSelectItem = React.forwardRef<
  HTMLOptionElement,
  SafeSelectItemProps
>(({ value, children, disabled, className, ...props }, ref) => {
  // Validate that value is not empty string
  if (value === "") {
    console.error("SafeSelectItem: value prop cannot be an empty string. Use a meaningful value like 'none' or 'unassigned' instead.")
    return null
  }

  return (
    <option
      ref={ref}
      value={value}
      disabled={disabled}
      className={cn(className)}
      {...props}
    >
      {children}
    </option>
  )
})

SafeSelectItem.displayName = "SafeSelectItem"

// Safe Select wrapper that provides common patterns
export const SafeSelect = React.forwardRef<
  HTMLSelectElement,
  SafeSelectProps
>(({ value, onValueChange, defaultValue, children, placeholder, disabled, className, ...props }, ref) => {
  return (
    <select 
      ref={ref}
      value={value} 
      onChange={(e) => onValueChange?.(e.target.value)}
      defaultValue={defaultValue}
      disabled={disabled} 
      className={cn("flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50", className)}
      {...props}
    >
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {children}
    </select>
  )
})

SafeSelect.displayName = "SafeSelect"

// Common select patterns
export const SelectPatterns = {
  // For "All" or "None" options
  allNone: (allText: string = "All", noneText: string = "None") => [
    <SafeSelectItem key="all" value="all">{allText}</SafeSelectItem>,
    <SafeSelectItem key="none" value="none">{noneText}</SafeSelectItem>,
  ],
  
  // For unassigned options
  unassigned: (text: string = "Unassigned") => (
    <SafeSelectItem value="unassigned">{text}</SafeSelectItem>
  ),
  
  // For status options
  status: (statuses: Array<{ value: string; label: string }>) => [
    <SafeSelectItem key="all" value="all">All Statuses</SafeSelectItem>,
    ...statuses.map(status => (
      <SafeSelectItem key={status.value} value={status.value}>
        {status.label}
      </SafeSelectItem>
    )),
  ],
  
  // For priority options
  priority: (priorities: Array<{ value: string; label: string }>) => [
    <SafeSelectItem key="all" value="all">All Priorities</SafeSelectItem>,
    ...priorities.map(priority => (
      <SafeSelectItem key={priority.value} value={priority.value}>
        {priority.label}
      </SafeSelectItem>
    )),
  ],
}

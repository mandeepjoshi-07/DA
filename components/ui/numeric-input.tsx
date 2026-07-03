"use client"

import React, { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface NumericInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: number
  onChange: (value: number) => void
  allowEmpty?: boolean
  min?: number
  max?: number
  step?: number
  precision?: number
}

export function NumericInput({
  value,
  onChange,
  allowEmpty = true,
  min = 0,
  max,
  step = 1,
  precision = 0,
  className,
  ...props
}: NumericInputProps) {
  const [displayValue, setDisplayValue] = useState<string>(value.toString())
  const [isFocused, setIsFocused] = useState(false)

  // Update display value when prop value changes (but not when focused)
  useEffect(() => {
    if (!isFocused) {
      setDisplayValue(value.toString())
    }
  }, [value, isFocused])

  const formatValue = (val: number): string => {
    if (precision > 0) {
      return val.toFixed(precision)
    }
    return val.toString()
  }

  const parseValue = (str: string): number | null => {
    if (str === '' && allowEmpty) {
      return null
    }
    
    const parsed = parseFloat(str)
    if (isNaN(parsed)) {
      return null
    }
    
    return parsed
  }

  const validateAndSetValue = (newValue: number | null) => {
    if (newValue === null) {
      if (allowEmpty) {
        onChange(0) // Set to 0 for empty values
        return
      } else {
        onChange(min)
        return
      }
    }

    // Apply min/max constraints
    let constrainedValue = newValue
    if (min !== undefined && constrainedValue < min) {
      constrainedValue = min
    }
    if (max !== undefined && constrainedValue > max) {
      constrainedValue = max
    }

    // Apply precision
    if (precision > 0) {
      constrainedValue = parseFloat(constrainedValue.toFixed(precision))
    }

    onChange(constrainedValue)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    setDisplayValue(inputValue)

    // Allow empty string while typing
    if (inputValue === '') {
      return
    }

    const parsedValue = parseValue(inputValue)
    if (parsedValue !== null) {
      validateAndSetValue(parsedValue)
    }
  }

  const handleBlur = () => {
    setIsFocused(false)
    const parsedValue = parseValue(displayValue)
    validateAndSetValue(parsedValue)
    setDisplayValue(formatValue(value))
  }

  const handleFocus = () => {
    setIsFocused(true)
    // Select all text when focused for easy replacement
    setTimeout(() => {
      if (document.activeElement === document.querySelector(`#${props.id}`)) {
        (document.activeElement as HTMLInputElement)?.select()
      }
    }, 0)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Allow: backspace, delete, tab, escape, enter, home, end, left, right, up, down
    if ([8, 9, 27, 13, 35, 36, 37, 38, 39, 40, 46].includes(e.keyCode)) {
      return
    }
    
    // Allow: Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+Z
    if ((e.ctrlKey || e.metaKey) && [65, 67, 86, 88, 90].includes(e.keyCode)) {
      return
    }
    
    // Allow: minus sign for negative numbers (if min allows it)
    if (e.key === '-' && min < 0) {
      return
    }
    
    // Allow: decimal point for precision > 0
    if (e.key === '.' && precision > 0) {
      return
    }
    
    // Allow: numbers
    if (e.key >= '0' && e.key <= '9') {
      return
    }
    
    // Block everything else
    e.preventDefault()
  }

  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      className={cn(className)}
    />
  )
}

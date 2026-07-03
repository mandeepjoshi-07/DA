import { useState, useCallback } from "react"
import { z } from "zod"

interface ValidationError {
  field: string
  message: string
}

interface UseFormValidationReturn<T> {
  errors: ValidationError[]
  validate: (data: T, schema: z.ZodSchema<T>) => boolean
  clearErrors: () => void
  setFieldError: (field: string, message: string) => void
  hasError: (field: string) => boolean
  getFieldError: (field: string) => string | undefined
}

export function useFormValidation<T>(): UseFormValidationReturn<T> {
  const [errors, setErrors] = useState<ValidationError[]>([])

  const validate = useCallback((data: T, schema: z.ZodSchema<T>): boolean => {
    try {
      schema.parse(data)
      setErrors([])
      return true
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationErrors: ValidationError[] = error.errors.map((err) => ({
          field: err.path.join("."),
          message: err.message,
        }))
        setErrors(validationErrors)
      }
      return false
    }
  }, [])

  const clearErrors = useCallback(() => {
    setErrors([])
  }, [])

  const setFieldError = useCallback((field: string, message: string) => {
    setErrors((prev) => {
      const filtered = prev.filter((err) => err.field !== field)
      return [...filtered, { field, message }]
    })
  }, [])

  const hasError = useCallback((field: string): boolean => {
    return errors.some((err) => err.field === field)
  }, [errors])

  const getFieldError = useCallback((field: string): string | undefined => {
    const error = errors.find((err) => err.field === field)
    return error?.message
  }, [errors])

  return {
    errors,
    validate,
    clearErrors,
    setFieldError,
    hasError,
    getFieldError,
  }
}

// Utility function to format card number with spaces
export const formatCardNumber = (value: string): string => {
  const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "")
  const matches = v.match(/\d{4,16}/g)
  const match = (matches && matches[0]) || ""
  const parts = []
  
  for (let i = 0, len = match.length; i < len; i += 4) {
    parts.push(match.substring(i, i + 4))
  }
  
  if (parts.length) {
    return parts.join(" ")
  } else {
    return v
  }
}

// Utility function to format expiry date
export const formatExpiryDate = (value: string): string => {
  const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "")
  
  if (v.length >= 2) {
    return v.substring(0, 2) + "/" + v.substring(2, 4)
  }
  
  return v
}

// Utility function to validate card number
export const validateCardNumber = (value: string): boolean => {
  const cleanValue = value.replace(/\s+/g, "")
  return /^\d{16}$/.test(cleanValue)
}

// Utility function to validate expiry date
export const validateExpiryDate = (value: string): boolean => {
  const [month, year] = value.split("/")
  if (!month || !year) return false
  
  const monthNum = parseInt(month, 10)
  const yearNum = parseInt(year, 10)
  
  if (monthNum < 1 || monthNum > 12) return false
  
  const currentYear = new Date().getFullYear() % 100
  const currentMonth = new Date().getMonth() + 1
  
  if (yearNum < currentYear) return false
  if (yearNum === currentYear && monthNum < currentMonth) return false
  
  return true
}

// Utility function to validate CVV
export const validateCVV = (value: string): boolean => {
  return /^\d{3,4}$/.test(value)
}

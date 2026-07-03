"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  showPasswordToggle?: boolean
  showValidation?: boolean
  value?: string
  onValueChange?: (value: string) => void
}

const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, showPasswordToggle = true, showValidation = false, value, onValueChange, onChange, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false)
    const [validation, setValidation] = React.useState({
      length: false,
      uppercase: false,
      lowercase: false,
      number: false,
      special: false,
    })

    const validatePassword = React.useCallback((password: string) => {
      setValidation({
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[^A-Za-z0-9]/.test(password),
      })
    }, [])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value
      if (onValueChange) {
        onValueChange(newValue)
      }
      if (onChange) {
        onChange(e)
      }
      if (showValidation) {
        validatePassword(newValue)
      }
    }

    const isPasswordValid = React.useMemo(() => {
      return Object.values(validation).every(Boolean)
    }, [validation])

    return (
      <div className="space-y-2">
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            className={cn("pr-10", className)}
            ref={ref}
            value={value}
            onChange={handleChange}
            {...props}
          />
          {showPasswordToggle && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
              onClick={() => setShowPassword(!showPassword)}
              disabled={props.disabled}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span className="sr-only">
                {showPassword ? "Hide password" : "Show password"}
              </span>
            </Button>
          )}
        </div>
        
        {showValidation && value && (
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <div className={cn("h-1.5 w-1.5 rounded-full", validation.length ? "bg-green-500" : "bg-gray-300")} />
              <span className={cn(validation.length ? "text-green-600" : "text-gray-500")}>
                At least 8 characters
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className={cn("h-1.5 w-1.5 rounded-full", validation.uppercase ? "bg-green-500" : "bg-gray-300")} />
              <span className={cn(validation.uppercase ? "text-green-600" : "text-gray-500")}>
                One uppercase letter
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className={cn("h-1.5 w-1.5 rounded-full", validation.lowercase ? "bg-green-500" : "bg-gray-300")} />
              <span className={cn(validation.lowercase ? "text-green-600" : "text-gray-500")}>
                One lowercase letter
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className={cn("h-1.5 w-1.5 rounded-full", validation.number ? "bg-green-500" : "bg-gray-300")} />
              <span className={cn(validation.number ? "text-green-600" : "text-gray-500")}>
                One number
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className={cn("h-1.5 w-1.5 rounded-full", validation.special ? "bg-green-500" : "bg-gray-300")} />
              <span className={cn(validation.special ? "text-green-600" : "text-gray-500")}>
                One special character
              </span>
            </div>
          </div>
        )}
      </div>
    )
  }
)

PasswordInput.displayName = "PasswordInput"

export { PasswordInput }

'use client'

//-----------------country wise phone input with validation------------------
import React, { useState, useEffect } from 'react'
import { ChevronsUpDown, Check } from 'lucide-react'
import { validatePhoneNumber, countryList, CountryData, detectCountryFromPhone } from '@/lib/utils/phone-validation'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'

interface PhoneInputProps {
  label?: string
  value: string
  onChange: (value: string) => void
  onCountryChange?: (country: CountryData | null) => void
  error?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  showFlags?: boolean
  autoDetectCountry?: boolean
  showSuccessMessage?: boolean
  defaultCountry?: CountryData | null // null means no default country selected
}

export default function PhoneInput({
  label = 'Phone Number',
  value,
  onChange,
  onCountryChange,
  error,
  placeholder = 'Enter phone number',
  required = false,
  disabled = false,
  className = '',
  showFlags = true,
  autoDetectCountry = true,
  showSuccessMessage = false,
  defaultCountry = undefined // undefined means use default (India), null means no default
}: PhoneInputProps) {
  const [country, setCountry] = useState<CountryData | null>(() => {
    // If defaultCountry is explicitly null, don't set a default
    if (defaultCountry === null) {
      // But if autoDetectCountry is enabled and value exists, try to detect
      if (autoDetectCountry && value && value.startsWith('+')) {
        const detected = detectCountryFromPhone(value)
        return detected || null
      }
      return null
    }
    // If defaultCountry is provided, use it
    if (defaultCountry) {
      return defaultCountry
    }
    // Try to detect country from initial value if provided (when autoDetectCountry is enabled or value exists)
    if (value && value.startsWith('+')) {
      const detected = detectCountryFromPhone(value)
      // If autoDetectCountry is enabled, return detected or null (don't default to India)
      if (autoDetectCountry) {
        return detected || null
      }
      // Otherwise, default to India if detection fails
      return detected || countryList[0]
    }
    // If no value and no explicit defaultCountry, return null (no default)
    return null
  })
  const [countryOpen, setCountryOpen] = useState(false)
  const [internalError, setInternalError] = useState('')
  const [isValidating, setIsValidating] = useState(false)
  const [displayValue, setDisplayValue] = useState('')

  // Apply defaultCountry when it becomes available (e.g. after auth loads)
  useEffect(() => {
    if (defaultCountry && !country && (!value || value.trim() === '')) {
      setCountry(defaultCountry)
      onChange(defaultCountry.dial)
    }
  }, [defaultCountry])

  // Auto-detect country from phone number when value changes
  useEffect(() => {
    if (autoDetectCountry && value && value.trim() !== '') {
      if (value.startsWith('+')) {
        // First try using libphonenumber-js for accurate detection
        let detectedCountry = detectCountryFromPhone(value)

        // If libphonenumber-js fails, fallback to manual matching
        // Sort country codes by length (longest first) to match longer codes first
        // This ensures +1 doesn't match before +1234
        if (!detectedCountry) {
          const sortedCountries = [...countryList].sort((a, b) => b.dial.length - a.dial.length)
          detectedCountry = sortedCountries.find(c => value.startsWith(c.dial))
        }

        // Only update if we found a country and it's different from current
        if (detectedCountry && (!country || detectedCountry.code !== country.code)) {
          setCountry(detectedCountry)
          onCountryChange?.(detectedCountry)
          // Clear the "Please select a country" error if country was detected
          if (internalError === 'Please select a country code') {
            setInternalError('')
          }
        }
      }
    }
  }, [value, autoDetectCountry, country, onCountryChange])

  // Update display value when value or country changes
  useEffect(() => {
    if (value && value.startsWith('+')) {
      // Find the country code and remove it for display
      const countryCode = countryList.find(c => value.startsWith(c.dial))
      if (countryCode) {
        setDisplayValue(value.substring(countryCode.dial.length))
      } else {
        setDisplayValue(value.replace(/^\+\d+/, ''))
      }
    } else {
      setDisplayValue(value)
    }
  }, [value, country])

  // Validate country selection when required
  useEffect(() => {
    // Don't show error if autoDetectCountry is enabled and value starts with + (might be detecting)
    if (autoDetectCountry && value && value.startsWith('+')) {
      // Give auto-detection a chance to work, don't show error immediately
      return
    }
    
    // Only show error if required, no country selected, and user has entered something
    // Don't show error on initial load if value is empty
    if (required && !country && value.trim() !== '' && !value.startsWith('+')) {
      setInternalError('Please select a country code')
    } else if (required && !country && value.trim() === '') {
      // Don't show error if field is empty and required - let the form validation handle it
      setInternalError('')
    } else if (country) {
      // Clear error if country is selected
      if (internalError === 'Please select a country code') {
        setInternalError('')
      }
    }
  }, [required, country, value, autoDetectCountry, internalError])

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip all characters except digits, spaces, parentheses, hyphens and plus
    const rawValue = e.target.value
    const newValue = rawValue.replace(/[^\d\s()+-]/g, "")

    // Update display value immediately
    setDisplayValue(newValue)

    // If no country is selected, don't add country code
    if (!country) {
      // Pass the raw value to parent so it can detect missing country code (lack of +)
      onChange(newValue)
      if (newValue.trim() === '') {
        setInternalError('')
      } else if (required && !newValue.startsWith('+')) {
        setInternalError('Please select a country code')
      }
      return
    }

    // If the phone number already starts with +, use it as is
    // Otherwise, prepend the country dial code
    const fullPhoneNumber = newValue.startsWith('+') ? newValue : `${country.dial}${newValue}`

    // Always call onChange to trigger React Hook Form validation
    onChange(fullPhoneNumber)

    if (newValue.trim() === '') {
      setInternalError('')
      return
    }

    // Debounce validation
    setIsValidating(true)
    setTimeout(() => {
      const isValid = validatePhoneNumber(fullPhoneNumber, country.code)
      setInternalError(isValid ? '' : `Invalid ${country.name} phone number`)
      setIsValidating(false)
    }, 300)
  }

  const handleCountrySelect = (selectedValue: string) => {
    setCountryOpen(false)
    if (selectedValue === '') {
      // User selected "Select Country" option
      setCountry(null)
      onCountryChange?.(null)
      // Clear the phone number or keep just the number part
      if (value && value.startsWith('+')) {
        // Remove country code from value
        const phoneWithoutCountry = value.replace(/^\+\d+/, '')
        onChange(phoneWithoutCountry)
      }
      if (required) {
        setInternalError('Please select a country code')
      } else {
        setInternalError('')
      }
      return
    }

    const selectedCountry = countryList.find(c => c.code === selectedValue)
    if (selectedCountry) {
      setCountry(selectedCountry)
      onCountryChange?.(selectedCountry)
      // Clear error when country is selected, unless it's a required field and only dial code is present
      if (internalError === 'Please select a country code') {
        setInternalError('')
      }
      
      // Update the phone number with new country code
      if (value.trim() !== '' && value !== selectedCountry.dial) {
        // Extract the phone number without country code
        let phoneWithoutCountry = value
        if (value.startsWith('+')) {
          // Find current country code and remove it
          const currentCountry = countryList.find(c => value.startsWith(c.dial))
          if (currentCountry) {
            phoneWithoutCountry = value.substring(currentCountry.dial.length)
          } else {
            phoneWithoutCountry = value.replace(/^\+\d+/, '')
          }
        }
        const newFullPhoneNumber = `${selectedCountry.dial}${phoneWithoutCountry}`
        onChange(newFullPhoneNumber)

        // Re-validate phone number with new country
        const isValid = validatePhoneNumber(newFullPhoneNumber, selectedCountry.code)
        setInternalError(isValid ? '' : `Invalid ${selectedCountry.name} phone number`)
      } else {
        // If no phone number yet, just set the country code
        onChange(selectedCountry.dial)
        // If required and only dial code is present, it's effectively empty
        if (required) {
          setInternalError('Phone number is required')
        } else {
          setInternalError('')
        }
      }
    }
  }

  const displayError = error || internalError

  return (
    <div className={`w-full ${className}`}>
      <label className="block text-sm font-medium text-foreground mb-2">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>

      <div className="flex space-x-2">
        {/* Country Selection Dropdown */}
        <Popover open={countryOpen} onOpenChange={disabled ? undefined : setCountryOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              className={`h-10 flex items-center gap-1.5 border rounded-md px-2.5 text-sm bg-background text-foreground flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-ring transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 border-input`}
            >
              {country ? (
                <>
                  <span className="text-base leading-none">{country.flag}</span>
                  <span className="font-medium text-xs text-muted-foreground">{country.dial}</span>
                </>
              ) : (
                <span className="text-muted-foreground text-xs">+??</span>
              )}
              <ChevronsUpDown className="h-3 w-3 text-muted-foreground shrink-0" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0 bg-card border-border" align="start">
            <Command>
              <CommandInput placeholder="Search country..." className="h-9" />
              <CommandList>
                <CommandEmpty>No country found.</CommandEmpty>
                <CommandGroup>
                  {countryList.map((countryItem) => (
                    <CommandItem
                      key={countryItem.code}
                      value={`${countryItem.name} ${countryItem.dial}`}
                      onSelect={() => handleCountrySelect(countryItem.code)}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <span className="text-base">{countryItem.flag}</span>
                      <span className="flex-1 text-sm">{countryItem.name}</span>
                      <span className="text-xs text-muted-foreground font-medium">{countryItem.dial}</span>
                      {country?.code === countryItem.code && (
                        <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {/* Phone Number Input */}
        <div className="flex-1 relative">
          <input
            type="tel"
            value={displayValue}
            onChange={handlePhoneChange}
            disabled={disabled}
            placeholder={placeholder}
            className={`h-10 w-full border border-input rounded-md px-3 text-sm bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 ${disabled ? 'bg-muted cursor-not-allowed' : ''}`}
          />

          {/* Validation indicator */}
          {isValidating && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {displayError && (
        <p className="text-red-600 text-sm mt-1 flex items-center">
          {displayError}
        </p>
      )}

      {/* Success indicator */}
      {/* {showSuccessMessage && value && !displayError && !isValidating && country && (
        <p className="text-green-600 text-sm mt-1 flex items-center">
          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          Valid {country.name} phone number ({value})
        </p>
      )} */}
    </div>
  )
}

'use client'

import { FormHTMLAttributes, forwardRef } from 'react'
import { useGA4 } from '@/hooks/use-ga4'

interface TrackedFormProps extends FormHTMLAttributes<HTMLFormElement> {
  formName: string
  trackingLocation?: string
  onSuccess?: () => void
  onError?: (error: Error) => void
}

export const TrackedForm = forwardRef<HTMLFormElement, TrackedFormProps>(
  ({ 
    formName, 
    trackingLocation,
    onSubmit,
    onSuccess,
    onError,
    children,
    ...props 
  }, ref) => {
    const { trackForm, trackError } = useGA4()

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      
      try {
        // Call original onSubmit handler
        if (onSubmit) {
          await onSubmit(e)
        }
        
        // Track successful form submission
        trackForm(formName, true)
        
        // Call success callback
        if (onSuccess) {
          onSuccess()
        }
      } catch (error) {
        // Track form error
        trackForm(formName, false)
        trackError(
          error instanceof Error ? error.message : 'Form submission failed',
          trackingLocation || formName,
          false
        )
        
        // Call error callback
        if (onError) {
          onError(error instanceof Error ? error : new Error('Form submission failed'))
        }
      }
    }

    return (
      <form ref={ref} onSubmit={handleSubmit} {...props}>
        {children}
      </form>
    )
  }
)

TrackedForm.displayName = 'TrackedForm'

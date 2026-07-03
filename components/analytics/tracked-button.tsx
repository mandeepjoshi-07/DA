'use client'

import { Button, ButtonProps } from '@/components/ui/button'
import { useGA4 } from '@/hooks/use-ga4'
import { forwardRef } from 'react'

interface TrackedButtonProps extends ButtonProps {
  trackingName?: string
  trackingLocation?: string
  trackingCategory?: string
  trackingLabel?: string
  trackingValue?: number
  customParameters?: Record<string, any>
}

export const TrackedButton = forwardRef<HTMLButtonElement, TrackedButtonProps>(
  ({ 
    trackingName, 
    trackingLocation, 
    trackingCategory = 'engagement',
    trackingLabel,
    trackingValue,
    customParameters,
    onClick,
    children,
    ...props 
  }, ref) => {
    const { trackClick, trackEvent } = useGA4()

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      // Track button click
      if (trackingName) {
        trackClick(trackingName, trackingLocation)
      }

      // Track custom event if additional parameters are provided
      if (trackingCategory || trackingLabel || trackingValue !== undefined) {
        trackEvent({
          event_name: 'button_click',
          event_category: trackingCategory,
          event_label: trackingLabel || trackingName,
          value: trackingValue,
          custom_parameters: customParameters,
        })
      }

      // Call original onClick handler
      if (onClick) {
        onClick(e)
      }
    }

    return (
      <Button ref={ref} onClick={handleClick} {...props}>
        {children}
      </Button>
    )
  }
)

TrackedButton.displayName = 'TrackedButton'

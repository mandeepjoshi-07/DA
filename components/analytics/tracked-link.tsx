'use client'

import Link, { LinkProps } from 'next/link'
import { useGA4 } from '@/hooks/use-ga4'
import { forwardRef } from 'react'

interface TrackedLinkProps extends LinkProps {
  trackingName?: string
  trackingLocation?: string
  trackingCategory?: string
  trackingLabel?: string
  trackingValue?: number
  customParameters?: Record<string, any>
  children: React.ReactNode
}

export const TrackedLink = forwardRef<HTMLAnchorElement, TrackedLinkProps>(
  ({ 
    trackingName, 
    trackingLocation, 
    trackingCategory = 'navigation',
    trackingLabel,
    trackingValue,
    customParameters,
    onClick,
    children,
    ...props 
  }, ref) => {
    const { trackClick, trackEvent } = useGA4()

    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      // Track link click
      if (trackingName) {
        trackClick(trackingName, trackingLocation)
      }

      // Track custom event if additional parameters are provided
      if (trackingCategory || trackingLabel || trackingValue !== undefined) {
        trackEvent({
          event_name: 'link_click',
          event_category: trackingCategory,
          event_label: trackingLabel || trackingName,
          value: trackingValue,
          custom_parameters: {
            link_url: props.href,
            ...customParameters,
          },
        })
      }

      // Call original onClick handler
      if (onClick) {
        onClick(e)
      }
    }

    return (
      <Link ref={ref} onClick={handleClick} {...props}>
        {children}
      </Link>
    )
  }
)

TrackedLink.displayName = 'TrackedLink'

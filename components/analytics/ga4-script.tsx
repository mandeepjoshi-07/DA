'use client'

import Script from 'next/script'
import { GA4_MEASUREMENT_ID } from '@/lib/analytics'
import { useEffect, useState } from 'react'

interface GA4ScriptProps {
  measurementId?: string
}

export function GA4Script({ measurementId = GA4_MEASUREMENT_ID }: GA4ScriptProps) {
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  // Don't render on server side or if measurement ID is not available
  if (!isClient || !measurementId) {
    return null
  }

  return (
    <>
      {/* Google Analytics 4 Script */}
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
        id="ga4-script"
      />
      <Script
        id="ga4-config"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${measurementId}', {
              page_title: document.title,
              page_location: window.location.href,
              send_page_view: false
            });
          `,
        }}
      />
    </>
  )
}

"use client"

import { ShareButton } from "./share-button"

interface ShareSectionProps {
  url: string
  title: string
  description?: string
}

export function ShareSection({ url, title, description }: ShareSectionProps) {
  // Use current URL if available (client-side), otherwise use provided URL
  const shareUrl = typeof window !== 'undefined' ? window.location.href : url

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-600 mr-2">Share:</span>
      <ShareButton
        url={shareUrl}
        title={title}
        description={description}
      />
    </div>
  )
}


"use client"

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface ExcerptProps {
  text: string
  className?: string
  truncateChars?: number
}

export function Excerpt({ text, className, truncateChars = 220 }: ExcerptProps) {
  const [expanded, setExpanded] = useState(false)

  const shouldTruncate = text.length > truncateChars
  const visibleText = expanded || !shouldTruncate
    ? text
    : text.slice(0, truncateChars).trimEnd() + '…'

  return (
    <div className="space-y-2">
      <p className={cn(className)}>
        {visibleText}
      </p>
      {shouldTruncate && (
        <Button
          type="button"
          variant="link"
          className="px-0 h-auto text-blue-700 hover:text-blue-800 font-semibold mt-2"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  )
}



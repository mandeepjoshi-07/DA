"use client"

import React from "react"
import { HelpCircle } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { PAGE_INFO } from "@/lib/constants/page-info"

interface PageInfoTooltipProps {
  pageKey: string
  className?: string
}

export function PageInfoTooltip({ pageKey, className }: PageInfoTooltipProps) {
  const info = PAGE_INFO[pageKey]

  if (!info) return null

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <HelpCircle className={`h-5 w-5 text-muted-foreground cursor-help hover:text-primary transition-colors ${className}`} />
        </TooltipTrigger>
        <TooltipContent className="p-4 max-w-sm shadow-lg border-2" side="right" align="start">
          <div className="space-y-2">
            <p className="font-bold border-b pb-1 text-primary">{info.title}</p>
            <p className="text-sm font-medium">{info.description}</p>
            <ul className="text-xs list-disc pl-4 space-y-1 text-muted-foreground">
              {info.features.map((feature, index) => (
                <li key={index}>{feature}</li>
              ))}
            </ul>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

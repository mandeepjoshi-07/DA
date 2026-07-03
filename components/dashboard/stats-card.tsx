"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Info } from "lucide-react"
import { LucideIcon } from "lucide-react"
import { ReactNode } from "react"

interface StatsCardProps {
  title: string
  value: string | number
  description: string
  trend?: string
  icon?: LucideIcon
  customIcon?: ReactNode
  loading?: boolean
  className?: string
  onClick?: () => void
  subContent?: ReactNode
  tooltipContent?: ReactNode
  /** "default" = existing shadcn look. "hero" = dark glass card. "glass" = light glass card with a colored icon badge. */
  variant?: "default" | "hero" | "glass"
  /** Tailwind color name used for the icon badge + trend text on the "glass" variant, e.g. "amber", "emerald". */
  accentColor?: string
}

const ACCENT_CLASSES: Record<string, { badge: string; icon: string; trend: string }> = {
  amber: { badge: "bg-amber-500/15", icon: "text-amber-600", trend: "text-amber-600" },
  emerald: { badge: "bg-emerald-500/15", icon: "text-emerald-600", trend: "text-emerald-600" },
  blue: { badge: "bg-blue-500/15", icon: "text-blue-600", trend: "text-blue-600" },
  indigo: { badge: "bg-indigo-500/15", icon: "text-indigo-600", trend: "text-indigo-600" },
  slate: { badge: "bg-slate-500/15", icon: "text-slate-600", trend: "text-slate-500" },
}

export function StatsCard({
  title,
  value,
  description,
  trend,
  icon: Icon,
  customIcon,
  loading = false,
  className = "",
  onClick,
  subContent,
  tooltipContent,
  variant = "default",
  accentColor = "slate",
}: StatsCardProps) {
  if (loading) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-20 mb-2" />
          <Skeleton className="h-3 w-32 mb-1" />
          {trend && <Skeleton className="h-3 w-24" />}
        </CardContent>
      </Card>
    )
  }

  if (variant === "hero") {
    return (
      <div
        className={`bg-slate-900/75 backdrop-blur-xl border border-white/10 rounded-xl p-5 relative overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.25)] ${onClick ? "cursor-pointer" : ""} ${className}`}
        onClick={onClick}
      >
        {Icon && <Icon className="w-4 h-4 text-slate-500 absolute top-4 right-4" />}
        <div className="relative z-10">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2 truncate">{title}</div>
          <div className="text-[32px] font-bold text-white leading-none truncate">{value}</div>
          {trend && <div className="text-[11px] font-medium text-emerald-400 mt-2 truncate">{trend}</div>}
        </div>
      </div>
    )
  }

  if (variant === "glass") {
    const accent = ACCENT_CLASSES[accentColor] ?? ACCENT_CLASSES.slate
    return (
      <div
        className={`bg-white/55 backdrop-blur-xl border border-white/70 rounded-xl p-5 shadow-[0_8px_32px_rgba(31,41,55,0.08)] ${onClick ? "cursor-pointer hover:shadow-md transition-shadow" : ""} ${className}`}
        onClick={onClick}
      >
        <div className="flex items-center justify-between">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide truncate pr-2">{title}</div>
          {(customIcon || Icon) && (
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${accent.badge}`}>
              {customIcon ? customIcon : Icon && <Icon className={`w-3.5 h-3.5 ${accent.icon}`} />}
            </div>
          )}
        </div>
        <div className="text-[28px] font-bold text-slate-900 leading-none mt-2 truncate">{value}</div>
        {trend && <div className={`text-[11px] font-medium mt-2 truncate ${accent.trend}`}>{trend}</div>}
      </div>
    )
  }

  return (
    <Card
      className={`${className} ${onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''}`}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium truncate pr-2">{title}</CardTitle>
        <div className="flex items-center gap-1 flex-shrink-0">
          {customIcon ? customIcon : Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
          {tooltipContent && (
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-3.5 w-3.5 text-muted-foreground cursor-pointer hover:text-foreground transition-colors" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs p-3">
                  {tooltipContent}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-xl sm:text-2xl font-bold truncate">{value}</div>
        {/* <p className="text-xs text-muted-foreground truncate">{description}</p>
        {trend && (
          <p className="text-xs text-green-600 mt-1 truncate">{trend}</p>
        )} */}
        {subContent}
      </CardContent>
    </Card>
  )
}

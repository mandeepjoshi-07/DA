import { Button } from "@/components/ui/button"
import { RefreshCw, Settings, Bell } from "lucide-react"
import Link from "next/link"

interface DashboardHeaderProps {
  title?: string
  description?: string
  onRefresh?: () => void
  refreshing?: boolean
  showSettings?: boolean
  showNotifications?: boolean
  className?: string
  pageKey?: string
}

export function DashboardHeader({
  title = "Dashboard",
  description = "Welcome back! Here's what's happening with your HVAC projects.",
  onRefresh,
  refreshing = false,
  showSettings = true,
  showNotifications = true,
  className = "",
  pageKey
}: DashboardHeaderProps) {
  return (
    <div className={`flex items-center justify-between ${className}`}>
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-foreground">{title}</h1>
        </div>
        <p className="text-[13px] text-slate-500 dark:text-muted-foreground mt-1">{description}</p>
      </div>

      {/* <div className="flex items-center gap-2">
        {onRefresh && (
          <Button
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        )}
        
        {showNotifications && (
          <Link href="/notifications">
            <Button variant="outline" size="icon">
              <Bell className="h-4 w-4" />
            </Button>
          </Link>
        )}
        
        {showSettings && (
          <Link href="/settings">
            <Button variant="outline" size="icon">
              <Settings className="h-4 w-4" />
            </Button>
          </Link>
        )}
      </div> */}
    </div>
  )
}

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PackageOpen } from "lucide-react"
import { type LowStockItem } from "@/lib/services/dashboard.service"

interface LowStockAlertsProps {
  items: LowStockItem[]
  loading?: boolean
  onRefresh?: () => void
  refreshing?: boolean
  title?: string
  description?: string
  showViewAll?: boolean
  maxItems?: number
}

export function LowStockAlerts({ 
  items, 
  loading = false, 
  onRefresh, 
  refreshing = false,
  title = "Low Stock Alerts",
  description = "Items running low in inventory",
  showViewAll = true,
  maxItems = 10
}: LowStockAlertsProps) {
  const displayItems = items.slice(0, maxItems)

  if (loading) {
    return (
      <Card className="h-full flex flex-col border-slate-100 shadow-sm">
        <CardContent className="flex-1 overflow-hidden p-5">
          <div className="flex items-center gap-2 mb-1">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-6 w-32" />
          </div>
          <Skeleton className="h-4 w-48 mb-4" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-2 flex-shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const getStockDotColor = (current: number, minimum: number) => {
    const ratio = current / minimum
    if (ratio <= 0.3) return "bg-red-500"
    if (ratio <= 0.6) return "bg-amber-400"
    return "bg-slate-400"
  }

  const getStockTextColor = (current: number, minimum: number) => {
    const ratio = current / minimum
    if (ratio <= 0.3) return "text-red-600"
    if (ratio <= 0.6) return "text-amber-600"
    return "text-slate-500"
  }

  return (
    <Card className="h-full flex flex-col border-slate-100 shadow-sm">
      <CardContent className="flex-1 overflow-hidden p-5">
        <div className="text-[14px] font-bold text-slate-900 flex items-center gap-1.5">
          <PackageOpen className="w-3.5 h-3.5 text-amber-500" />
          <span>{title}</span>
        </div>
        <div className="text-[11px] text-slate-400 mb-4">{description}</div>

        {displayItems.length === 0 ? (
          <div className="text-center py-8 text-slate-400 h-full flex items-center justify-center">
            <div>
              <PackageOpen className="h-12 w-12 mx-auto mb-4 text-emerald-500" />
              <p>All inventory items are well stocked</p>
              <p className="text-sm">Great job managing your inventory!</p>
            </div>
          </div>
        ) : (
          <div className={`${displayItems.length > 4 ? 'overflow-y-auto max-h-96 pr-2' : ''}`}>
            {displayItems.map((item, index) => (
              <div
                key={item.id}
                className={`flex justify-between items-center py-3 ${index !== displayItems.length - 1 ? "border-b border-slate-100" : ""}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${getStockDotColor(item.current, item.minimum)}`}></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold text-slate-900 truncate">{item.name}</div>
                    <div className="text-[10.5px] text-slate-400 truncate mb-1">
                      {item.category}
                      {item.supplier && ` · Supplier: ${item.supplier}`}
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${getStockDotColor(item.current, item.minimum)}`}
                        style={{ width: `${Math.min((item.current / item.minimum) * 100, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
                <span className={`text-[13px] font-bold shrink-0 ${getStockTextColor(item.current, item.minimum)}`}>
                  {item.current}/{item.minimum}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

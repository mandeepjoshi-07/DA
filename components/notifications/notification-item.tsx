"use client"

import { useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { X, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Notification } from "@/types/notification"
import {
  classifyNotification,
  CATEGORY_META,
  CRITICALITY_META,
} from "@/lib/utils/notification-classify"

interface NotificationItemProps {
  notification: Notification
  onRead: (id: string) => void
  onDelete: (id: string) => void
  onClick: (notification: Notification) => void
}

export function NotificationItem({
  notification,
  onRead,
  onDelete,
  onClick,
}: NotificationItemProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  const { category, criticality } = classifyNotification(notification)
  const cat = CATEGORY_META[category]
  const crit = CRITICALITY_META[criticality]
  const CategoryIcon = cat.icon

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsDeleting(true)

    try {
      await onDelete(notification.id)
    } catch (error) {
      console.error("Error deleting notification:", error)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleClick = () => {
    if (!notification.isRead) {
      onRead(notification.id)
    }
    onClick(notification)
  }

  if (isDeleting) {
    return (
      <div className="p-3 opacity-50 animate-pulse">
        <div className="flex items-start gap-3">
          <div className="w-4 h-4 bg-gray-200 rounded" />
          <div className="flex-1">
            <div className="h-4 bg-gray-200 rounded mb-2" />
            <div className="h-3 bg-gray-200 rounded w-2/3" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        // Border stripe width emphasizes criticality — critical/high get a
        // thicker stripe so the eye lands there first.
        "p-3 hover:bg-muted/50 transition-colors group border-l-4",
        crit.borderClass,
        // Background tint reflects criticality for unread; read items are flat.
        !notification.isRead ? crit.rowBgClass : "bg-transparent",
        criticality === "critical" && "border-l-[6px]"
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "p-1.5 rounded-full flex-shrink-0 mt-0.5",
            !notification.isRead ? "bg-white dark:bg-gray-800 shadow-sm" : "bg-muted/50"
          )}
        >
          <CategoryIcon className={cn("h-3.5 w-3.5", cat.iconColorClass)} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p
              className={cn(
                "text-sm font-medium leading-tight",
                !notification.isRead ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {notification.title?.replace(/\bWorker\b/g, 'Associate')}
            </p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {!notification.isRead && (
                <div
                  className={cn(
                    "w-2 h-2 rounded-full",
                    criticality === "critical" && "bg-red-500 animate-pulse",
                    criticality === "high" && "bg-orange-500",
                    criticality === "medium" && "bg-blue-500",
                    criticality === "low" && "bg-emerald-500"
                  )}
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive transition-all"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Tags row — category + criticality, always visible so triage is fast. */}
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded",
                cat.badgeClass
              )}
            >
              <CategoryIcon className="h-3 w-3" />
              {cat.label}
            </span>
            <span
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded",
                crit.badgeClass
              )}
            >
              {crit.label}
            </span>
          </div>

          <p className="text-xs text-muted-foreground mb-2 leading-relaxed line-clamp-2">
            {notification.message}
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span className="truncate">
                {notification.createdAt
                  ? formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })
                  : "Unknown time"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

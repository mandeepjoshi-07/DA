"use client"

import { useState, useEffect, useRef } from "react"
import { Bell, Check, X, RefreshCw, MoreHorizontal, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { useRouter, usePathname } from "next/navigation"
import { NotificationItem } from "./notification-item"
import { Notification } from "@/types/notification"
import { useMediaQuery } from "@/hooks/use-mobile"
import api from "@/lib/axios"
import { toast } from "sonner"

interface NotificationDropdownProps {
  className?: string
}

export function NotificationDropdown({ className }: NotificationDropdownProps) {
  const router = useRouter()
  const pathname = usePathname()
  const isMobile = useMediaQuery("(max-width: 768px)")
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const prevUnreadCount = useRef<number | null>(null)

  // Detect if we're in super-admin context
  const isSuperAdmin = pathname?.startsWith("/super-admin")

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true)
      const response = await api.get("/api/notifications?limit=10")

      if (response.data.success) {
        setNotifications(response.data.data.notifications)
        setUnreadCount(response.data.data.unreadCount)
      } else {
        console.error("Failed to fetch notifications:", response.data.error)
        setNotifications([]) // Set empty array on error
        setUnreadCount(0) // Set to 0 on error
      }
    } catch (error) {
      console.error("Error fetching notifications:", error)
      setNotifications([]) // Set empty array on error
      setUnreadCount(0) // Set to 0 on error
    } finally {
      setLoading(false)
    }
  }

  // Fetch unread count only
  const fetchUnreadCount = async () => {
    try {
      const response = await api.get("/api/notifications/count")
      const data = response.data

      if (data.success) {
        const newCount = data.data.unreadCount
        // Show toast if new notifications arrived (not on first load)
        if (prevUnreadCount.current !== null && newCount > prevUnreadCount.current) {
          const diff = newCount - prevUnreadCount.current
          // Fetch latest notification to show in toast
          try {
            const notifRes = await api.get("/api/notifications?limit=1")
            if (notifRes.data.success && notifRes.data.data.notifications?.length) {
              const latest = notifRes.data.data.notifications[0]
              toast.info(latest.title, { description: latest.message, duration: 6000 })
            } else {
              toast.info(`${diff} new notification${diff > 1 ? 's' : ''}`, { duration: 4000 })
            }
          } catch {
            toast.info(`${diff} new notification${diff > 1 ? 's' : ''}`, { duration: 4000 })
          }
        }
        prevUnreadCount.current = newCount
        setUnreadCount(newCount)
      } else {
        setUnreadCount(0)
      }
    } catch (error) {
      setUnreadCount(0)
    }
  }

  // Mark notification as read
  const markAsRead = async (id: string) => {
    try {
      const response = await api.post(`/api/notifications/${id}/update`, {
        isRead: true
      })

      if (response.status === 200) {
        setNotifications(prev =>
          prev.map(notification =>
            notification.id === id ? { ...notification, isRead: true } : notification
          )
        )
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch (error) {
      console.error("Error marking notification as read:", error)
    }
  }

  // Mark all as read
  const markAllAsRead = async () => {
    try {
      const response = await api.post("/api/notifications/bulk-update?action=markAllRead")

      if (response.status === 200) {
        setNotifications(prev =>
          prev.map(notification => ({ ...notification, isRead: true }))
        )
        setUnreadCount(0)
      }
    } catch (error) {
      console.error("Error marking all notifications as read:", error)
    }
  }

  // Delete notification
  const deleteNotification = async (id: string) => {
    try {
      const response = await api.post(`/api/notifications/${id}/delete`)

      if (response.status === 200) {
        setNotifications(prev => prev.filter(notification => notification.id !== id))
        // Update unread count if the deleted notification was unread
        const deletedNotification = notifications.find(n => n.id === id)
        if (deletedNotification && !deletedNotification.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
      }
    } catch (error) {
      console.error("Error deleting notification:", error)
    }
  }

  // Handle notification click
  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id)
    }
    
    if (notification.actionUrl) {
      router.push(notification.actionUrl)
      setIsOpen(false)
    }
  }

  // Close the panel on every navigation so the overlay never persists across pages
  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  // Fetch notifications when dropdown opens
  useEffect(() => {
    if (isOpen) {
      fetchNotifications()
    }
  }, [isOpen])

  // Poll for unread count updates
  useEffect(() => {
    fetchUnreadCount()
    
    const interval = setInterval(fetchUnreadCount, 10000) // Poll every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const trigger = (
  <Button 
  variant="ghost" 
  size="sm" 
  className={`relative group ${className}`}
>
  <Bell className="h-4 w-4" />

  {unreadCount > 0 && (
    <Badge 
      variant="destructive" 
      className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full text-xs flex items-center justify-center"
    >
      {unreadCount > 99 ? "99+" : unreadCount}
    </Badge>
  )}

  {/* Tooltip */}
  <span className="
    absolute top-full left-1/2 -translate-x-1/2 mt-2 
    opacity-0 group-hover:opacity-100 
    bg-gray-800 text-white text-xs px-2 py-1 rounded shadow 
    transition-all pointer-events-none
  ">
    Notifications
  </span>
</Button>

  )

  const content = (
    <>
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-base">Notifications</h3>
          {unreadCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {unreadCount} unread
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchNotifications}
          disabled={loading}
          className="h-8 w-8 p-0"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>
      
      <ScrollArea className={`${isMobile ? "h-[60vh]" : "h-64 max-h-[60vh]"}`}>
        {loading ? (
          <div className="p-3 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            <Bell className="h-16 w-16 mx-auto mb-4 opacity-30" />
            <p className="font-medium mb-2">No notifications</p>
            <p className="text-xs">You're all caught up!</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onRead={markAsRead}
                onDelete={deleteNotification}
                onClick={handleNotificationClick}
              />
            ))}
          </div>
        )}
      </ScrollArea>
      
      <div className="p-3 border-t flex items-center justify-between gap-2">
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={markAllAsRead}
            className="text-xs h-8 px-3"
          >
            <Check className="h-3 w-3 mr-1" />
            Mark all read
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            // Route to appropriate notifications page based on context
            const notificationsPath = isSuperAdmin ? "/super-admin/notifications" : "/notifications"
            router.push(notificationsPath)
            setIsOpen(false)
          }}
          className="text-xs ml-auto h-8 px-3"
        >
          <Eye className="h-3 w-3 mr-1" />
          View all
        </Button>
      </div>
    </>
  )

  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          {trigger}
        </SheetTrigger>
        <SheetContent side="right" className="w-full sm:max-w-md p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Notifications</SheetTitle>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0">
        {content}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

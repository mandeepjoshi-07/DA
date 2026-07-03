"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { PageInfoTooltip } from "@/components/page-info-tooltip"

import { Skeleton } from "@/components/ui/skeleton"
import { Bell, Search, Filter, Check, RefreshCw, AlertOctagon, AlertTriangle, Info, CheckCircle2 } from "lucide-react"
import { NotificationItem } from "@/components/notifications/notification-item"
import { Notification } from "@/types/notification"
import api from "@/lib/axios"
import {
  classifyNotification,
  CATEGORY_META,
  CRITICALITY_META,
  CRITICALITY_ORDER,
  type Category,
  type Criticality,
} from "@/lib/utils/notification-classify"

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [filteredNotifications, setFilteredNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [categoryFilter, setCategoryFilter] = useState<"all" | Category>("all")
  const [criticalityFilter, setCriticalityFilter] = useState<"all" | Criticality>("all")

  // Fetch notifications
  const fetchNotifications = async (page = 1, search = "", type = "all", status = "all") => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      })

      if (search) params.append("search", search)
      if (type !== "all") params.append("type", type)
      if (status === "unread") params.append("unreadOnly", "true")

      const response = await api.get(`/api/notifications?${params}`)
      const data = response.data

      if (data.success) {
        setNotifications(data.data.notifications)
        setFilteredNotifications(data.data.notifications)
        setUnreadCount(data.data.unreadCount)
        setCurrentPage(data.data.pagination.page)
        setTotalPages(data.data.pagination.totalPages)
      }
    } catch (error) {
      console.error("Error fetching notifications:", error)
    } finally {
      setLoading(false)
    }
  }

  // Pre-classify each notification once so the list and stats agree.
  const classified = useMemo(
    () =>
      notifications.map((n) => ({
        notification: n,
        ...classifyNotification(n),
      })),
    [notifications]
  )

  // Filter notifications locally — search + category + criticality.
  const filterNotifications = () => {
    let filtered = classified

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        ({ notification }) =>
          notification.title.toLowerCase().includes(q) ||
          notification.message.toLowerCase().includes(q)
      )
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((c) => c.category === categoryFilter)
    }
    if (criticalityFilter !== "all") {
      filtered = filtered.filter((c) => c.criticality === criticalityFilter)
    }

    setFilteredNotifications(filtered.map((c) => c.notification))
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
        filterNotifications()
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
        filterNotifications()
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
        const deletedNotification = notifications.find(n => n.id === id)
        setNotifications(prev => prev.filter(notification => notification.id !== id))
        
        if (deletedNotification && !deletedNotification.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1))
        }
        
        filterNotifications()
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
      window.open(notification.actionUrl, "_blank")
    }
  }

  // Handle search
  const handleSearch = (query: string) => {
    setSearchQuery(query)
    setCurrentPage(1)
  }

  // Handle filter change
  const handleFilterChange = (type: string, status: string) => {
    setTypeFilter(type)
    setStatusFilter(status)
    setCurrentPage(1)
    fetchNotifications(1, searchQuery, type, status)
  }

  // Load more notifications
  const loadMore = () => {
    if (currentPage < totalPages) {
      fetchNotifications(currentPage + 1, searchQuery, typeFilter, statusFilter)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [])

  useEffect(() => {
    filterNotifications()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, notifications, categoryFilter, criticalityFilter])

  return (
    <div className="">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Notifications</h1>
            <PageInfoTooltip pageKey="notifications" />
          </div>
          <p className="text-muted-foreground text-sm sm:text-base">
            Stay updated with your HVAC projects and system alerts
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unreadCount > 0 && (
            <Badge variant="destructive" className="whitespace-nowrap">
              {unreadCount} unread
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchNotifications(1, searchQuery, typeFilter, statusFilter)}
            disabled={loading}
            className="flex-shrink-0"
          >
            <RefreshCw className={`h-4 w-4 sm:mr-2 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          {unreadCount > 0 && (
            <Button size="sm" onClick={markAllAsRead} className="flex-shrink-0">
              <Check className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Mark All Read</span>
            </Button>
          )}
        </div>
      </div>

      {/* Criticality stats — clickable to filter */}
      {!loading && notifications.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {CRITICALITY_ORDER.map((level) => {
            const meta = CRITICALITY_META[level]
            const count = classified.filter((c) => c.criticality === level).length
            const isActive = criticalityFilter === level
            const Icon =
              level === "critical"
                ? AlertOctagon
                : level === "high"
                  ? AlertTriangle
                  : level === "medium"
                    ? Info
                    : CheckCircle2
            return (
              <Card
                key={level}
                role="button"
                onClick={() => setCriticalityFilter(isActive ? "all" : level)}
                className={`cursor-pointer transition-shadow hover:shadow ${isActive ? "ring-2 ring-primary" : ""}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${meta.statIconBg}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold leading-none">{count}</p>
                      <p className="text-xs text-muted-foreground mt-1">{meta.label}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Category breakdown — quick chips, click to filter */}
      {!loading && notifications.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition ${
              categoryFilter === "all"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-white hover:bg-muted border-gray-200"
            }`}
          >
            <Bell className="h-3 w-3" />
            All ({notifications.length})
          </button>
          {(Object.keys(CATEGORY_META) as Category[]).map((catKey) => {
            const meta = CATEGORY_META[catKey]
            const count = classified.filter((c) => c.category === catKey).length
            if (count === 0) return null
            const Icon = meta.icon
            const isActive = categoryFilter === catKey
            return (
              <button
                key={catKey}
                type="button"
                onClick={() => setCategoryFilter(isActive ? "all" : catKey)}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition ${
                  isActive ? `${meta.badgeClass} ring-2 ring-offset-1 ring-current` : `${meta.badgeClass}`
                }`}
              >
                <Icon className="h-3 w-3" />
                {meta.label} ({count})
              </button>
            )
          })}
        </div>
      )}

      <Card className="mb-6">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select 
              value={typeFilter} 
              onChange={(e) => handleFilterChange(e.target.value, statusFilter)}
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="all">All Types</option>
              <option value="info">Info</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
            </select>
            <select 
              value={statusFilter} 
              onChange={(e) => handleFilterChange(typeFilter, e.target.value)}
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="all">All Notifications</option>
              <option value="unread">Unread Only</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading && notifications.length === 0 ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="p-4 space-y-3 border-b last:border-b-0">
                  <div className="flex items-start gap-3">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                      <div className="flex justify-between">
                        <Skeleton className="h-3 w-1/4" />
                        <Skeleton className="h-5 w-16" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-8 sm:p-12 text-center text-muted-foreground">
              <Bell className="h-16 w-16 sm:h-20 sm:w-20 mx-auto mb-4 opacity-30" />
              <h3 className="text-lg sm:text-xl font-medium mb-2">No notifications found</h3>
              <p className="text-sm sm:text-base max-w-md mx-auto">
                {searchQuery || typeFilter !== "all" || statusFilter !== "all"
                  ? "Try adjusting your filters or search query to find what you're looking for."
                  : "You're all caught up! No notifications to display at this time."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredNotifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onRead={markAsRead}
                  onDelete={deleteNotification}
                  onClick={handleNotificationClick}
                />
              ))}
              
              {currentPage < totalPages && (
                <div className="p-4">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={loadMore}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Loading more...
                      </>
                    ) : (
                      <>
                        Load More ({totalPages - currentPage} page{totalPages - currentPage !== 1 ? 's' : ''} remaining)
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {filteredNotifications.length > 0 && (
        <div className="mt-6 text-center text-xs sm:text-sm text-muted-foreground">
          <p>Showing {filteredNotifications.length} of {notifications.length} notifications</p>
          {currentPage < totalPages && (
            <p className="mt-1">Click 'Load More' to see additional notifications</p>
          )}
        </div>
      )}
    </div>
  )
}
"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Activity,
  Clock,
  User,
  MapPin,
  RefreshCw,
  AlertCircle,
  Loader2,
  Calendar,
  Filter,
  Download,
  CheckCircle,
  XCircle,
  ArrowRight,
  LogIn,
  LogOut
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/axios'
import type { ActivityLog } from '@/hooks/use-worker-tracking'
import { useFormatting } from "@/lib/hooks/use-formatting"
import { formatStatusText } from '@/lib/utils'

interface WorkerActivityLogsProps {
  projectId?: string
  workerId?: string
  dateFrom?: string
  dateTo?: string
  className?: string
}

export function WorkerActivityLogs({
  projectId,
  workerId,
  dateFrom,
  dateTo,
  className = ""
}: WorkerActivityLogsProps) {
  const { formatDateTime } = useFormatting()
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [activityFilter, setActivityFilter] = useState<'all' | 'check_in' | 'check_out' | 'task_update'>('all')
  const [sortBy, setSortBy] = useState<'timestamp' | 'worker'>('timestamp')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  // Fetch activity logs
  const fetchActivityLogs = async () => {
    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (projectId) params.append('projectId', projectId)
      if (workerId) params.append('workerId', workerId)
      if (dateFrom) params.append('from', dateFrom)
      if (dateTo) params.append('to', dateTo)

      const response = await api.get(`/api/dashboard/tracking/activity-logs?${params.toString()}`)

      if (response.data.success) {
        setActivityLogs(response.data.data || [])
      } else {
        throw new Error(response.data.error || 'Failed to fetch activity logs')
      }
    } catch (err: any) {
      console.error('Error fetching activity logs:', err)
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch activity logs'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  // Load logs when component mounts or dependencies change
  useEffect(() => {
    fetchActivityLogs()
  }, [projectId, workerId, dateFrom, dateTo])

  // Get activity icon
  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'worker_check_in':
      case 'worker_arrived':
        return <LogIn className="h-5 w-5 text-green-600 dark:text-green-400" />
      case 'worker_check_out':
      case 'worker_left':
        return <LogOut className="h-5 w-5 text-red-600 dark:text-red-400" />
      case 'task_status_update':
      case 'workflow_task_status_update':
      case 'task_updated':
        return <CheckCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />
      default:
        return <Activity className="h-5 w-5 text-gray-600 dark:text-muted-foreground" />
    }
  }

  // Get activity badge
  const getActivityBadge = (action: string) => {
    switch (action) {
      case 'worker_check_in':
      case 'worker_arrived':
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400">Check In</Badge>
      case 'worker_check_out':
      case 'worker_left':
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400">Check Out</Badge>
      case 'task_status_update':
      case 'workflow_task_status_update':
      case 'task_updated':
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400">Task Update</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">{action}</Badge>
    }
  }

  // Filter and sort logs
  const filteredAndSortedLogs = activityLogs
    .filter(log => {
      // Activity type filter
      let matchesActivityFilter = true
      if (activityFilter === 'all') {
        matchesActivityFilter = true
      } else if (activityFilter === 'check_in') {
        matchesActivityFilter = log.action.includes('check_in') || log.action.includes('arrived')
      } else if (activityFilter === 'check_out') {
        matchesActivityFilter = log.action.includes('check_out') || log.action.includes('left')
      } else if (activityFilter === 'task_update') {
        matchesActivityFilter = log.action.includes('task')
      }

      // Search term filter
      let matchesSearch = true
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase()
        matchesSearch = (
          log.userName.toLowerCase().includes(searchLower) ||
          log.projectName.toLowerCase().includes(searchLower) ||
          log.description.toLowerCase().includes(searchLower)

          // ||  log.action.toLowerCase().includes(searchLower)
        )
      }

      return matchesActivityFilter && matchesSearch
    })
    .sort((a, b) => {
      if (sortBy === 'timestamp') {
        const timeA = new Date(a.timestamp).getTime()
        const timeB = new Date(b.timestamp).getTime()
        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA
      } else {
        const nameA = a.userName.toLowerCase()
        const nameB = b.userName.toLowerCase()
        return sortOrder === 'asc'
          ? nameA.localeCompare(nameB)
          : nameB.localeCompare(nameA)
      }
    })

  const formatTimeAgo = (timestamp: string) => {
    const now = new Date()
    const logTime = new Date(timestamp)
    const diffMs = now.getTime() - logTime.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    const diffSeconds = Math.floor((diffMs % (1000 * 60)) / 1000)

    if (diffHours > 0) {
      return `${diffHours}h ${diffMinutes}m ago`
    } else if (diffMinutes > 0) {
      return `${diffMinutes}m ago`
    } else {
      return `${diffSeconds}s ago`
    }
  }

  const exportLogs = () => {
    const csvContent = [
      ['Timestamp', 'Associate Name', 'Associate Email', 'Action', 'Description', 'Project', 'Metadata'],
      ...filteredAndSortedLogs.map(log => [
        log.timestamp,
        log.userName,
        log.userEmail,
        log.action,
        log.description,
        log.projectName,
        JSON.stringify(log.metadata)
      ])
    ].map(row => row.join(',')).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `activity-logs-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  return (
    <Card className={`${className} shadow-lg border-0 bg-gradient-to-br from-white to-purple-50/30 dark:from-card dark:to-card`}>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 bg-purple-100 dark:bg-purple-500/20 rounded-lg">
                <Activity className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <span className="text-gray-900 dark:text-foreground">Associates Activity Logs</span>
                <div className="text-sm font-normal text-gray-600 dark:text-muted-foreground mt-1">
                  Check-in, check-out, and task update
                </div>
              </div>
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={fetchActivityLogs}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Refresh
            </Button>
            <Button
              className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={exportLogs}
              disabled={activityLogs.length === 0}
            >
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        {activityLogs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15 rounded-xl border border-purple-200 dark:border-purple-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-purple-500 rounded-full">
                  <Activity className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-purple-700 dark:text-purple-400 mb-1">{activityLogs.length}</div>
              <div className="text-sm font-medium text-purple-600 dark:text-purple-300">Total Activities</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-500/10 dark:to-green-500/15 rounded-xl border border-green-200 dark:border-green-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-green-500 rounded-full">
                  <LogIn className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-green-700 dark:text-green-400 mb-1">
                {activityLogs.filter(log => log.action.includes('check_in') || log.action.includes('arrived')).length}
              </div>
              <div className="text-sm font-medium text-green-600 dark:text-green-300">Check In</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-red-50 to-red-100 dark:from-red-500/10 dark:to-red-500/15 rounded-xl border border-red-200 dark:border-red-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-red-500 rounded-full">
                  <LogOut className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-red-700 dark:text-red-400 mb-1">
                {activityLogs.filter(log => log.action.includes('check_out') || log.action.includes('left')).length}
              </div>
              <div className="text-sm font-medium text-red-600 dark:text-red-300">Check Out</div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-500/10 dark:to-blue-500/15 rounded-xl border border-blue-200 dark:border-blue-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-blue-500 rounded-full">
                  <CheckCircle className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-blue-700 dark:text-blue-400 mb-1">
                {activityLogs.filter(log => log.action.includes('task')).length}
              </div>
              <div className="text-sm font-medium text-blue-600 dark:text-blue-300">Task Update</div>
            </div>
          </div>
        )}

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center gap-4 mb-6 p-4 bg-gradient-to-r from-gray-50 to-purple-50 dark:from-card dark:to-card rounded-xl border border-gray-200 dark:border-border">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500 dark:text-muted-foreground" />
            <Input
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="md:w-64"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-700 dark:text-muted-foreground">Filter by:</span>
            <Select value={activityFilter} onValueChange={(value) => setActivityFilter(value as 'all' | 'check_in' | 'check_out' | 'task_update')}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select activity type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Total Activities</SelectItem>
                <SelectItem value="check_in">Check In</SelectItem>
                <SelectItem value="check_out">Check Out</SelectItem>
                <SelectItem value="task_update">Task Update</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex  items-center gap-2">
            <span className="text-sm font-medium text-gray-700 dark:text-muted-foreground whitespace-nowrap">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'timestamp' | 'worker')}
              className="text-sm border border-gray-300 dark:border-border rounded-lg px-3 py-1.5 bg-white dark:bg-background dark:text-foreground focus:ring-2 focus:ring-purple-500 focus:border-purple-500 min-w-[100px] pr-8"
            >
              <option value="timestamp">Time</option>
              <option value="worker">Associate</option>
            </select>
            <Button
              className="h-9 w-9 p-0 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground flex items-center justify-center"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              title={sortOrder === 'asc' ? 'Sort ascending' : 'Sort descending'}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </Button>
          </div>
        </div>

        {/* Activity Logs Timeline */}
        <div className="space-y-4">
          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-purple-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-700 dark:text-foreground">Loading activity logs...</p>
            </div>
          ) : filteredAndSortedLogs.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-muted-foreground/40" />
              <p className="text-lg font-medium">No activity logs found</p>
              <p className="text-sm mb-4">Activity data will appear here when available</p>
            </div>
          ) : (
            filteredAndSortedLogs.map((log, index) => (
              <div
                key={log.id}
                className="p-4 bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start gap-4 flex-wrap">
                  <div className="mt-1">
                    {getActivityIcon(log.action)}
                  </div>
                  <div className="sm:flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-4 mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-gray-900 dark:text-foreground">{log.userName}</h4>
                          {getActivityBadge(log.action)}
                        </div>
                        <p className="text-sm text-gray-700 dark:text-muted-foreground">{formatStatusText(log.description?.replace(/\bWorker\b/g, 'Associate'))}</p>
                        <p className="text-xs text-gray-500 dark:text-muted-foreground/70 mt-1">{log.projectName}</p>
                      </div>
                      <div className="flex flex-wrap flex-col sm:items-end gap-1">
                        <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">
                          <Clock className="h-3 w-3 mr-1" />
                          {formatTimeAgo(log.timestamp)}
                        </Badge>
                        <span className="text-xs text-gray-500 dark:text-muted-foreground/70">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}


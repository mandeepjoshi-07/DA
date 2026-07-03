"use client"

import { useState, useEffect, useCallback } from "react"
import {
  CheckCircle,
  PlusCircle,
  UserCheck,
  RefreshCw,
  XCircle,
  Clock,
  CalendarCheck,
  AlertTriangle,
  Loader2,
  ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"

interface HistoryEntry {
  id: string
  event: string
  fromStatus: string | null
  toStatus: string | null
  performedByName: string | null
  metadata: Record<string, unknown> | null
  note: string | null
  createdAt: string
}

interface Props {
  maintenanceRecordId?: string
  machineContractId?: string
}

function eventIcon(event: string) {
  switch (event) {
    case "created":      return <PlusCircle  className="h-4 w-4 text-blue-500" />
    case "completed":    return <CheckCircle className="h-4 w-4 text-green-500" />
    case "cancelled":    return <XCircle     className="h-4 w-4 text-red-500" />
    case "assigned":     return <UserCheck   className="h-4 w-4 text-purple-500" />
    case "renewed":      return <RefreshCw   className="h-4 w-4 text-indigo-500" />
    case "expired":      return <AlertTriangle className="h-4 w-4 text-orange-500" />
    case "scheduled":    return <CalendarCheck className="h-4 w-4 text-blue-400" />
    case "status_changed": return <RefreshCw className="h-4 w-4 text-yellow-500" />
    default:             return <Clock       className="h-4 w-4 text-gray-400" />
  }
}

function eventLabel(entry: HistoryEntry): string {
  const meta = entry.metadata as any
  switch (entry.event) {
    case "created":
      return "Record created"
    case "completed":
      return "Marked as completed"
    case "cancelled":
      return "Cancelled"
    case "assigned":
      if (meta?.oldAssigneeId && meta?.newAssigneeId) return "Associate reassigned"
      if (meta?.newAssigneeId) return "Associate assigned"
      return "Assignment changed"
    case "renewed":
      return `Contract renewed${meta?.renewalNumber ? ` (Renewal #${meta.renewalNumber})` : ""}`
    case "expired":
      return "Marked as overdue"
    case "scheduled":
      return "Scheduled"
    case "status_changed":
      if (entry.fromStatus && entry.toStatus) {
        return `${formatStatus(entry.fromStatus)} → ${formatStatus(entry.toStatus)}`
      }
      return "Status changed"
    default:
      return entry.event.replace(/_/g, " ")
  }
}

function eventDetail(entry: HistoryEntry, formatDate: (date: any) => string): string | null {
  const meta = entry.metadata as any
  switch (entry.event) {
    case "assigned":
      if (meta?.newAssigneeName) return `Assigned to ${meta.newAssigneeName}`
      return null
    case "renewed":
      if (meta?.oldEndDate && meta?.newEndDate) {
        return `Extended to ${formatDate(meta.newEndDate)}  ·  ${meta.newVisitsPerYear} visits/year  ·  ${meta.newVisitsAdded} new visits added`
      }
      return null
    case "expired":
      if (meta?.daysOverdue) return `${meta.daysOverdue} day${meta.daysOverdue > 1 ? "s" : ""} overdue`
      return null
    default:
      return entry.note || null
  }
}

function formatStatus(s: string) {
  return s.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
}


export function MaintenanceHistoryTimeline({ maintenanceRecordId, machineContractId }: Props) {
  const { formatDate, formatDateTime } = usePreferences()
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)

  const apiUrl = maintenanceRecordId
    ? `/api/maintenance/${maintenanceRecordId}/history`
    : `/api/maintenance-flow/contracts/${machineContractId}/history`

  const fetchHistory = useCallback(async (cursor?: string) => {
    if (!maintenanceRecordId && !machineContractId) return
    cursor ? setLoadingMore(true) : setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "20" })
      if (cursor) params.set("cursor", cursor)
      const res = await api.get(`${apiUrl}?${params}`, { suppressErrorToast: true } as any)
      if (res.data.success) {
        setHistory(prev => cursor ? [...prev, ...res.data.history] : res.data.history)
        setNextCursor(res.data.nextCursor)
      }
    } catch {
      // silently fail — history is non-critical
    } finally {
      cursor ? setLoadingMore(false) : setLoading(false)
    }
  }, [apiUrl, maintenanceRecordId, machineContractId])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!loading && history.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-muted-foreground">
        No history recorded yet.
      </div>
    )
  }

  return (
    <div className="space-y-0">
      {history.map((entry, idx) => (
        <div key={entry.id} className="flex gap-3">
          {/* Timeline line + dot */}
          <div className="flex flex-col items-center">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted/60 border border-border flex-shrink-0 mt-1">
              {eventIcon(entry.event)}
            </div>
            {idx < history.length - 1 && (
              <div className="w-px flex-1 bg-border mt-1 mb-1 min-h-[16px]" />
            )}
          </div>

          {/* Content */}
          <div className="pb-4 flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground leading-snug">
              {eventLabel(entry)}
            </p>
            {eventDetail(entry, formatDate) && (
              <p className="text-xs text-muted-foreground mt-0.5">{eventDetail(entry, formatDate)}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {entry.performedByName ? (
                <><span className="font-medium text-foreground/70">{entry.performedByName}</span> · </>
              ) : (
                <><span className="font-medium text-foreground/70">System</span> · </>
              )}
              {formatDateTime(entry.createdAt)}
            </p>
          </div>
        </div>
      ))}

      {nextCursor && (
        <div className="pt-1 pl-11">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchHistory(nextCursor)}
            disabled={loadingMore}
            className="text-xs h-7"
          >
            {loadingMore ? (
              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            ) : (
              <ChevronDown className="mr-1.5 h-3 w-3" />
            )}
            Load more
          </Button>
        </div>
      )}
    </div>
  )
}

"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Loader2, CalendarDays, MapPin, Search, Users, UserCheck, UserX, Clock, AlertCircle } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { DatePicker } from "@/components/ui/date-picker"

interface AttendanceRecord {
  id: string
  userId: string
  date: string
  checkIn: string | null
  checkOut: string | null
  totalMinutes: number | null
  workHours: string | null
  totalBreakMinutes: number
  breakStart: string | null
  breakEnd: string | null
  status: string
  ipAddress: string | null
  latitude: number | null
  longitude: number | null
  isOutsideOffice?: number
  approvalStatus?: string
  user?: { id?: string; firstName: string; lastName: string; employeeId: string | null }
}


function formatDuration(ms: number) {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  return `${m}m ${s}s`
}

function formatHours(record: AttendanceRecord) {
  if (record.workHours) return `${parseFloat(record.workHours).toFixed(1)}h`
  if (!record.totalMinutes) return "—"
  const h = Math.floor(record.totalMinutes / 60), m = record.totalMinutes % 60
  return `${h}h ${m}m`
}

function formatBreak(mins: number) {
  if (!mins) return "—"
  const h = Math.floor(mins / 60), m = mins % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

function getDisplayStatus(r: AttendanceRecord) {
  if (r.checkIn && !r.checkOut && r.breakStart && !r.breakEnd) return "on_break"
  if (r.checkIn && !r.checkOut) return "working"
  if (r.checkOut) {
    const workH = parseFloat(r.workHours || "0")
    if (workH > 0 && workH < 4) return "half_day"
    return "present"
  }
  return "absent"
}

const STATUS_STYLES: Record<string, { cls: string; label: string }> = {
  not_set:  { cls: "bg-gray-100 text-gray-800",    label: "Not Set"  },
  working:  { cls: "bg-blue-100 text-blue-800",    label: "Working"  },
  on_break: { cls: "bg-yellow-100 text-yellow-800", label: "On Break" },
  present:  { cls: "bg-green-100 text-green-800",  label: "Present"  },
  half_day: { cls: "bg-purple-100 text-purple-800", label: "Half Day" },
  absent:   { cls: "bg-red-100 text-red-800",      label: "Absent"   },
  on_leave: { cls: "bg-yellow-100 text-yellow-800", label: "On Leave" },
  late:     { cls: "bg-green-100 text-green-800",  label: "Present"  }
}

function isAutoClockOut(checkOut: string | null): boolean {
  if (!checkOut) return false
  const d = new Date(checkOut)
  // Auto clock-out is assigned exactly at 18:30:00 UTC (00:00 IST)
  return d.getUTCHours() === 18 && d.getUTCMinutes() === 30 && d.getUTCSeconds() === 0
}

function CheckOutCell({ checkOut }: { checkOut: string | null }) {
  const { formatDateTime } = useFormatting()
  const formatTime = (dt: string | null) => dt ? formatDateTime(dt).split(" ").slice(1).join(" ") : "—"
  if (!checkOut) return <span className="text-muted-foreground">—</span>
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-sm font-medium text-red-600">{formatTime(checkOut)}</span>
      {isAutoClockOut(checkOut) && (
        <span className="text-xs text-muted-foreground font-medium">(Auto-assigned)</span>
      )}
    </div>
  )
}

function BreakCell({ record }: { record: AttendanceRecord }) {
  const { formatDateTime } = useFormatting()
  const formatTimeFull = (dt: string | null) => dt ? formatDateTime(dt).split(" ").slice(1).join(" ") : null
  const mins = record.totalBreakMinutes
  const label = formatBreak(mins)

  if (!mins || !record.breakStart) return <span className="text-muted-foreground">—</span>

  const start = record.breakStart
  const end = record.breakEnd
  const durationMs = end
    ? new Date(end).getTime() - new Date(start).getTime()
    : mins * 60000

  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-orange-600 font-medium cursor-help underline decoration-dotted underline-offset-2">
            {label}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="p-3 space-y-2 max-w-[220px]">
          <p className="font-semibold text-sm">Break Time Details</p>
          <div className="text-xs space-y-1">
            <p className="font-medium">Break 1:</p>
            <div className="pl-2 space-y-0.5">
              <p><span className="text-muted-foreground">Start:</span> {formatTimeFull(start)}</p>
              {end && <p><span className="text-muted-foreground">End:</span> {formatTimeFull(end)}</p>}
              <p><span className="text-muted-foreground">Duration:</span> {formatDuration(durationMs)}</p>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export default function HrmsAttendancePage() {
  const { user } = useAuth()
  const { subscription } = useSubscription()
  const { formatDate, formatDateTime } = useFormatting()
  const formatTime = (dt: string | null) => dt ? formatDateTime(dt).split(" ").slice(1).join(" ") : "—"
  const formatTimeFull = (dt: string | null) => dt ? formatDateTime(dt).split(" ").slice(1).join(" ") : null
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [fromDate, setFromDate] = useState<Date | undefined>(() => { const d = new Date(); d.setDate(1); d.setHours(12, 0, 0, 0); return d })
  const [toDate, setToDate] = useState<Date | undefined>(() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d })
  const [search, setSearch] = useState("")
  const [outsideRecords, setOutsideRecords] = useState<any[]>([])
  const [overview, setOverview] = useState<any>(null)

  const isAdmin = ["admin", "super_admin", "hr_admin", "manager"].includes(user?.role || "")
  const canEditStatus = ["admin", "super_admin", "hr_admin"].includes(user?.role || "")

  const toDateStr = (d: Date | undefined) => d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : ""

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ from: toDateStr(fromDate), to: toDateStr(toDate) })
      const res = await fetch(`/api/attendance?${params}`)
      const data = await res.json()
      if (data.success) setRecords(data.data)
    } catch { toast.error("Failed to load attendance") }
    finally { setLoading(false) }
  }, [fromDate, toDate, isAdmin])

  const fetchOutsideOffice = useCallback(async () => {
    if (!isAdmin) return
    try {
      const res = await fetch("/api/attendance/approve")
      const data = await res.json()
      if (data.success) setOutsideRecords(data.data)
    } catch { }
  }, [isAdmin])

  const fetchOverview = useCallback(async () => {
    if (!isAdmin) return
    try {
      const res = await fetch("/api/hrms/dashboard")
      const data = await res.json()
      if (data.success) setOverview(data.data)
    } catch { }
  }, [isAdmin])

  useEffect(() => { fetchAttendance() }, [fetchAttendance])
  useEffect(() => { fetchOutsideOffice(); fetchOverview() }, [fetchOutsideOffice, fetchOverview])

  useEffect(() => {
    if (!isAdmin) return
    fetch("/api/hrms/employees?limit=200")
      .then(r => r.json())
      .then(d => { if (d.success) setEmployees(d.data) })
      .catch(() => { })
  }, [isAdmin])

  const handleStatusChange = async (attendanceId: string, status: string) => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    try {
      const res = await fetch("/api/attendance/update-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceId, status }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(data.message)
        fetchAttendance()
        fetchOverview()
      } else {
        toast.error(data.error || "Failed to update status")
      }
    } catch {
      toast.error("Network error updating status")
    }
  }

  const handleApproval = async (attendanceId: string, action: "approve" | "reject") => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    const res = await fetch("/api/attendance/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendanceId, action }),
    })
    const data = await res.json()
    if (data.success) { toast.success(data.message); fetchOutsideOffice() }
    else toast.error(data.error)
  }

  const filtered = records.filter(r => {
    if (!search) return true
    const name = `${r.user?.firstName} ${r.user?.lastName}`.toLowerCase()
    return name.includes(search.toLowerCase()) || r.user?.employeeId?.includes(search)
  })

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
          <PageInfoTooltip pageKey="hrms" />
        </div>
        <p className="text-muted-foreground text-sm">Track daily attendance and work hours</p>
      </div>

      {/* Admin Overview Cards */}
      {isAdmin && overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg"><UserCheck className="h-5 w-5 text-green-600" /></div>
                <div><p className="text-2xl font-bold">{overview.today.present}</p><p className="text-xs text-muted-foreground">Present Today</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg"><UserX className="h-5 w-5 text-red-600" /></div>
                <div><p className="text-2xl font-bold">{overview.today.absent}</p><p className="text-xs text-muted-foreground">Absent Today</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-100 rounded-lg"><MapPin className="h-5 w-5 text-orange-600" /></div>
                <div><p className="text-2xl font-bold">{overview.outsideOfficePending}</p><p className="text-xs text-muted-foreground">Outside Pending</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-yellow-100 rounded-lg"><Clock className="h-5 w-5 text-yellow-600" /></div>
                <div><p className="text-2xl font-bold">{overview.today.lateToday}</p><p className="text-xs text-muted-foreground">Late Today</p></div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2">
          <Label className="text-sm whitespace-nowrap">From</Label>
          <DatePicker
            value={fromDate}
            onChange={(d) => {
              setFromDate(d)
              if (d && toDate && toDate < d) setToDate(d)
            }}
            buttonClassName="w-40 h-9 text-sm"
            fullWidth={false}
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-sm whitespace-nowrap">To</Label>
          <DatePicker
            value={toDate}
            onChange={(d) => {
              if (d && fromDate && d < fromDate) {
                toast.error("To date cannot be before From date")
                return
              }
              setToDate(d)
            }}
            disabled={fromDate ? (d) => d < fromDate : undefined}
            buttonClassName="w-40 h-9 text-sm"
            fullWidth={false}
          />
        </div>
        {isAdmin && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search employee..." className="pl-9 w-48" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const firstDay = new Date()
            firstDay.setDate(1)
            firstDay.setHours(12, 0, 0, 0)
            setFromDate(firstDay)
            const today = new Date()
            today.setHours(12, 0, 0, 0)
            setToDate(today)
            setSearch("")
          }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Outside Office Approval */}
      {isAdmin && outsideRecords.filter(r => r.approvalStatus === "pending").length > 0 && (
        <Card className="border-orange-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-orange-700">
              <MapPin className="h-4 w-4" />
              Outside-Office Attendance — Pending Approval
              <span className="bg-orange-100 text-orange-800 text-xs px-2 py-0.5 rounded-full font-medium">
                {outsideRecords.filter(r => r.approvalStatus === "pending").length}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outsideRecords.filter(r => r.approvalStatus === "pending").map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm font-medium">{r.user?.firstName} {r.user?.lastName}</TableCell>
                    <TableCell className="text-sm">{formatDate(r.date)}</TableCell>
                    <TableCell className="text-sm">{formatTime(r.checkIn)}</TableCell>
                    <TableCell className="text-xs">
                      {r.latitude ? (
                        <a href={`https://maps.google.com/?q=${r.latitude},${r.longitude}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                          <MapPin className="h-3 w-3" />{Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)}
                        </a>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-xs font-mono">{r.ipAddress || "—"}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700" onClick={() => handleApproval(r.id, "approve")}>Approve</Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => handleApproval(r.id, "reject")}>Reject</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarDays className="h-4 w-4" />
            Attendance Records — {fromDate ? formatDate(toDateStr(fromDate)) : ""} to {toDate ? formatDate(toDateStr(toDate)) : ""}
            <span className="text-muted-foreground font-normal text-sm">({filtered.length} records)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No attendance records for this period</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  {isAdmin && <TableHead>Employee</TableHead>}
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Break Time</TableHead>
                  <TableHead>Working Hours</TableHead>
                  <TableHead>Attendance Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(r => (
                  <TableRow key={r.id}>
                    {isAdmin && (
                      <TableCell className="text-sm font-medium">
                        {r.user?.firstName} {r.user?.lastName}
                        {r.user?.employeeId && <span className="text-xs text-muted-foreground ml-1">({r.user.employeeId})</span>}
                      </TableCell>
                    )}
                    <TableCell className="text-sm">{formatDate(r.date)}</TableCell>
                    <TableCell className="text-sm font-medium text-green-700">{formatTime(r.checkIn)}</TableCell>
                    <TableCell><CheckOutCell checkOut={r.checkOut} /></TableCell>
                    <TableCell><BreakCell record={r} /></TableCell>
                    <TableCell className="text-sm font-semibold">{formatHours(r)}</TableCell>
                    <TableCell>
                      {canEditStatus ? (
                        <Select 
                          value={["late", "working", "on_break"].includes(r.status) ? "present" : (r.status || "not_set")} 
                          onValueChange={(val) => handleStatusChange(r.id, val)}
                        >
                          <SelectTrigger className={`w-32 h-8 text-xs font-semibold border-0 ${STATUS_STYLES[["late", "working", "on_break"].includes(r.status) ? "present" : (r.status || "not_set")]?.cls || "bg-gray-100 text-gray-800"}`}>
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="not_set">Not Set</SelectItem>
                            <SelectItem value="present">Present</SelectItem>
                            <SelectItem value="absent">Absent</SelectItem>
                            <SelectItem value="half_day">Half Day</SelectItem>
                            <SelectItem value="on_leave">On leave</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        r.status === "not_set" ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[r.status]?.cls || "bg-gray-100 text-gray-800"}`}>
                            {STATUS_STYLES[r.status]?.label || r.status}
                          </span>
                        )
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>
      <PlanWarningDialog open={isPlanWarningOpen} onOpenChange={setIsPlanWarningOpen} action="manage attendance" />
    </div>
  )
}

function setEmployees(data: any) {
  throw new Error("Function not implemented.")
}


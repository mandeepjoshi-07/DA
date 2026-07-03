"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Users, CalendarDays, CheckCircle, XCircle, Clock, Loader2, UserCheck, UserX, MapPin } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { useFormatting } from "@/lib/hooks/use-formatting"

export default function ManagerDashboardPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { subscription } = useSubscription()
  const { formatDate } = useFormatting()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  useEffect(() => {
    if (user && !["admin", "super_admin", "hr_admin", "manager"].includes(user.role)) {
      router.replace("/access-denied")
    }
  }, [user, router])
  const [overview, setOverview]         = useState<any>(null)
  const [pendingLeaves, setPendingLeaves] = useState<any[]>([])
  const [teamAttendance, setTeamAttendance] = useState<any[]>([])
  const [loading, setLoading]           = useState(true)
  const [selectedApp, setSelectedApp]   = useState<any>(null)
  const [approveForm, setApproveForm]   = useState({ action: "approve", remarks: "" })
  const [showDialog, setShowDialog]     = useState(false)
  const [saving, setSaving]             = useState(false)

  const todayStr = new Date().toISOString().split("T")[0]

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [overviewRes, leavesRes, attRes] = await Promise.all([
        fetch("/api/hrms/dashboard"),
        fetch("/api/hrms/leaves?status=pending&limit=50"),
        fetch(`/api/hrms/attendance?from=${todayStr}&to=${todayStr}`),
      ])
      const [overviewData, leavesData, attData] = await Promise.all([
        overviewRes.json(), leavesRes.json(), attRes.json(),
      ])
      if (overviewData.success) setOverview(overviewData.data)
      if (leavesData.success)   setPendingLeaves(leavesData.data)
      if (attData.success)      setTeamAttendance(attData.data)
    } catch { toast.error("Failed to load dashboard") }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchAll() }, [])

  const handleApprove = async () => {
    if (!selectedApp) return
    if (!isSubscriptionActive(subscription)) {
      setShowDialog(false)
      setIsPlanWarningOpen(true)
      return
    }
    try {
      setSaving(true)
      const res  = await fetch(`/api/hrms/leaves/${selectedApp.id}/approve`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(approveForm),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(data.message)
        setShowDialog(false)
        fetchAll()
      } else { toast.error(data.error || "Failed") }
    } catch { toast.error("Something went wrong") }
    finally { setSaving(false) }
  }

  const STATUS_STYLES: Record<string, string> = {
    present:          "bg-green-100 text-green-800",
    absent:           "bg-red-100 text-red-800",
    pending_approval: "bg-orange-100 text-orange-800",
    late:             "bg-yellow-100 text-yellow-800",
  }

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Manager Dashboard</h1>
          <PageInfoTooltip pageKey="hrms" />
        </div>
        <p className="text-muted-foreground text-sm">Team overview and pending approvals</p>
      </div>

      {/* Overview Cards */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg"><Users className="h-5 w-5 text-blue-600" /></div>
              <div><p className="text-2xl font-bold">{overview.totalEmployees}</p><p className="text-xs text-muted-foreground">Total Employees</p></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg"><UserCheck className="h-5 w-5 text-green-600" /></div>
              <div><p className="text-2xl font-bold">{overview.today.present}</p><p className="text-xs text-muted-foreground">Present Today</p></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg"><Clock className="h-5 w-5 text-yellow-600" /></div>
              <div><p className="text-2xl font-bold">{overview.pendingLeaves}</p><p className="text-xs text-muted-foreground">Pending Leaves</p></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg"><MapPin className="h-5 w-5 text-orange-600" /></div>
              <div><p className="text-2xl font-bold">{overview.outsideOfficePending}</p><p className="text-xs text-muted-foreground">Outside Pending</p></div>
            </div>
          </CardContent></Card>
        </div>
      )}

      {/* Pending Leave Approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarDays className="h-4 w-4" />
            Pending Leave Approvals
            {pendingLeaves.length > 0 && (
              <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-0.5 rounded-full">{pendingLeaves.length}</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {pendingLeaves.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No pending leave requests</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Leave Type</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingLeaves.map(app => (
                  <TableRow key={app.id}>
                    <TableCell className="text-sm font-medium">
                      {app.user.firstName} {app.user.lastName}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{app.leaveType.code}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{formatDate(app.startDate)}</TableCell>
                    <TableCell className="text-sm">{formatDate(app.endDate)}</TableCell>
                    <TableCell className="text-sm font-medium">{app.halfDay ? "½" : app.totalDays}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-[150px] truncate">{app.reason || "—"}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700"
                          onClick={() => { setSelectedApp(app); setApproveForm({ action: "approve", remarks: "" }); setShowDialog(true) }}>
                          <CheckCircle className="h-3 w-3 mr-1" />Approve
                        </Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs"
                          onClick={() => { setSelectedApp(app); setApproveForm({ action: "reject", remarks: "" }); setShowDialog(true) }}>
                          <XCircle className="h-3 w-3 mr-1" />Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Today's Team Attendance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <UserCheck className="h-4 w-4" />
            Today's Team Attendance
            <span className="text-muted-foreground font-normal text-sm">({teamAttendance.length} records)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {teamAttendance.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserX className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No attendance records for today</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teamAttendance.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm font-medium">
                      {r.user?.firstName} {r.user?.lastName}
                      {r.user?.employeeId && <span className="text-xs text-muted-foreground ml-1">({r.user.employeeId})</span>}
                    </TableCell>
                    <TableCell className="text-sm text-green-700">
                      {r.checkIn ? new Date(r.checkIn).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-red-600">
                      {r.checkOut ? new Date(r.checkOut).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                    </TableCell>
                    <TableCell className="text-sm font-semibold">
                      {r.workHours ? `${parseFloat(r.workHours).toFixed(1)}h` : "—"}
                    </TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_STYLES[r.status] || "bg-gray-100 text-gray-800"}`}>
                        {r.status?.replace("_", " ")}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="approve or reject leaves"
      />

      {/* Approve/Reject Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{approveForm.action === "approve" ? "Approve" : "Reject"} Leave Request</DialogTitle>
          </DialogHeader>
          {selectedApp && (
            <div className="space-y-4 py-2">
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <p><span className="font-medium">Employee:</span> {selectedApp.user.firstName} {selectedApp.user.lastName}</p>
                <p><span className="font-medium">Leave:</span> {selectedApp.leaveType.name} — {selectedApp.halfDay ? "Half Day" : `${selectedApp.totalDays} days`}</p>
                <p><span className="font-medium">Dates:</span> {formatDate(selectedApp.startDate)} to {formatDate(selectedApp.endDate)}</p>
                {selectedApp.reason && <p><span className="font-medium">Reason:</span> {selectedApp.reason}</p>}
              </div>
              <div className="space-y-1">
                <Label>Action</Label>
                <Select value={approveForm.action} onValueChange={v => setApproveForm({ ...approveForm, action: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approve">Approve</SelectItem>
                    <SelectItem value="reject">Reject</SelectItem>
                    <SelectItem value="clarify">Request Clarification</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Remarks</Label>
                <Textarea value={approveForm.remarks} onChange={e => setApproveForm({ ...approveForm, remarks: e.target.value })} rows={2} placeholder="Optional remarks..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleApprove} disabled={saving}
              variant={approveForm.action === "reject" ? "destructive" : "default"}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {approveForm.action === "approve" ? "Approve" : approveForm.action === "reject" ? "Reject" : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

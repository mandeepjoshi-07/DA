"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "sonner"
import { Loader2, Plus, CalendarDays, Leaf, ClipboardList } from "lucide-react"
import WorkerNav from "../components/worker-nav"
import api from "@/lib/axios"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { usePreferences } from "@/lib/contexts/preferences-context"

interface LeaveType  { id: string; name: string; code: string; maxDays: number | null }
interface LeaveBalance { leaveTypeName: string; leaveTypeCode: string; totalDays: number; usedDays: number; remainingDays: number }
interface LeaveApp {
  id: string; startDate: string; endDate: string; totalDays: number; halfDay: boolean
  reason: string; status: string; createdAt: string; leaveTypeName: string; leaveTypeCode: string
  remarks?: string; clarificationRequest?: string
}

const STATUS_COLORS: Record<string, string> = {
  approved:  "bg-green-100 text-green-800",
  rejected:  "bg-red-100 text-red-800",
  pending:   "bg-yellow-100 text-yellow-800",
  cancelled: "bg-red-100 text-red-800",
}

export default function WorkerLeavesPage() {
  const router = useRouter()
  const { formatDate } = useFormatting()
  const { getDatePlaceholder } = usePreferences()
  const [user, setUser]               = useState<any>(null)
  const [loading, setLoading]         = useState(true)
  const [leaves, setLeaves]           = useState<LeaveApp[]>([])
  const [balances, setBalances]       = useState<LeaveBalance[]>([])
  const [leaveTypes, setLeaveTypes]   = useState<LeaveType[]>([])
  const [showDialog, setShowDialog]   = useState(false)
  const [saving, setSaving]           = useState(false)
  const [formError, setFormError]     = useState("")
  const [form, setForm] = useState({
    leaveTypeId: "", startDate: "", endDate: "", reason: "", halfDay: false,
  })

  const handleLogout = () => {
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("workerToken")
      if (!token) { router.push("/workers/login"); return }
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`

      const [meRes, leavesRes] = await Promise.all([
        api.get("/api/workers/auth/me"),
        api.get("/api/workers/leaves"),
      ])
      setUser(meRes.data.data.user)
      setLeaves(leavesRes.data.data.leaves)
      setBalances(leavesRes.data.data.balances)
      setLeaveTypes(leavesRes.data.data.leaveTypes)
    } catch (err: any) {
      if (err.response?.status === 401) { localStorage.removeItem("workerToken"); router.push("/workers/login") }
      else toast.error("Failed to load leave data")
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { fetchData() }, [fetchData])

  const handleSubmit = async () => {
    setFormError("")
    if (!form.leaveTypeId) { setFormError("Please select a leave type"); return }
    if (!form.startDate)   { setFormError("Please select a start date"); return }
    if (!form.endDate)     { setFormError("Please select an end date");  return }

    setSaving(true)
    try {
      const res = await api.post("/api/workers/leaves", form)
      if (res.data.success) {
        setShowDialog(false)
        setForm({ leaveTypeId: "", startDate: "", endDate: "", reason: "", halfDay: false })
        fetchData()
      } else {
        setFormError(res.data.error || "Failed to submit leave")
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error || "Failed to submit leave")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />

      <div className="lg:ml-64">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">My Leaves</h1>
              <p className="text-sm text-gray-500 mt-0.5">Apply for leave and track your requests</p>
            </div>
            <Button onClick={() => setShowDialog(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Apply Leave
            </Button>
          </div>

          {/* Leave Balance Cards */}
          {balances.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {balances.map((b, i) => (
                <Card key={i}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">{b.leaveTypeCode || b.leaveTypeName}</CardTitle>
                    <Leaf className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-700">{b.remainingDays}</div>
                    <p className="text-xs text-muted-foreground">of {b.totalDays} days remaining</p>
                    {b.usedDays > 0 && <p className="text-xs text-red-500 mt-0.5">{b.usedDays} used</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Leave History */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-2">
              <ClipboardList className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base">Leave Applications</CardTitle>
              <span className="text-sm text-muted-foreground">({leaves.length})</span>
            </CardHeader>
            <CardContent className="p-0">
              {leaves.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>No leave applications yet</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowDialog(true)}>
                    Apply for Leave
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>To</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaves.map((lv) => (
                      <TableRow key={lv.id}>
                        <TableCell className="text-sm font-medium">
                          {lv.leaveTypeName}
                          {lv.halfDay && <span className="text-xs text-muted-foreground ml-1">(Half)</span>}
                        </TableCell>
                        <TableCell className="text-sm">{formatDate(lv.startDate)}</TableCell>
                        <TableCell className="text-sm">{formatDate(lv.endDate)}</TableCell>
                        <TableCell className="text-sm">{lv.totalDays}</TableCell>
                        <TableCell className="text-sm max-w-[160px] truncate">{lv.reason || "—"}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${STATUS_COLORS[lv.status] || "bg-gray-100 text-gray-800"}`}>
                              {lv.status}
                            </span>
                            {lv.remarks && (
                              <p className="text-xs text-muted-foreground">{lv.remarks}</p>
                            )}
                            {lv.clarificationRequest && (
                              <p className="text-xs text-orange-600">Clarification: {lv.clarificationRequest}</p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Apply Leave Dialog */}
      <Dialog open={showDialog} onOpenChange={(open) => { setShowDialog(open); if (!open) setFormError("") }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply for Leave</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
          {formError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {formError}
            </div>
          )}
            <div className="space-y-1.5">
              <Label>Leave Type <span className="text-red-500">*</span></Label>
              <Select value={form.leaveTypeId} onValueChange={v => setForm(f => ({ ...f, leaveTypeId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select leave type" /></SelectTrigger>
                <SelectContent>
                  {leaveTypes.map(lt => (
                    <SelectItem key={lt.id} value={lt.id}>
                      {lt.name}{lt.maxDays ? ` (max ${lt.maxDays}d)` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>From Date <span className="text-red-500">*</span></Label>
                <DatePicker
                  value={form.startDate ? new Date(form.startDate + "T12:00:00") : undefined}
                  onChange={(date) => setForm(f => ({ ...f, startDate: date ? date.toISOString().split("T")[0] : "" }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>To Date <span className="text-red-500">*</span></Label>
                <DatePicker
                  value={form.endDate ? new Date(form.endDate + "T12:00:00") : undefined}
                  onChange={(date) => setForm(f => ({ ...f, endDate: date ? date.toISOString().split("T")[0] : "" }))}
                  disabled={(date) => {
                    if (!form.startDate) return false;
                    const start = new Date(form.startDate + "T00:00:00");
                    return date < start;
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="halfDay"
                checked={form.halfDay}
                onChange={e => setForm(f => ({ ...f, halfDay: e.target.checked }))}
                className="rounded"
              />
              <Label htmlFor="halfDay" className="cursor-pointer">Half Day</Label>
            </div>

            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Textarea
                placeholder="Enter reason for leave..."
                value={form.reason}
                onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

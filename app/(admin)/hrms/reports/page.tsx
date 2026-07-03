"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { toast } from "sonner"
import { Loader2, Download, Users, CalendarDays, DollarSign, ClipboardList, Clock, BarChart3, MapPin } from "lucide-react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useFormatting } from "@/lib/hooks/use-formatting"

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

export default function HrmsReportsPage() {
  const { formatDate, formatDateTime } = useFormatting()
  const formatTime = (dt: string | null) => dt ? formatDateTime(dt).split(" ").slice(1).join(" ") : "—"
  const [activeReport, setActiveReport] = useState("employee-master")
  const [loading, setLoading] = useState(false)
  const [data, setData]         = useState<any[]>([])
  const [lateData, setLateData]         = useState<any[]>([])
  const [outsideData, setOutsideData]   = useState<any[]>([])
  const [leaveStats, setLeaveStats] = useState<{ byType: any[]; byEmployee: any[]; balanceSummary: any[] } | null>(null)
  const [month, setMonth] = useState(String(new Date().getMonth() + 1))
  const [year,  setYear]  = useState(String(new Date().getFullYear()))

  const currentYear = new Date().getFullYear()
  const years = [String(currentYear - 1), String(currentYear), String(currentYear + 1)]

  const reports = [
    { id: "employee-master",  label: "Employee Master List", icon: Users },
    { id: "leave-summary",    label: "Leave Summary",        icon: CalendarDays },
    { id: "late-logins",      label: "Late Login Report",    icon: Clock },
    { id: "leave-statistics",  label: "Leave Statistics",       icon: BarChart3 },
    { id: "outside-office",   label: "Outside Office Logins",  icon: MapPin },
    { id: "payroll-register", label: "Payroll Register",        icon: DollarSign },
  ]

  const fetchReport = async () => {
    try {
      setLoading(true)
      setData([]); setLateData([]); setOutsideData([]); setLeaveStats(null)

      if (activeReport === "employee-master") {
        const res = await fetch("/api/hrms/employees?limit=500")
        const result = await res.json()
        if (result.success) setData(result.data)

      } else if (activeReport === "leave-summary") {
        const res = await fetch(`/api/hrms/leaves?limit=500`)
        const result = await res.json()
        if (result.success) setData(result.data)

      } else if (activeReport === "payroll-register") {
        const res = await fetch(`/api/hrms/payroll?month=${month}&year=${year}`)
        const result = await res.json()
        if (result.success) setData(result.data)

      } else if (activeReport === "late-logins") {
        const res = await fetch(`/api/hrms/reports/late-logins?month=${month}&year=${year}`)
        const result = await res.json()
        if (result.success) setLateData(result.data)
        else toast.error(result.error || "Failed to load late login report")

      } else if (activeReport === "leave-statistics") {
        const res = await fetch(`/api/hrms/reports/leave-stats?month=${month}&year=${year}`)
        const result = await res.json()
        if (result.success) setLeaveStats(result.data)
        else toast.error(result.error || "Failed to load leave statistics")

      } else if (activeReport === "outside-office") {
        const res = await fetch(`/api/hrms/reports/outside-office?month=${month}&year=${year}`)
        const result = await res.json()
        if (result.success) setOutsideData(result.data)
        else toast.error(result.error || "Failed to load outside office report")
      }
    } catch {
      toast.error("Failed to load report")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchReport() }, [activeReport, month, year])

  const needsMonthFilter = ["leave-summary", "payroll-register", "late-logins", "leave-statistics", "outside-office"].includes(activeReport)

  const recordCount = activeReport === "late-logins"      ? lateData.length
    : activeReport === "outside-office"   ? outsideData.length
    : activeReport === "leave-statistics" ? (leaveStats?.byType.length || 0)
    : data.length

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">HRMS Reports</h1>
            <PageInfoTooltip pageKey="hrms" />
          </div>
          <p className="text-muted-foreground text-sm">View and export HR reports</p>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        {reports.map((r) => (
          <Button
            key={r.id}
            variant={activeReport === r.id ? "default" : "outline"}
            onClick={() => setActiveReport(r.id)}
            className="gap-2"
          >
            <r.icon className="h-4 w-4" />
            {r.label}
          </Button>
        ))}
      </div>

      {needsMonthFilter && (
        <div className="flex gap-3">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4" />
            {reports.find((r) => r.id === activeReport)?.label}
            <span className="text-muted-foreground font-normal">({recordCount} records)</span>
          </CardTitle>
          <Button variant="outline" size="sm" disabled>
            <Download className="h-4 w-4 mr-2" />
            Export Excel
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : activeReport === "late-logins" ? (
            lateData.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <Clock className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>No late logins found for this period</p>
              </div>
            ) : (
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Shift Start</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Late By</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Early Out By</TableHead>
                    <TableHead>Work Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lateData.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-sm font-medium">
                        {r.user.firstName} {r.user.lastName}
                        {r.user.employeeId && <span className="text-xs text-muted-foreground ml-1">({r.user.employeeId})</span>}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(r.date)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{r.shiftStart}</TableCell>
                      <TableCell className="text-sm">{formatTime(r.checkIn)}</TableCell>
                      <TableCell>
                        {r.lateMinutes > 0 ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800">
                            +{r.lateMinutes}m
                          </span>
                        ) : <span className="text-muted-foreground text-xs">—</span>}
                      </TableCell>
                      <TableCell className="text-sm">{formatTime(r.checkOut)}</TableCell>
                      <TableCell>
                        {r.earlyLogoutMinutes > 0 ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                            -{r.earlyLogoutMinutes}m
                          </span>
                        ) : <span className="text-muted-foreground text-xs">—</span>}
                      </TableCell>
                      <TableCell className="text-sm">
                        {r.workHours ? `${parseFloat(r.workHours).toFixed(1)}h` : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            )
          ) : activeReport === "outside-office" ? (
            outsideData.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <MapPin className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>No outside-office logins found for this period</p>
              </div>
            ) : (
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Approval</TableHead>
                    <TableHead>Approved By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outsideData.map((r: any) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-sm font-medium">
                        {r.user.firstName} {r.user.lastName}
                        {r.user.employeeId && <span className="text-xs text-muted-foreground ml-1">({r.user.employeeId})</span>}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(r.date)}</TableCell>
                      <TableCell className="text-sm">{formatTime(r.checkIn)}</TableCell>
                      <TableCell className="text-sm">{formatTime(r.checkOut)}</TableCell>
                      <TableCell className="text-xs">
                        {r.latitude ? (
                          <a href={`https://maps.google.com/?q=${r.latitude},${r.longitude}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)}
                          </a>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-xs font-mono">{r.ipAddress || "—"}</TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${
                          r.approvalStatus === "approved" ? "bg-green-100 text-green-800"
                          : r.approvalStatus === "rejected" ? "bg-red-100 text-red-800"
                          : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {r.approvalStatus || "pending"}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">
                        {r.approver ? `${r.approver.firstName} ${r.approver.lastName}` : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            )
          ) : activeReport === "leave-statistics" ? (
            !leaveStats || (leaveStats.byType.length === 0 && leaveStats.byEmployee.length === 0) ? (
              <div className="text-center py-16 text-muted-foreground">
                <BarChart3 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>No leave data found for this period</p>
              </div>
            ) : (
              <div className="divide-y">
                {/* By Leave Type */}
                <div className="p-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">By Leave Type</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Leave Type</TableHead>
                        <TableHead className="text-right">Total Requests</TableHead>
                        <TableHead className="text-right">Approved</TableHead>
                        <TableHead className="text-right">Rejected</TableHead>
                        <TableHead className="text-right">Pending</TableHead>
                        <TableHead className="text-right">Days Taken</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leaveStats.byType.map((r: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm font-medium">
                            {r.leaveTypeName}
                            {r.leaveTypeCode && <span className="text-xs text-muted-foreground ml-1">({r.leaveTypeCode})</span>}
                          </TableCell>
                          <TableCell className="text-right text-sm">{r.totalRequests}</TableCell>
                          <TableCell className="text-right text-sm text-green-700">{r.approved}</TableCell>
                          <TableCell className="text-right text-sm text-red-600">{r.rejected}</TableCell>
                          <TableCell className="text-right text-sm text-yellow-600">{r.pending}</TableCell>
                          <TableCell className="text-right text-sm font-semibold">{r.totalDaysTaken}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* By Employee */}
                {leaveStats.byEmployee.length > 0 && (
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">By Employee</h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead className="text-right">Requests</TableHead>
                          <TableHead className="text-right">Days Taken</TableHead>
                          <TableHead className="text-right">Pending</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leaveStats.byEmployee.map((r: any, i: number) => (
                          <TableRow key={i}>
                            <TableCell className="text-sm font-medium">
                              {r.firstName} {r.lastName}
                              {r.employeeId && <span className="text-xs text-muted-foreground ml-1">({r.employeeId})</span>}
                            </TableCell>
                            <TableCell className="text-right text-sm">{r.totalRequests}</TableCell>
                            <TableCell className="text-right text-sm font-semibold">{r.daysTaken}</TableCell>
                            <TableCell className="text-right text-sm">
                              {r.pendingCount > 0 ? (
                                <span className="px-1.5 py-0.5 rounded-full bg-yellow-100 text-yellow-800 text-xs">{r.pendingCount}</span>
                              ) : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Balance Summary */}
                {leaveStats.balanceSummary.length > 0 && (
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Leave Balance Summary ({year})</h3>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Leave Type</TableHead>
                          <TableHead className="text-right">Employees</TableHead>
                          <TableHead className="text-right">Total Allocated</TableHead>
                          <TableHead className="text-right">Used</TableHead>
                          <TableHead className="text-right">Remaining</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leaveStats.balanceSummary.map((r: any, i: number) => (
                          <TableRow key={i}>
                            <TableCell className="text-sm font-medium">
                              {r.leaveTypeName}
                              {r.leaveTypeCode && <span className="text-xs text-muted-foreground ml-1">({r.leaveTypeCode})</span>}
                            </TableCell>
                            <TableCell className="text-right text-sm text-muted-foreground">{r.employeeCount}</TableCell>
                            <TableCell className="text-right text-sm">{r.totalAllocated}</TableCell>
                            <TableCell className="text-right text-sm text-red-600">{r.totalUsed}</TableCell>
                            <TableCell className="text-right text-sm font-semibold text-green-700">{r.totalRemaining}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )
          ) : data.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No data found for this report</p>
            </div>
          ) : activeReport === "employee-master" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Emp ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((emp: any) => (
                  <TableRow key={emp.id}>
                    <TableCell className="text-xs font-mono">{emp.employeeId || "—"}</TableCell>
                    <TableCell className="text-sm font-medium">{emp.firstName} {emp.lastName}</TableCell>
                    <TableCell className="text-sm">{emp.email}</TableCell>
                    <TableCell className="text-sm">{emp.designation || "—"}</TableCell>
                    <TableCell className="text-sm">{emp.hrDepartment?.name || emp.department || "—"}</TableCell>
                    <TableCell className="text-sm">{emp.dateOfJoining ? formatDate(emp.dateOfJoining) : "—"}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${emp.employeeStatus === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                        {emp.employeeStatus || "active"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : activeReport === "leave-summary" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Leave Type</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((app: any) => (
                  <TableRow key={app.id}>
                    <TableCell className="text-sm">{app.user?.firstName} {app.user?.lastName}</TableCell>
                    <TableCell className="text-sm">{app.leaveType?.name}</TableCell>
                    <TableCell className="text-sm">{formatDate(app.startDate)}</TableCell>
                    <TableCell className="text-sm">{formatDate(app.endDate)}</TableCell>
                    <TableCell className="text-sm">{app.totalDays}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${app.status === "approved" ? "bg-green-100 text-green-800" : app.status === "pending" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}`}>
                        {app.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Emp ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs font-mono">{p.user?.employeeId || "—"}</TableCell>
                    <TableCell className="text-sm font-medium">{p.user?.firstName} {p.user?.lastName}</TableCell>
                    <TableCell className="text-sm">{p.user?.designation || "—"}</TableCell>
                    <TableCell className="text-right text-sm">₹{p.grossSalary?.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm text-red-600">-₹{p.totalDeductions?.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm font-semibold text-green-700">₹{p.netSalary?.toLocaleString()}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${p.status === "paid" ? "bg-green-100 text-green-800" : p.status === "processed" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-800"}`}>
                        {p.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

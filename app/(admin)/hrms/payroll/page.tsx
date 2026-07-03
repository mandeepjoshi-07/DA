"use client"

import { useState, useEffect, useCallback } from "react"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Play, Loader2, DollarSign, TrendingUp, Users, FileText, Eye, Download, CheckCircle } from "lucide-react"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { useAuth } from "@/contexts/AuthContext"
import { Separator } from "@/components/ui/separator"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"

interface Payslip {
  id: string
  payrollPeriodId: string
  basicSalary: number
  grossSalary: number
  netSalary: number
  deductions: string | null
  status: string
  generatedAt: string | null
  employee: {
    id: string
    employeeId: string | null
    firstName: string
    lastName: string
    designation: string | null
    department: string | null
  }
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

const STATUS_STYLES: Record<string, string> = {
  draft:     "bg-gray-100 text-gray-800",
  processed: "bg-blue-100 text-blue-800",
  paid:      "bg-green-100 text-green-800",
}

export default function PayrollPage() {
  const { user } = useAuth()
  const { subscription } = useSubscription()
  const { preferences, getDatePlaceholder } = usePreferences()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [payslips, setPayslips] = useState<Payslip[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing]         = useState(false)
  const [showProcessConfirm, setShowProcessConfirm] = useState(false)
  const [month, setMonth] = useState(String(new Date().getMonth() + 1))
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [showSalaryDialog, setShowSalaryDialog] = useState(false)
  const [employees, setEmployees] = useState<any[]>([])
  const [salaryForm, setSalaryForm] = useState({
    userId: "", basic: "", hra: "", conveyance: "", medical: "", bonus: "",
    pfDeduction: "", esiDeduction: "", tdsDeduction: "", effectiveFrom: "",
  })
  const [savingSalary, setSavingSalary]       = useState(false)
  const [viewPayslip, setViewPayslip]         = useState<any>(null)
  const [viewCompany, setViewCompany]         = useState<any>(null)
  const [markPaidId, setMarkPaidId]           = useState<string | null>(null)
  const [downloadingId, setDownloadingId]     = useState<string | null>(null)

  const isAdmin = ["admin", "hr_admin", "payroll_admin"].includes(user?.role || "")

  const fetchPayslips = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch(`/api/hrms/payroll?month=${month}&year=${year}`)
      const data = await res.json()
      if (data.success) setPayslips(data.data)
    } catch {
      toast.error("Failed to load payroll")
    } finally {
      setLoading(false)
    }
  }, [month, year])

  const fetchEmployees = async () => {
    try {
      const res = await fetch("/api/hrms/employees?limit=100")
      const data = await res.json()
      if (data.success) setEmployees(data.data)
    } catch {}
  }

  useEffect(() => { fetchPayslips() }, [fetchPayslips])
  useEffect(() => { fetchEmployees() }, [])

  const handleProcessPayroll = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    setShowProcessConfirm(false)
    try {
      setProcessing(true)
      const res = await fetch("/api/hrms/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: parseInt(month), year: parseInt(year) }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(data.message)
        fetchPayslips()
      } else {
        toast.error(data.error || "Failed to process payroll")
      }
    } catch {
      toast.error("Something went wrong")
    } finally {
      setProcessing(false)
    }
  }

  const handleSaveSalary = async () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    if (!salaryForm.userId || !salaryForm.effectiveFrom) {
      toast.error("Employee and effective date are required")
      return
    }
    try {
      setSavingSalary(true)
      const res = await fetch("/api/hrms/salary-structures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...salaryForm,
          basic: parseFloat(salaryForm.basic) || 0,
          hra: parseFloat(salaryForm.hra) || 0,
          conveyance: parseFloat(salaryForm.conveyance) || 0,
          medical: parseFloat(salaryForm.medical) || 0,
          bonus: parseFloat(salaryForm.bonus) || 0,
          pfDeduction: parseFloat(salaryForm.pfDeduction) || 0,
          esiDeduction: parseFloat(salaryForm.esiDeduction) || 0,
          tdsDeduction: parseFloat(salaryForm.tdsDeduction) || 0,
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success("Salary structure saved")
        setShowSalaryDialog(false)
      } else {
        toast.error(data.error || "Failed to save")
      }
    } catch {
      toast.error("Something went wrong")
    } finally {
      setSavingSalary(false)
    }
  }

  const handleViewPayslip = async (id: string) => {
    try {
      const res = await fetch(`/api/hrms/payroll/${id}`)
      const data = await res.json()
      if (data.success) { setViewPayslip(data.data.payslip); setViewCompany(data.data.company) }
      else toast.error(data.error || "Failed to load payslip")
    } catch { toast.error("Failed to load payslip") }
  }

  const handleDownload = async (p: Payslip) => {
    setDownloadingId(p.id)
    try {
      const res = await fetch(`/api/hrms/payroll/${p.id}`)
      const data = await res.json()
      if (!data.success) { toast.error("Failed to load payslip"); return }
      const { downloadPayslipPDF } = await import("@/lib/utils/payslip-pdf")
      await downloadPayslipPDF(data.data.payslip, data.data.company, preferences.dateFormat)
    } catch { toast.error("Failed to generate PDF") }
    finally { setDownloadingId(null) }
  }

  const handleMarkPaid = async (id: string) => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    setMarkPaidId(null)
    try {
      const res = await fetch(`/api/hrms/payroll/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_paid" }),
      })
      const data = await res.json()
      if (data.success) { toast.success("Marked as paid"); fetchPayslips() }
      else toast.error(data.error || "Failed to mark paid")
    } catch { toast.error("Something went wrong") }
  }

  const totalGross = payslips.reduce((s, p) => s + Number(p.grossSalary), 0)
  const totalNet = payslips.reduce((s, p) => s + Number(p.netSalary), 0)
  const totalDeductions = totalGross - totalNet

  const currentYear = new Date().getFullYear()
  const years = [String(currentYear - 1), String(currentYear), String(currentYear + 1)]

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Payroll</h1>
            <PageInfoTooltip pageKey="hrms" />
          </div>
          <p className="text-muted-foreground text-sm">Process and manage employee payroll</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => { setSalaryForm({ userId: "", basic: "", hra: "", conveyance: "", medical: "", bonus: "", pfDeduction: "", esiDeduction: "", tdsDeduction: "", effectiveFrom: "" }); setShowSalaryDialog(true) }}>
              <DollarSign className="h-4 w-4 mr-2" />
              Set Salary
            </Button>
            <Button onClick={() => setShowProcessConfirm(true)} disabled={processing}>
              {processing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
              Run Payroll
            </Button>
          </div>
        )}
      </div>

      {/* Month/Year selector */}
      <div className="flex gap-3">
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => (
              <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      {payslips.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg"><Users className="h-5 w-5 text-blue-600" /></div>
                <div><p className="text-2xl font-bold">{payslips.length}</p><p className="text-xs text-muted-foreground">Employees</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg"><TrendingUp className="h-5 w-5 text-green-600" /></div>
                <div><p className="text-2xl font-bold">₹{totalGross.toLocaleString()}</p><p className="text-xs text-muted-foreground">Gross Salary</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg"><FileText className="h-5 w-5 text-red-600" /></div>
                <div><p className="text-2xl font-bold">₹{totalDeductions.toLocaleString()}</p><p className="text-xs text-muted-foreground">Deductions</p></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg"><DollarSign className="h-5 w-5 text-purple-600" /></div>
                <div><p className="text-2xl font-bold">₹{totalNet.toLocaleString()}</p><p className="text-xs text-muted-foreground">Net Payable</p></div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payslips Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Payslips — {MONTHS[parseInt(month) - 1]} {year}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : payslips.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No payslips for this period.</p>
              {isAdmin && <p className="text-sm mt-1">Click "Run Payroll" to generate payslips.</p>}
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{p.employee?.firstName} {p.employee?.lastName}</p>
                        {p.employee?.employeeId && <p className="text-xs text-muted-foreground font-mono">{p.employee.employeeId}</p>}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{p.employee?.designation || "—"}</TableCell>
                    <TableCell className="text-sm">{p.employee?.department || "—"}</TableCell>
                    <TableCell className="text-right text-sm">₹{Number(p.grossSalary).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm text-red-600">-₹{(Number(p.grossSalary) - Number(p.netSalary)).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm font-semibold text-green-700">₹{Number(p.netSalary).toLocaleString()}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_STYLES[p.status] || ""}`}>
                        {p.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="View Details" onClick={() => handleViewPayslip(p.id)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Download PDF"
                          disabled={downloadingId === p.id} onClick={() => handleDownload(p)}>
                          {downloadingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        </Button>
                        {isAdmin && p.status !== "paid" && (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-green-600" title="Mark as Paid"
                            onClick={() => setMarkPaidId(p.id)}>
                            <CheckCircle className="h-3.5 w-3.5" />
                          </Button>
                        )}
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

      {/* Set Salary Dialog */}
      <Dialog open={showSalaryDialog} onOpenChange={setShowSalaryDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Set Salary Structure</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Employee *</Label>
              <Select value={salaryForm.userId} onValueChange={(v) => setSalaryForm({ ...salaryForm, userId: v })}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName} {e.employeeId ? `(${e.employeeId})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Effective From *</Label>
              <DatePicker
                value={salaryForm.effectiveFrom ? new Date(salaryForm.effectiveFrom + "T12:00:00") : undefined}
                onChange={(date) => setSalaryForm({ ...salaryForm, effectiveFrom: date ? date.toISOString().split("T")[0] : "" })}
              />
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Earnings</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "basic", label: "Basic" },
                { key: "hra", label: "HRA" },
                { key: "conveyance", label: "Conveyance" },
                { key: "medical", label: "Medical" },
                { key: "bonus", label: "Bonus" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1">
                  <Label>{label}</Label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={(salaryForm as any)[key]}
                    onChange={(e) => setSalaryForm({ ...salaryForm, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Deductions</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "pfDeduction", label: "PF" },
                { key: "esiDeduction", label: "ESI" },
                { key: "tdsDeduction", label: "TDS" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1">
                  <Label>{label}</Label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={(salaryForm as any)[key]}
                    onChange={(e) => setSalaryForm({ ...salaryForm, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSalaryDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveSalary} disabled={savingSalary}>
              {savingSalary && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Structure
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Payslip Dialog */}
      {viewPayslip && (
        <PayslipViewDialog
          payslip={viewPayslip}
          company={viewCompany}
          onClose={() => setViewPayslip(null)}
          onDownload={async () => {
            const { downloadPayslipPDF } = await import("@/lib/utils/payslip-pdf")
            await downloadPayslipPDF(viewPayslip, viewCompany, preferences.dateFormat)
          }}
        />
      )}

      <ConfirmDialog
        open={!!markPaidId}
        title="Mark as Paid"
        message="Are you sure you want to mark this payslip as paid? This action indicates salary has been disbursed."
        confirmLabel="Mark Paid"
        variant="default"
        onConfirm={() => { if (markPaidId) handleMarkPaid(markPaidId) }}
        onCancel={() => setMarkPaidId(null)}
      />

      <ConfirmDialog
        open={showProcessConfirm}
        title="Process Payroll"
        message={`Process payroll for ${MONTHS[parseInt(month) - 1]} ${year}? This will generate payslips for all active employees.`}
        confirmLabel="Process"
        variant="default"
        onConfirm={handleProcessPayroll}
        onCancel={() => setShowProcessConfirm(false)}
      />

      <PlanWarningDialog open={isPlanWarningOpen} onOpenChange={setIsPlanWarningOpen} action="manage payroll" />
    </div>
  )
}

// ── Payslip Detail Dialog ────────────────────────────────────────────────────
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
]

function PayslipViewDialog({ payslip, company, onClose, onDownload }: {
  payslip: any; company: any; onClose: () => void; onDownload: () => Promise<void>
}) {
  const [downloading, setDownloading] = useState(false)
  const [periodYear, periodMonth] = payslip.payrollPeriodId.split("-").map(Number)
  const periodLabel = `${MONTH_NAMES[(periodMonth || 1) - 1]} ${periodYear}`

  const allowances = (() => { try { return JSON.parse(payslip.allowances || "{}") } catch { return {} } })()
  const deductions  = (() => { try { return JSON.parse(payslip.deductions  || "{}") } catch { return {} } })()
  const totalDeductions = (deductions.pf || 0) + (deductions.esi || 0) + (deductions.tds || 0)
  const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Salary Slip — {periodLabel}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ml-2 ${STATUS_STYLES[payslip.status] || "bg-gray-100 text-gray-800"}`}>
              {payslip.status}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Company Header */}
        <div className="bg-slate-800 text-white rounded-lg p-4 text-center">
          <p className="font-bold text-lg">{company?.name || "Company"}</p>
          {(company?.address || company?.city) && (
            <p className="text-sm text-slate-300">{[company.address, company.city, company.state].filter(Boolean).join(", ")}</p>
          )}
          <p className="text-sm font-medium mt-1 text-yellow-300">SALARY SLIP — {periodLabel.toUpperCase()}</p>
        </div>

        {/* Employee Details */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-sm border rounded-lg p-4 bg-gray-50">
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Employee</span><span className="font-medium">{payslip.employee?.firstName} {payslip.employee?.lastName}</span></div>
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Emp ID</span><span className="font-mono">{payslip.employee?.employeeId || "—"}</span></div>
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Designation</span><span>{payslip.employee?.designation || "—"}</span></div>
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Department</span><span>{payslip.employee?.department || "—"}</span></div>
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Working Days</span><span>{payslip.workingDays ?? 26}</span></div>
          <div className="flex gap-2"><span className="text-muted-foreground w-28">Present Days</span><span>{payslip.presentDays ?? 26}</span></div>
        </div>

        {/* Earnings & Deductions */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Earnings</p>
            <div className="space-y-1.5 text-sm">
              {[
                ["Basic Salary",  payslip.basicSalary],
                ["HRA",           allowances.hra       || 0],
                ["Conveyance",    allowances.conveyance || 0],
                ["Medical",       allowances.medical   || 0],
                ["Bonus",         allowances.bonus     || 0],
              ].map(([label, val]) => (
                <div key={label as string} className="flex justify-between">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-medium">{fmt(val as number)}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between font-semibold text-green-700">
                <span>Gross Salary</span><span>{fmt(payslip.grossSalary)}</span>
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Deductions</p>
            <div className="space-y-1.5 text-sm">
              {[
                ["Provident Fund (PF)", deductions.pf  || 0],
                ["ESI",                 deductions.esi || 0],
                ["TDS",                 deductions.tds || 0],
              ].map(([label, val]) => (
                <div key={label as string} className="flex justify-between">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-medium text-red-600">-{fmt(val as number)}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between font-semibold text-red-600">
                <span>Total Deductions</span><span>-{fmt(totalDeductions)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Net Salary */}
        <div className="bg-slate-800 text-white rounded-lg p-4 flex items-center justify-between">
          <span className="font-semibold text-base">NET SALARY PAYABLE</span>
          <span className="text-2xl font-bold text-yellow-300">{fmt(payslip.netSalary)}</span>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={async () => { setDownloading(true); await onDownload(); setDownloading(false) }} disabled={downloading}>
            {downloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

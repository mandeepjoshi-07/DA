"use client"

import { useState, useEffect, useCallback } from "react"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "sonner"
import { Loader2, Download, Eye, FileText, IndianRupee } from "lucide-react"
import WorkerNav from "../components/worker-nav"
import api from "@/lib/axios"
import type { PayslipData, CompanyData } from "@/lib/utils/payslip-pdf"

interface Payslip {
  id: string
  payrollPeriodId: string
  basicSalary: number
  grossSalary: number
  netSalary: number
  workingDays?: number
  presentDays?: number
  leaveDays?: number
  allowances?: string | null
  deductions?: string | null
  status: string
  generatedAt?: string | null
  paidAt?: string | null
}

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
]

function periodLabel(id: string) {
  const [year, month] = id.split("-").map(Number)
  return `${MONTH_NAMES[(month || 1) - 1]} ${year}`
}

function fmt(n: number) {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
}

const STATUS_COLORS: Record<string, string> = {
  paid:      "bg-green-100 text-green-800",
  generated: "bg-blue-100 text-blue-800",
  pending:   "bg-yellow-100 text-yellow-800",
}

// ── Payslip View Dialog ───────────────────────────────────────────────────────
function PayslipViewDialog({
  payslip,
  company,
  employee,
  onClose,
  onDownload,
  downloading,
}: {
  payslip: Payslip
  company: CompanyData | null
  employee: any
  onClose: () => void
  onDownload: () => void
  downloading: boolean
}) {
  const allowances = (() => { try { return JSON.parse(payslip.allowances || "{}") } catch { return {} } })()
  const deductions  = (() => { try { return JSON.parse(payslip.deductions  || "{}") } catch { return {} } })()
  const totalDeductions = (deductions.pf || 0) + (deductions.esi || 0) + (deductions.tds || 0)

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Salary Slip — {periodLabel(payslip.payrollPeriodId)}</span>
            <Button size="sm" onClick={onDownload} disabled={downloading} className="ml-4">
              {downloading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
              Download PDF
            </Button>
          </DialogTitle>
        </DialogHeader>

        {/* Company Header */}
        <div className="rounded-lg bg-[#1e3a5f] text-white p-4 flex justify-between items-start">
          <div>
            <div className="font-bold text-lg">{company?.name || "Company"}</div>
            {company?.address && (
              <div className="text-sm text-blue-200 mt-1">
                {[company.address, company.city, company.state].filter(Boolean).join(", ")}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="font-bold text-sm">SALARY SLIP</div>
            <div className="text-blue-200 text-xs mt-1">{periodLabel(payslip.payrollPeriodId)}</div>
            <Badge className={`mt-1 text-xs ${STATUS_COLORS[payslip.status] || "bg-gray-100 text-gray-800"}`}>
              {payslip.status.toUpperCase()}
            </Badge>
          </div>
        </div>

        {/* Employee Details */}
        <div className="bg-gray-50 rounded-lg p-4 grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
          <div><span className="font-medium text-gray-500">Employee Name:</span> <span className="ml-2">{employee?.firstName} {employee?.lastName}</span></div>
          <div><span className="font-medium text-gray-500">Department:</span> <span className="ml-2">{employee?.department || "—"}</span></div>
          <div><span className="font-medium text-gray-500">Employee ID:</span> <span className="ml-2">{employee?.employeeId || "—"}</span></div>
          <div><span className="font-medium text-gray-500">Email:</span> <span className="ml-2">{employee?.email || "—"}</span></div>
          <div><span className="font-medium text-gray-500">Designation:</span> <span className="ml-2">{employee?.designation || "—"}</span></div>
          <div><span className="font-medium text-gray-500">Working Days:</span> <span className="ml-2">{payslip.workingDays ?? 26}</span></div>
        </div>

        {/* Earnings & Deductions */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-semibold text-gray-700 mb-2">Earnings</div>
            <div className="space-y-1">
              {[
                ["Basic Salary", payslip.basicSalary],
                ["HRA", allowances.hra || 0],
                ["Conveyance", allowances.conveyance || 0],
                ["Medical", allowances.medical || 0],
                ["Bonus", allowances.bonus || 0],
              ].map(([label, val]) => (
                <div key={label as string} className="flex justify-between">
                  <span className="text-gray-600">{label}</span>
                  <span>{fmt(val as number)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="font-semibold text-gray-700 mb-2">Deductions</div>
            <div className="space-y-1">
              {[
                ["Provident Fund (PF)", deductions.pf || 0],
                ["ESI", deductions.esi || 0],
                ["TDS", deductions.tds || 0],
              ].map(([label, val]) => (
                <div key={label as string} className="flex justify-between">
                  <span className="text-gray-600">{label}</span>
                  <span>{fmt(val as number)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Separator />

        {/* Summary */}
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="font-medium">Gross Salary</span>
            <span>{fmt(payslip.grossSalary)}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium">Total Deductions</span>
            <span>- {fmt(totalDeductions)}</span>
          </div>
          <div className="flex justify-between items-center bg-[#1e3a5f] text-white rounded-lg px-4 py-3 mt-2">
            <span className="font-bold text-base">NET SALARY PAYABLE</span>
            <span className="font-bold text-base">{fmt(payslip.netSalary)}</span>
          </div>
        </div>

        <p className="text-xs text-gray-400 text-center">
          This is a computer-generated salary slip and does not require a signature.
        </p>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function WorkerPayslipsPage() {
  const router = useRouter()
  const { preferences } = usePreferences()
  const [user, setUser]             = useState<any>(null)
  const [loading, setLoading]       = useState(true)
  const [payslips, setPayslips]     = useState<Payslip[]>([])
  const [company, setCompany]       = useState<CompanyData | null>(null)
  const [viewPayslip, setViewPayslip] = useState<Payslip | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    try {
      const workerRes = await api.get("/api/workers/me")
      if (!workerRes.data?.success) { router.push("/workers/login"); return }
      setUser(workerRes.data.data)

      const res = await api.get("/api/workers/payslips")
      if (res.data?.success) {
        setPayslips(res.data.data.payslips || [])
        setCompany(res.data.data.company || null)
      }
    } catch {
      router.push("/workers/login")
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { fetchData() }, [fetchData])

  const handleDownload = async (payslip: Payslip) => {
    setDownloadingId(payslip.id)
    try {
      const { downloadPayslipPDF } = await import("@/lib/utils/payslip-pdf")
      const payslipData: PayslipData = {
        ...payslip,
        employee: {
          firstName:   user?.firstName || "",
          lastName:    user?.lastName  || "",
          employeeId:  user?.employeeId || null,
          designation: user?.designation || null,
          department:  user?.department || null,
          email:       user?.email || null,
        },
      }
      await downloadPayslipPDF(payslipData, company, preferences.dateFormat)
    } catch {
      toast.error("Failed to generate PDF")
    } finally {
      setDownloadingId(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  // Summary stats
  const latest = payslips[0]
  const totalPaid = payslips.filter(p => p.status === "paid").reduce((s, p) => s + p.netSalary, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={() => router.push("/workers/login")} />

      <div className="lg:pl-64 pt-16">
        <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Salary Slips</h1>
            <p className="text-gray-500 text-sm mt-1">View and download your salary slips</p>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <FileText className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Payslips</p>
                  <p className="text-xl font-bold text-gray-900">{payslips.length}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <IndianRupee className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Latest Net Salary</p>
                  <p className="text-xl font-bold text-gray-900">
                    {latest ? fmt(latest.netSalary) : "—"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <IndianRupee className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Paid (All Time)</p>
                  <p className="text-xl font-bold text-gray-900">{fmt(totalPaid)}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Payslips Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Salary Slip History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {payslips.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p>No salary slips available yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pay Period</TableHead>
                        <TableHead className="text-right">Basic Salary</TableHead>
                        <TableHead className="text-right">Gross Salary</TableHead>
                        <TableHead className="text-right">Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-center">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payslips.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{periodLabel(p.payrollPeriodId)}</TableCell>
                          <TableCell className="text-right">{fmt(p.basicSalary)}</TableCell>
                          <TableCell className="text-right">{fmt(p.grossSalary)}</TableCell>
                          <TableCell className="text-right font-semibold">{fmt(p.netSalary)}</TableCell>
                          <TableCell>
                            <Badge className={STATUS_COLORS[p.status] || "bg-gray-100 text-gray-800"}>
                              {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setViewPayslip(p)}
                                title="View"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDownload(p)}
                                disabled={downloadingId === p.id}
                                title="Download PDF"
                              >
                                {downloadingId === p.id
                                  ? <Loader2 className="h-4 w-4 animate-spin" />
                                  : <Download className="h-4 w-4" />
                                }
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Payslip View Dialog */}
      {viewPayslip && (
        <PayslipViewDialog
          payslip={viewPayslip}
          company={company}
          employee={user}
          onClose={() => setViewPayslip(null)}
          onDownload={() => handleDownload(viewPayslip)}
          downloading={downloadingId === viewPayslip.id}
        />
      )}
    </div>
  )
}

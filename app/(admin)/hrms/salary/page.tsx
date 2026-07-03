"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Loader2, Plus, Edit, History, DollarSign, TrendingUp } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { useFormatting } from "@/lib/hooks/use-formatting"
import { DatePicker } from "@/components/ui/date-picker"

interface SalaryStructure {
  id: string
  userId: string
  basic: number
  hra: number
  conveyance: number
  medical: number
  bonus: number
  pfDeduction: number
  esiDeduction: number
  tdsDeduction: number
  effectiveFrom: string
  isActive: boolean
  createdAt: string
  user: { id: string; employeeId: string | null; firstName: string; lastName: string; designation: string | null }
}

const EMPTY_FORM = {
  userId: "", basic: "", hra: "", conveyance: "", medical: "", bonus: "",
  pfDeduction: "", esiDeduction: "", tdsDeduction: "", effectiveFrom: "",
}

export default function SalaryPage() {
  const { user } = useAuth()
  const { subscription } = useSubscription()
  const { formatDate } = useFormatting()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const [structures, setStructures] = useState<SalaryStructure[]>([])
  const [employees, setEmployees]   = useState<any[]>([])
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [historyData, setHistoryData] = useState<SalaryStructure[]>([])
  const [historyName, setHistoryName] = useState("")
  const [form, setForm]             = useState(EMPTY_FORM)
  const [search, setSearch]         = useState("")

  const isAdmin = ["admin", "hr_admin", "payroll_admin", "super_admin"].includes(user?.role || "")

  const fetchStructures = async () => {
    try {
      setLoading(true)
      // Non-admins: fetch only own salary
      const url = isAdmin ? "/api/hrms/salary-structures" : `/api/hrms/salary-structures?userId=${user?.id}`
      const res  = await fetch(url)
      const data = await res.json()
      if (data.success) setStructures(data.data)
    } catch { toast.error("Failed to load salary structures") }
    finally { setLoading(false) }
  }

  useEffect(() => {
    fetchStructures()
    fetch("/api/hrms/employees?limit=500")
      .then(r => r.json())
      .then(d => { if (d.success) setEmployees(d.data) })
  }, [])

  const openAdd = () => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    setForm({ ...EMPTY_FORM, effectiveFrom: new Date().toISOString().split("T")[0] })
    setShowDialog(true)
  }

  const openEdit = (s: SalaryStructure) => {
    if (!isSubscriptionActive(subscription)) { setIsPlanWarningOpen(true); return }
    setForm({
      userId:       s.userId,
      basic:        String(s.basic),
      hra:          String(s.hra),
      conveyance:   String(s.conveyance),
      medical:      String(s.medical),
      bonus:        String(s.bonus),
      pfDeduction:  String(s.pfDeduction),
      esiDeduction: String(s.esiDeduction),
      tdsDeduction: String(s.tdsDeduction),
      effectiveFrom: new Date().toISOString().split("T")[0],
    })
    setShowDialog(true)
  }

  const openHistory = async (emp: SalaryStructure) => {
    setHistoryName(`${emp.user.firstName} ${emp.user.lastName}`)
    const res  = await fetch(`/api/hrms/salary-structures?userId=${emp.userId}`)
    const data = await res.json()
    if (data.success) setHistoryData(data.data)
    setShowHistory(true)
  }

  const handleSave = async () => {
    if (!form.userId || !form.basic || !form.effectiveFrom) {
      toast.error("Employee, basic salary and effective date are required")
      return
    }
    try {
      setSaving(true)
      const res  = await fetch("/api/hrms/salary-structures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId:       form.userId,
          effectiveFrom: form.effectiveFrom,
          basic:        parseFloat(form.basic)        || 0,
          hra:          parseFloat(form.hra)          || 0,
          conveyance:   parseFloat(form.conveyance)   || 0,
          medical:      parseFloat(form.medical)      || 0,
          bonus:        parseFloat(form.bonus)        || 0,
          pfDeduction:  parseFloat(form.pfDeduction)  || 0,
          esiDeduction: parseFloat(form.esiDeduction) || 0,
          tdsDeduction: parseFloat(form.tdsDeduction) || 0,
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success("Salary structure saved")
        setShowDialog(false)
        fetchStructures()
      } else { toast.error(data.error || "Failed to save") }
    } catch { toast.error("Something went wrong") }
    finally { setSaving(false) }
  }

  // Only show active structures, one per employee
  const activeStructures = structures.filter(s => s.isActive && s.user !== null)
  const filtered = activeStructures.filter(s => {
    if (!s.user) return false
    const name = `${s.user.firstName} ${s.user.lastName}`.toLowerCase()
    return name.includes(search.toLowerCase()) || s.user.employeeId?.includes(search)
  })

  const totalCTC = filtered.reduce((sum, s) => {
    return sum + s.basic + s.hra + s.conveyance + s.medical + s.bonus
  }, 0)

  const f = (n: number) => `₹${Number(n).toLocaleString("en-IN")}`

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Salary Structures</h1>
            <PageInfoTooltip pageKey="hrms" />
          </div>
          <p className="text-muted-foreground text-sm">
            {isAdmin ? "Manage employee CTC and salary components" : "Your salary breakdown"}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4 mr-2" />Set Salary
          </Button>
        )}
      </div>

      {/* Summary — admin only */}
      {isAdmin && (
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><DollarSign className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-2xl font-bold">{filtered.length}</p><p className="text-xs text-muted-foreground">Employees with Salary</p></div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><TrendingUp className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-2xl font-bold">{f(totalCTC)}</p><p className="text-xs text-muted-foreground">Total Monthly CTC</p></div>
          </div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg"><DollarSign className="h-5 w-5 text-purple-600" /></div>
            <div>
              <p className="text-2xl font-bold">{filtered.length > 0 ? f(Math.round(totalCTC / filtered.length)) : "₹0"}</p>
              <p className="text-xs text-muted-foreground">Avg CTC / Employee</p>
            </div>
          </div>
        </CardContent></Card>
      </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          {isAdmin && (
          <div className="flex items-center gap-3">
            <Input placeholder="Search employee..." className="max-w-xs" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No salary structures found</p>
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="text-right">Basic</TableHead>
                  <TableHead className="text-right">HRA</TableHead>
                  <TableHead className="text-right">Other Allow.</TableHead>
                  <TableHead className="text-right">Gross CTC</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Effective From</TableHead>
                  {isAdmin && <TableHead className="w-20">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(s => {
                  const gross = s.basic + s.hra + s.conveyance + s.medical + s.bonus
                  const ded   = s.pfDeduction + s.esiDeduction + s.tdsDeduction
                  const net   = gross - ded
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <p className="font-medium text-sm">{s.user.firstName} {s.user.lastName}</p>
                        <p className="text-xs text-muted-foreground">{s.user.employeeId || ""} {s.user.designation ? `· ${s.user.designation}` : ""}</p>
                      </TableCell>
                      <TableCell className="text-right text-sm">{f(s.basic)}</TableCell>
                      <TableCell className="text-right text-sm">{f(s.hra)}</TableCell>
                      <TableCell className="text-right text-sm">{f(s.conveyance + s.medical + s.bonus)}</TableCell>
                      <TableCell className="text-right text-sm font-semibold">{f(gross)}</TableCell>
                      <TableCell className="text-right text-sm text-red-600">-{f(ded)}</TableCell>
                      <TableCell className="text-right text-sm font-bold text-green-700">{f(net)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(s.effectiveFrom)}</TableCell>
                      {isAdmin && (
                        <TableCell>
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(s)} title="Revise salary">
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openHistory(s)} title="Revision history">
                              <History className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Set/Edit Salary Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Set Salary Structure</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Employee *</Label>
              <Select value={form.userId} onValueChange={v => setForm({ ...form, userId: v })}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => (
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
                value={form.effectiveFrom ? new Date(form.effectiveFrom + "T12:00:00") : undefined}
                onChange={(d) => setForm({ ...form, effectiveFrom: d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "" })}
              />
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Earnings</p>
            <div className="grid grid-cols-2 gap-3">
              {(["basic","hra","conveyance","medical","bonus"] as const).map(k => (
                <div key={k} className="space-y-1">
                  <Label className="capitalize">{k}</Label>
                  <Input type="number" placeholder="0" value={(form as any)[k]}
                    onChange={e => setForm({ ...form, [k]: e.target.value })} />
                </div>
              ))}
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Deductions</p>
            <div className="grid grid-cols-2 gap-3">
              {(["pfDeduction","esiDeduction","tdsDeduction"] as const).map(k => (
                <div key={k} className="space-y-1">
                  <Label>{k === "pfDeduction" ? "PF" : k === "esiDeduction" ? "ESI" : "TDS"}</Label>
                  <Input type="number" placeholder="0" value={(form as any)[k]}
                    onChange={e => setForm({ ...form, [k]: e.target.value })} />
                </div>
              ))}
            </div>
            {/* Live CTC preview */}
            {form.basic && (
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross CTC</span>
                  <span className="font-semibold">{f(["basic","hra","conveyance","medical","bonus"].reduce((s,k) => s + (parseFloat((form as any)[k]) || 0), 0))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Deductions</span>
                  <span className="text-red-600">-{f(["pfDeduction","esiDeduction","tdsDeduction"].reduce((s,k) => s + (parseFloat((form as any)[k]) || 0), 0))}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-1">
                  <span>Net Take Home</span>
                  <span className="text-green-700">{f(
                    ["basic","hra","conveyance","medical","bonus"].reduce((s,k) => s + (parseFloat((form as any)[k]) || 0), 0) -
                    ["pfDeduction","esiDeduction","tdsDeduction"].reduce((s,k) => s + (parseFloat((form as any)[k]) || 0), 0)
                  )}</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Save Structure
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revision History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Salary Revision History — {historyName}</DialogTitle></DialogHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Effective From</TableHead>
                <TableHead className="text-right">Basic</TableHead>
                <TableHead className="text-right">Gross CTC</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {historyData.map((s, i) => {
                const gross = s.basic + s.hra + s.conveyance + s.medical + s.bonus
                const ded   = s.pfDeduction + s.esiDeduction + s.tdsDeduction
                const prev  = historyData[i + 1]
                const prevGross = prev ? prev.basic + prev.hra + prev.conveyance + prev.medical + prev.bonus : null
                const diff  = prevGross !== null ? gross - prevGross : null
                return (
                  <TableRow key={s.id}>
                    <TableCell className="text-sm">{formatDate(s.effectiveFrom)}</TableCell>
                    <TableCell className="text-right text-sm">{f(s.basic)}</TableCell>
                    <TableCell className="text-right text-sm">
                      {f(gross)}
                      {diff !== null && (
                        <span className={`ml-2 text-xs ${diff > 0 ? "text-green-600" : "text-red-600"}`}>
                          {diff > 0 ? "+" : ""}{f(diff)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-sm font-semibold text-green-700">{f(gross - ded)}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${s.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                        {s.isActive ? "Active" : "Superseded"}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog open={isPlanWarningOpen} onOpenChange={setIsPlanWarningOpen} action="manage salary structures" />
    </div>
  )
}

'use client'

import React from 'react'
import { PageInfoTooltip } from '@/components/page-info-tooltip'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, Clock, CheckCircle2, TrendingUp, Users, FileText, Bell, IndianRupee, Calendar, Receipt } from 'lucide-react'
import api from '@/lib/axios'
import { useAuth } from '@/contexts/AuthContext'
import { AmcInvoiceDialog } from '@/components/amc/amc-invoice-dialog'
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { usePreferences } from '@/lib/contexts/preferences-context'

interface AssignedUser { id: string; firstName: string; lastName: string }

interface AmcRecord {
  id: string; contractNo: string; clientId: string | null
  amount: number | null; amcType: string | null
  startDate: string; endDate: string
  contactPerson: string | null; contactPhone: string | null; contactEmail: string | null
  q1ServicingDate: string | null; q1Status: string | null; q1Billing: string | null
  q1AssignedUser?: AssignedUser | null
  q2ServicingDate: string | null; q2Status: string | null; q2Billing: string | null
  q2AssignedUser?: AssignedUser | null
  q3ServicingDate: string | null; q3Status: string | null; q3Billing: string | null
  q3AssignedUser?: AssignedUser | null
  q4ServicingDate: string | null; q4Status: string | null; q4Billing: string | null
  q4AssignedUser?: AssignedUser | null
  client: { id: string; name: string; phone: string | null } | null
}

const QUARTERS = ['q1', 'q2', 'q3', 'q4'] as const
const Q_LABELS: Record<string, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }
const Q_CARD_STYLES = [
  { borderColor: 'border-l-sky-400',     bgClass: 'bg-sky-50     dark:bg-sky-500/10'     },  // Q1 sky
  { borderColor: 'border-l-emerald-500', bgClass: 'bg-emerald-50 dark:bg-emerald-500/10' },  // Q2 emerald
  { borderColor: 'border-l-amber-400',   bgClass: 'bg-amber-50   dark:bg-amber-500/10'   },  // Q3 amber
  { borderColor: 'border-l-rose-400',    bgClass: 'bg-rose-50    dark:bg-rose-500/10'    },  // Q4 rose
]


function diffDays(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const today = new Date(); today.setHours(0,0,0,0)
  const d = new Date(dateStr); d.setHours(0,0,0,0)
  return Math.ceil((d.getTime() - today.getTime()) / 86400000)
}

function dueLabel(diff: number): string {
  if (diff < 0) return `${Math.abs(diff)} day${Math.abs(diff) > 1 ? 's' : ''} overdue`
  if (diff === 0) return 'Due today'
  return `In ${diff} day${diff > 1 ? 's' : ''}`
}

export default function AmcDashboard() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)
  const { user } = useAuth()
  const isAdminRole = ['super_admin', 'superAdmin', 'admin', 'owner'].includes((user as any)?.role || '')
  const [amcs, setAmcs] = React.useState<AmcRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState('')
  const [invoiceDialog, setInvoiceDialog] = React.useState<{ open: boolean; amc: AmcRecord | null }>({ open: false, amc: null })

  React.useEffect(() => {
    api.get('/api/amc').then(r => { if (r.data.success) setAmcs(r.data.data) }).finally(() => setLoading(false))
  }, [])

  const filtered = React.useMemo(() => {
    const t = search.trim().toLowerCase()
    if (!t) return amcs
    return amcs.filter(a =>
      (a.client?.name || '').toLowerCase().includes(t) ||
      a.contractNo.toLowerCase().includes(t) ||
      (a.contactPerson || '').toLowerCase().includes(t)
    )
  }, [amcs, search])

  // KPIs
  const totalValue = amcs.reduce((s, a) => s + (a.amount ? Number(a.amount) : 0), 0)
  const today = new Date(); today.setHours(0,0,0,0)

  const upcomingItems = filtered.flatMap(amc =>
    QUARTERS.flatMap(q => {
      const svc = (amc as any)[`${q}ServicingDate`]
      const status = (amc as any)[`${q}Status`]
      const au = (amc as any)[`${q}AssignedUser`]
      if (!svc || status === 'done') return []
      const diff = diffDays(svc)
      if (diff === null || diff > 60) return []
      return [{ amc, q, svc, diff, au, billing: (amc as any)[`${q}Billing`] }]
    })
  ).sort((a, b) => a.diff - b.diff)

  // Alerts
  const expiredAmcs   = filtered.filter(a => new Date(a.endDate) < today)
  const endingSoon    = filtered.filter(a => {
    const d = new Date(a.endDate); const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000)
    return diff >= 0 && diff <= 45
  })
  const missingContact = filtered.filter(a => !a.contactPerson && !a.contactPhone && !a.contactEmail)
  const billingFollowUp = filtered.filter(a =>
    QUARTERS.some(q => {
      const b = (amc: AmcRecord) => (amc as any)[`${q}Billing`]
      return b(a) && /follow.?up|pending/i.test(b(a) || '')
    })
  )
  const overdueQuarters = filtered.flatMap(amc =>
    QUARTERS.flatMap(q => {
      const svc = (amc as any)[`${q}ServicingDate`]
      const status = (amc as any)[`${q}Status`]
      if (!svc || status === 'done') return []
      const diff = diffDays(svc)
      if (diff === null || diff >= 0) return []
      return [{ amc, q, svc, daysOverdue: Math.abs(diff) }]
    })
  ).sort((a, b) => b.daysOverdue - a.daysOverdue)
  const alertCount = overdueQuarters.length + expiredAmcs.length + endingSoon.length + missingContact.length + billingFollowUp.length

  const activeAmcs = filtered.filter(a => new Date(a.startDate) <= today && new Date(a.endDate) >= today)

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  )

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">AMC Service Dashboard</h1>
            <PageInfoTooltip pageKey="amc" />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Annual Maintenance Contract — service, billing & renewal control
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 w-60"
              placeholder="Search customer / contact"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {isAdminRole && (
            <Link href="/amc/register">
              <Button variant="outline" size="sm">AMC Register</Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className={isAdminRole ? 'grid grid-cols-2 md:grid-cols-4 gap-4' : 'grid grid-cols-2 md:grid-cols-3 gap-4'}>
        {[
          { icon: FileText, label: 'Total AMCs', value: filtered.length, sub: `${activeAmcs.length} active`, color: 'text-teal-600' },
          ...(isAdminRole ? [{ icon: IndianRupee, label: 'Total Value', value: `₹${(totalValue/100000).toFixed(2)}L`, sub: 'Contract value', color: 'text-blue-600' }] : []),
          { icon: Clock, label: 'Upcoming (60d)', value: upcomingItems.filter(i => i.diff >= 0).length, sub: `${upcomingItems.filter(i => i.diff < 0).length} overdue`, color: 'text-amber-600' },
          { icon: Bell, label: 'Alerts', value: alertCount, sub: `${overdueQuarters.length} overdue · ${expiredAmcs.length} expired`, color: 'text-red-600' },
        ].map(({ icon: Icon, label, value, sub, color }) => (
          <div key={label} className="bg-card border rounded-lg p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-muted-foreground">{label}</span>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Main grid: Upcoming + Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-3" style={{ gap: '20px' }}>
        {/* Upcoming Service */}
        <div className="md:col-span-2 bg-card border rounded-lg p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-semibold">Upcoming Service</h2>
            <Link href="/amc/upcoming" className="text-xs text-teal-600 hover:underline">View all →</Link>
          </div>
          <p className="text-xs text-muted-foreground mb-4">Sorted by nearest servicing date</p>
          {upcomingItems.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No upcoming service in next 60 days</p>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[380px]">
              <thead>
                <tr className="border-b">
                  <th className="text-left pb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Customer</th>
                  <th className="text-left pb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Qtr</th>
                  <th className="text-left pb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Due</th>
                  <th className="text-left pb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Assigned</th>
                </tr>
              </thead>
              <tbody>
                {upcomingItems.slice(0, 8).map(({ amc, q, svc, diff, au }) => (
                  <tr key={`${amc.id}_${q}`} className="border-b border-muted/40 hover:bg-muted/20">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{amc.client?.name || amc.contractNo}</p>
                      <p className="text-xs text-muted-foreground">{amc.contractNo}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="outline" className={`text-xs font-bold ${q === 'q1' ? 'border-sky-400 text-sky-600 dark:text-sky-400' : q === 'q2' ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400' : q === 'q3' ? 'border-amber-400 text-amber-600 dark:text-amber-400' : 'border-rose-400 text-red-600 dark:text-red-400'}`}>
                        {Q_LABELS[q]}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`text-xs font-semibold ${diff < 0 ? 'text-red-600' : diff <= 7 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                        {dueLabel(diff)}
                      </span>
                      <p className="text-xs text-muted-foreground">{fmt(svc)}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                      {au ? `${au.firstName} ${au.lastName}` : <span className="italic opacity-50">Not assigned</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {/* Alerts */}
        <div className="bg-card border rounded-lg p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-semibold">Alerts</h2>
            <Link href="/amc/alerts" className="text-xs text-teal-600 hover:underline">View all →</Link>
          </div>
          <p className="text-xs text-muted-foreground mb-4">Operational issues requiring attention</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {overdueQuarters.map(({ amc, q, svc, daysOverdue }) => (
              <div key={`${amc.id}_${q}`} className="flex items-start gap-3 border rounded-lg p-3 bg-red-50 border-red-200 dark:bg-red-500/10 dark:border-red-500/30">
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-700 text-white shrink-0 mt-0.5">High</span>
                <div>
                  <p className="text-sm font-semibold">{Q_LABELS[q]} Overdue — {amc.client?.name || amc.contractNo}</p>
                  <p className="text-xs text-muted-foreground">{daysOverdue} day{daysOverdue !== 1 ? 's' : ''} overdue · was due {fmt(svc)}</p>
                </div>
              </div>
            ))}
            {expiredAmcs.map(a => (
              <div key={a.id} className="flex items-start gap-3 border rounded-lg p-3 bg-red-50 border-red-200 dark:bg-red-500/10 dark:border-red-500/30">
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-600 text-white shrink-0 mt-0.5">High</span>
                <div>
                  <p className="text-sm font-semibold">AMC Expired — {a.client?.name || a.contractNo}</p>
                  <p className="text-xs text-muted-foreground">Ended {fmt(a.endDate)}</p>
                </div>
              </div>
            ))}
            {endingSoon.map(a => {
              const diff = Math.ceil((new Date(a.endDate).getTime() - today.getTime()) / 86400000)
              return (
                <div key={a.id} className="flex items-start gap-3 border rounded-lg p-3 bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30">
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-500 text-white shrink-0 mt-0.5">Med</span>
                  <div>
                    <p className="text-sm font-semibold">Ending soon — {a.client?.name || a.contractNo}</p>
                    <p className="text-xs text-muted-foreground">Ends {fmt(a.endDate)} ({diff} days)</p>
                  </div>
                </div>
              )
            })}
            {missingContact.map(a => (
              <div key={a.id} className="flex items-start gap-3 border rounded-lg p-3 bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30">
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-500 text-white shrink-0 mt-0.5">Med</span>
                <div>
                  <p className="text-sm font-semibold">Missing contact — {a.client?.name || a.contractNo}</p>
                  <p className="text-xs text-muted-foreground">No contact person or email on record</p>
                </div>
              </div>
            ))}
            {billingFollowUp.map(a => (
              <div key={a.id} className="flex items-start gap-3 border rounded-lg p-3 bg-blue-50 border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/30">
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-blue-600 text-white shrink-0 mt-0.5">Info</span>
                <div>
                  <p className="text-sm font-semibold">Billing follow-up — {a.client?.name || a.contractNo}</p>
                  <p className="text-xs text-muted-foreground">Review billing status for pending quarters</p>
                </div>
              </div>
            ))}
            {alertCount === 0 && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-4 justify-center">
                <CheckCircle2 className="h-4 w-4 text-green-500" /> All clear — no alerts
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Q1–Q4 Service Calendar */}
      <div className="bg-card border rounded-lg p-5">
        <h2 className="text-lg font-semibold mb-1">Service Calendar</h2>
        <p className="text-xs text-muted-foreground mb-4">Each AMC is divided into 4 quarterly service windows</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {QUARTERS.map((q, i) => {
            const items = filtered.flatMap(amc => {
              const svc = (amc as any)[`${q}ServicingDate`]
              const status = (amc as any)[`${q}Status`]
              if (!svc) return []
              const diff = diffDays(svc)
              return [{ amc, svc, diff, status }]
            }).sort((a, b) => (a.diff ?? 999) - (b.diff ?? 999))

            const doneCount = items.filter(i => i.status === 'done').length
            const overdueCount = items.filter(i => i.status !== 'done' && (i.diff ?? 0) < 0).length
            const upCount = items.filter(i => i.status !== 'done' && (i.diff ?? 0) >= 0).length

            return (
              <div key={q} className={`rounded-lg p-4 border-l-8 ${Q_CARD_STYLES[i].borderColor} ${Q_CARD_STYLES[i].bgClass}`}>
                <p className="text-xl font-bold mb-1">{Q_LABELS[q]}</p>
                <p className="text-xs text-muted-foreground mb-3">{['Start service window', 'Near due review', 'Mid-cycle check', 'Renewal handoff'][i]}</p>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-medium">{items.length}</span></div>
                  <div className="flex justify-between"><span className="text-green-600 dark:text-green-400">Done</span><span className="font-medium text-green-600 dark:text-green-400">{doneCount}</span></div>
                  <div className="flex justify-between"><span className="text-amber-600 dark:text-amber-400">Upcoming</span><span className="font-medium text-amber-600 dark:text-amber-400">{upCount}</span></div>
                  {overdueCount > 0 && <div className="flex justify-between"><span className="text-red-600 dark:text-red-400">Overdue</span><span className="font-medium text-red-600 dark:text-red-400">{overdueCount}</span></div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* AMC Register preview */}
      <div className="bg-card border rounded-lg p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-semibold">AMC Register</h2>
          {isAdminRole && (
            <Link href="/amc/register">
              <Button size="sm" variant="outline">Manage →</Button>
            </Link>
          )}
        </div>
        <p className="text-xs text-muted-foreground mb-4">Overview of all contracts</p>
        <ScrollableTable>
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="border-b">
                {['#', 'Customer', 'Type', 'Period', 'Contact', 'Status', ''].map(h => (
                  <th key={h} className="text-left pb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 10).map((amc, idx) => {
                const isActive = new Date(amc.startDate) <= today && new Date(amc.endDate) >= today
                const isExpired = new Date(amc.endDate) < today
                return (
                  <tr key={amc.id} className={`border-b border-muted/40 ${idx % 2 === 1 ? 'bg-muted/20' : ''} hover:bg-muted/30`}>
                    <td className="py-2.5 pr-4 text-muted-foreground text-xs">{idx + 1}</td>
                    <td className="py-2.5 pr-4 font-semibold">{amc.client?.name || amc.contractNo}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                        amc.amcType === 'Comprehensive'
                          ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-400 dark:border-teal-500/30'
                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-muted dark:text-muted-foreground dark:border-border'
                      }`}>
                        {amc.amcType === 'Comprehensive' ? 'Comp.' : 'Non-Comp.'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                      {fmt(amc.startDate)} – {fmt(amc.endDate)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">{amc.contactPerson || <span className="text-muted-foreground italic">Missing</span>}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                        isExpired
                          ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30'
                          : isActive
                          ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-400 dark:border-teal-500/30'
                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-muted dark:text-muted-foreground dark:border-border'
                      }`}>
                        {isExpired ? 'Expired' : isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/15"
                        onClick={() => setInvoiceDialog({ open: true, amc })}
                      >
                        <Receipt className="h-3 w-3" /> Invoice
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollableTable>
      </div>

      {/* AMC Contract Invoice Dialog */}
      {invoiceDialog.open && invoiceDialog.amc && (
        <AmcInvoiceDialog
          open={invoiceDialog.open}
          onClose={() => setInvoiceDialog({ open: false, amc: null })}
          onSuccess={() => setInvoiceDialog({ open: false, amc: null })}
          amc={invoiceDialog.amc as any}
          type="contract"
        />
      )}
    </div>
  )
}

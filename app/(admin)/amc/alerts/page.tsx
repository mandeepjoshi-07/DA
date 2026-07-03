'use client'

import React from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, Clock, User, CheckCircle2, XCircle } from 'lucide-react'
import api from '@/lib/axios'
import { usePreferences } from '@/lib/contexts/preferences-context'

const Q_LABELS: Record<string, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }

const SECTIONS = [
  { key: 'overdue',  label: 'Overdue Servicing',       color: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50',       badge: 'bg-red-700',    icon: AlertCircle },
  { key: 'expired',  label: 'Expired AMCs',             color: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50',       badge: 'bg-red-600',    icon: XCircle },
  { key: 'ending',   label: 'Ending Within 45 Days',    color: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50', badge: 'bg-amber-500', icon: Clock },
  { key: 'missing',  label: 'Missing Contacts',         color: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50', badge: 'bg-amber-500', icon: User },
  { key: 'billing',  label: 'Billing Follow-Ups',       color: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/50',    badge: 'bg-blue-600',  icon: AlertCircle },
]

export default function AlertsPage() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)
  const [amcs, setAmcs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    api.get('/api/amc').then(r => { if (r.data.success) setAmcs(r.data.data) }).finally(() => setLoading(false))
  }, [])

  const today = new Date(); today.setHours(0,0,0,0)

  const overdue = amcs.flatMap(a =>
    ['q1','q2','q3','q4'].flatMap(q => {
      const svc = a[`${q}ServicingDate`]
      const status = a[`${q}Status`]
      if (!svc || status === 'done') return []
      const d = new Date(svc); d.setHours(0,0,0,0)
      const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000)
      if (diff >= 0) return []
      return [{ _amcId: `${a.id}_${q}`, amc: a, q, svc, daysOverdue: Math.abs(diff) }]
    })
  ).sort((a, b) => b.daysOverdue - a.daysOverdue)

  const expired = amcs.filter(a => new Date(a.endDate) < today)
  const ending = amcs.filter(a => {
    const d = new Date(a.endDate); const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000)
    return diff >= 0 && diff <= 45
  })
  const missing = amcs.filter(a => !a.contactPerson && !a.contactPhone && !a.contactEmail)
  const billing = amcs.filter(a =>
    ['q1','q2','q3','q4'].some(q => {
      const b = a[`${q}Billing`]
      return b && /follow.?up|pending/i.test(b)
    })
  )
  const groups = { overdue, expired, ending, missing, billing }
  const totalAlerts = overdue.length + expired.length + ending.length + missing.length + billing.length

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Alerts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{totalAlerts} issue{totalAlerts !== 1 ? 's' : ''} requiring attention</p>
        </div>
        <Link href="/amc" className="text-sm text-teal-600 hover:underline">← Dashboard</Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : totalAlerts === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <CheckCircle2 className="h-10 w-10 mx-auto mb-2 text-green-500 opacity-70" />
          <p className="font-medium">All clear — no alerts</p>
        </div>
      ) : (
        <div className="space-y-6">
          {SECTIONS.map(({ key, label, color, badge, icon: Icon }) => {
            const items: any[] = (groups as any)[key]
            if (items.length === 0) return null
            return (
              <div key={key} className="bg-card border rounded-lg p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <h2 className="font-semibold">{label}</h2>
                  <Badge className={`text-xs ${badge} text-white ml-auto`}>{items.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {key === 'overdue' ? (
                    items.map((item: any) => (
                      <div key={item._amcId} className={`flex items-start gap-3 border rounded-lg p-3 ${color}`}>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-sm">{item.amc.client?.name || item.amc.contractNo}</p>
                            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/30">{Q_LABELS[item.q]}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Servicing was due on {fmt(item.svc)} — {item.daysOverdue} day{item.daysOverdue !== 1 ? 's' : ''} overdue
                          </p>
                          <p className="text-xs text-muted-foreground">{item.amc.contractNo} | Period: {fmt(item.amc.startDate)} – {fmt(item.amc.endDate)}</p>
                        </div>
                        <Link href="/amc/register" className="text-xs text-teal-600 hover:underline shrink-0 mt-0.5">Mark Done →</Link>
                      </div>
                    ))
                  ) : (
                    items.map((a: any) => {
                      const daysLeft = key === 'ending'
                        ? Math.ceil((new Date(a.endDate).getTime() - today.getTime()) / 86400000)
                        : null
                      return (
                        <div key={a.id} className={`flex items-start gap-3 border rounded-lg p-3 ${color}`}>
                          <div className="flex-1">
                            <p className="font-semibold text-sm">{a.client?.name || a.contractNo}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {key === 'expired' && `Expired on ${fmt(a.endDate)}`}
                              {key === 'ending' && `Ends ${fmt(a.endDate)} — ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`}
                              {key === 'missing' && 'No contact person, phone or email recorded'}
                              {key === 'billing' && `Review billing status for pending quarters`}
                            </p>
                            <p className="text-xs text-muted-foreground">{a.contractNo} | Period: {fmt(a.startDate)} – {fmt(a.endDate)}</p>
                          </div>
                          <Link href="/amc/register" className="text-xs text-teal-600 hover:underline shrink-0 mt-0.5">Edit →</Link>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

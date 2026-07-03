'use client'

import React from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Search, Phone, Mail, User, AlertTriangle } from 'lucide-react'
import api from '@/lib/axios'
import { usePreferences } from '@/lib/contexts/preferences-context'

export default function ContactsPage() {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? '—' : formatDate(d)
  const [amcs, setAmcs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState('')
  const [typeFilter, setTypeFilter] = React.useState('all')
  const [statusFilter, setStatusFilter] = React.useState('all')

  React.useEffect(() => {
    api.get('/api/amc?limit=500').then(r => { if (r.data.success) setAmcs(r.data.data) }).finally(() => setLoading(false))
  }, [])

  const filtered = React.useMemo(() => {
    const t = search.trim().toLowerCase()
    const now = new Date()
    return amcs.filter(a => {
      if (typeFilter !== 'all' && a.amcType !== typeFilter) return false
      if (statusFilter !== 'all') {
        const isActive = new Date(a.startDate) <= now && new Date(a.endDate) >= now
        const isExpired = new Date(a.endDate) < now
        if (statusFilter === 'active' && !isActive) return false
        if (statusFilter === 'inactive' && (isActive || isExpired)) return false
        if (statusFilter === 'expired' && !isExpired) return false
      }
      if (!t) return true
      return (
        (a.client?.name || '').toLowerCase().includes(t) ||
        (a.contactPerson || '').toLowerCase().includes(t) ||
        (a.contactPhone || '').toLowerCase().includes(t) ||
        (a.contactEmail || '').toLowerCase().includes(t)
      )
    })
  }, [amcs, search, typeFilter, statusFilter])

  const today = new Date()

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contacts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Customer contact details for all AMC contracts</p>
        </div>
        <Link href="/amc" className="text-sm text-teal-600 hover:underline">← Dashboard</Link>
      </div>

      {/* Search + Filter */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search name, phone, email..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="Comprehensive">Comprehensive</SelectItem>
                <SelectItem value="Non-Comprehensive">Non-Comprehensive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No contacts found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((amc) => {
            const isActive = new Date(amc.startDate) <= today && new Date(amc.endDate) >= today
            const isExpired = new Date(amc.endDate) < today
            const missingContact = !amc.contactPerson && !amc.contactPhone && !amc.contactEmail

            return (
              <Card key={amc.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{amc.client?.name || amc.contractNo}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{amc.contractNo}</p>
                    </div>
                    <Badge
                      className={
                        isExpired
                          ? 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400 border-0 shrink-0'
                          : isActive
                          ? 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400 border-0 shrink-0'
                          : 'bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground border-0 shrink-0'
                      }
                    >
                      {isExpired ? 'Expired' : isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  {missingContact ? (
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-sm bg-amber-50 dark:bg-amber-500/15 rounded-md px-3 py-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>No contact information on record</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 text-sm">
                      {amc.contactPerson && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-medium text-foreground">{amc.contactPerson}</span>
                        </div>
                      )}
                      {amc.contactPhone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <a href={`tel:${amc.contactPhone}`} className="hover:text-teal-600">{amc.contactPhone}</a>
                        </div>
                      )}
                      {amc.contactEmail && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <a href={`mailto:${amc.contactEmail}`} className="hover:text-teal-600 truncate">{amc.contactEmail}</a>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t text-xs text-muted-foreground">
                    <span>{fmt(amc.startDate)} – {fmt(amc.endDate)}</span>
                    <span>{amc.amcType}</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

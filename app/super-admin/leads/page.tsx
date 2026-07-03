"use client"

import { useEffect, useState } from "react"
import api from "@/lib/axios"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

// ─── Calculator Leads (LeadOTP) ───────────────────────────────────────────────
interface Lead {
  id: string
  name: string
  email: string
  phone?: string | null
  verified: boolean
  createdAt: string
}

function CalculatorLeads() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [leads, setLeads] = useState<Lead[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 10
  const totalPages = Math.max(Math.ceil(total / pageSize), 1)

  useEffect(() => {
    const fetch_ = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await api.get("/api/super-admin/leads", { params: { page, pageSize } })
        if (res.data?.success) {
          setLeads(res.data.data.items || [])
          setTotal(res.data.data.total || 0)
        } else {
          setError("Failed to load leads")
        }
      } catch {
        setError("Failed to load leads")
      } finally {
        setLoading(false)
      }
    }
    fetch_()
  }, [page])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Calculator Leads</CardTitle>
            <CardDescription>Leads from the free duct sizing calculator (page {page} of {totalPages})</CardDescription>
          </div>
          <span className="text-sm text-muted-foreground">Total: <strong>{total}</strong></span>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="space-y-2 w-full">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <p className="text-sm text-red-600">{error}</p>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Retry</Button>
          </div>
        ) : leads.length === 0 ? (
          <p className="text-sm text-muted-foreground">No leads captured yet.</p>
        ) : (
          <>
            <div className="space-y-2">
              {leads.map(lead => (
                <div key={lead.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="space-y-1">
                    <div className="font-medium">{lead.name}</div>
                    <div className="text-sm text-muted-foreground">{lead.email}</div>
                    {lead.phone && <div className="text-xs text-muted-foreground">Phone: {lead.phone}</div>}
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div className={lead.verified ? "text-green-600 font-medium" : "text-yellow-600 font-medium"}>
                      {lead.verified ? "Verified" : "Pending"}
                    </div>
                    <div>{new Date(lead.createdAt).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <div>Showing {(page-1)*pageSize+1}–{Math.min(page*pageSize,total)} of {total}</div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page<=1||loading} onClick={() => setPage(p=>p-1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page>=totalPages||loading} onClick={() => setPage(p=>p+1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ─── HVAC Template Leads ──────────────────────────────────────────────────────
interface HvacLead {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string | null
  company?: string | null
  country?: string | null
  hvacRole?: string | null
  downloadedAt?: string | null
  createdAt: string
}

function HvacTemplateLeads() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [leads, setLeads] = useState<HvacLead[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 10
  const totalPages = Math.max(Math.ceil(total / pageSize), 1)

  useEffect(() => {
    const fetch_ = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await api.get("/api/super-admin/hvac-template-leads", { params: { page, pageSize } })
        if (res.data?.success) {
          setLeads(res.data.data.items || [])
          setTotal(res.data.data.total || 0)
        } else {
          setError("Failed to load leads")
        }
      } catch {
        setError("Failed to load leads")
      } finally {
        setLoading(false)
      }
    }
    fetch_()
  }, [page])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>HVAC Template Leads</CardTitle>
            <CardDescription>Leads from the HVAC Load Calculator Template download (page {page} of {totalPages})</CardDescription>
          </div>
          <span className="text-sm text-muted-foreground">Total: <strong>{total}</strong></span>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="space-y-2 w-full">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <p className="text-sm text-red-600">{error}</p>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Retry</Button>
          </div>
        ) : leads.length === 0 ? (
          <p className="text-sm text-muted-foreground">No template leads yet.</p>
        ) : (
          <>
            {/* Header row */}
            <div className="hidden md:grid grid-cols-7 gap-2 px-3 pb-2 text-xs font-semibold text-muted-foreground border-b mb-2">
              <span className="col-span-2">Name / Email</span>
              <span>Phone</span>
              <span>Company</span>
              <span>Country</span>
              <span>Role</span>
              <span className="text-right">Downloaded</span>
            </div>
            <div className="space-y-2">
              {leads.map(lead => (
                <div key={lead.id} className="grid md:grid-cols-7 gap-2 items-center p-3 border rounded-lg">
                  <div className="col-span-2">
                    <div className="font-medium text-sm">{lead.firstName} {lead.lastName}</div>
                    <div className="text-xs text-muted-foreground">{lead.email}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{lead.phone || "—"}</div>
                  <div className="text-xs text-muted-foreground">{lead.company || "—"}</div>
                  <div className="text-xs text-muted-foreground">{lead.country || "—"}</div>
                  <div className="text-xs text-muted-foreground">{lead.hvacRole || "—"}</div>
                  <div className="text-right text-xs">
                    {lead.downloadedAt ? (
                      <span className="text-green-600 font-medium">
                        ✓ {new Date(lead.downloadedAt).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-yellow-600 font-medium">Pending</span>
                    )}
                    <div className="text-muted-foreground">{new Date(lead.createdAt).toLocaleDateString()}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <div>Showing {(page-1)*pageSize+1}–{Math.min(page*pageSize,total)} of {total}</div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page<=1||loading} onClick={() => setPage(p=>p-1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page>=totalPages||loading} onClick={() => setPage(p=>p+1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SuperAdminLeadsPage() {
  const [tab, setTab] = useState<"calculator" | "hvac-template">("calculator")

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Leads</h1>
        <p className="text-muted-foreground">Leads captured from free tools and templates</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          onClick={() => setTab("calculator")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "calculator"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Calculator Leads
        </button>
        <button
          onClick={() => setTab("hvac-template")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "hvac-template"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          HVAC Template Leads
        </button>
      </div>

      {tab === "calculator" ? <CalculatorLeads /> : <HvacTemplateLeads />}
    </div>
  )
}

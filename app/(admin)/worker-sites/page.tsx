"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useRouter } from "next/navigation"
import { MapPin, List, Search, RefreshCw, Users, Navigation, AlertCircle, Building2, History } from "lucide-react"
import api from "@/lib/axios"

interface SiteWorker {
  id: string
  name: string
  role: string
  status: string
}

interface Site {
  id: string
  name: string
  clientName: string
  status: string
  address: string
  latitude: number
  longitude: number
  radius: number
  workers: SiteWorker[]
  pendingCount: number
  totalMaintenance: number
}

// ── Google Maps ──────────────────────────────────────────────────────────────

declare global {
  interface Window { google: any; __gmapAdminCb?: () => void }
}

function loadGoogleMaps(apiKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (window.google?.maps) { resolve(); return }
    window.__gmapAdminCb = resolve
    const s = document.createElement("script")
    s.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=__gmapAdminCb`
    s.async = true
    document.head.appendChild(s)
  })
}

function AdminMapView({ sites, search }: { sites: Site[]; search: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const infoRef = useRef<any>(null)

  const visible = sites.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.clientName.toLowerCase().includes(search.toLowerCase()) ||
    s.address.toLowerCase().includes(search.toLowerCase())
  )

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!key || !ref.current) return

    loadGoogleMaps(key).then(() => {
      if (!ref.current) return
      const g = window.google.maps
      const map = new g.Map(ref.current, {
        zoom: 11,
        center: visible[0]
          ? { lat: visible[0].latitude, lng: visible[0].longitude }
          : { lat: 20.5937, lng: 78.9629 },
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      })
      mapRef.current = map
      infoRef.current = new g.InfoWindow()

      // Fit bounds to all markers
      if (visible.length > 1) {
        const bounds = new g.LatLngBounds()
        visible.forEach(s => bounds.extend({ lat: s.latitude, lng: s.longitude }))
        map.fitBounds(bounds)
      }

      // Draw markers
      visible.forEach(site => {
        const hasPending = site.pendingCount > 0
        const marker = new g.Marker({
          position: { lat: site.latitude, lng: site.longitude },
          map,
          title: site.name,
          icon: {
            path: g.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: hasPending ? "#ef4444" : "#22c55e",
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
        })

        const workerList = site.workers.length
          ? site.workers.map(w => `<div style="font-size:12px;margin:2px 0">👷 ${w.name} <span style="color:#888">(${w.role})</span></div>`).join("")
          : `<div style="color:#888;font-size:12px">No associates assigned</div>`

        marker.addListener("click", () => {
          infoRef.current.setContent(`
            <div style="min-width:220px;padding:4px">
              <div style="font-weight:600;font-size:14px;margin-bottom:4px">${site.name}</div>
              <div style="color:#555;font-size:12px;margin-bottom:2px">🏢 ${site.clientName}</div>
              <div style="color:#555;font-size:12px;margin-bottom:8px">📍 ${site.address}</div>
              ${hasPending ? `<div style="color:#ef4444;font-size:12px;margin-bottom:6px">⚠ ${site.pendingCount} pending task(s)</div>` : `<div style="color:#22c55e;font-size:12px;margin-bottom:6px">✓ All tasks clear</div>`}
              <div style="border-top:1px solid #eee;padding-top:6px">
                <div style="font-size:11px;font-weight:600;color:#444;margin-bottom:4px">ASSIGNED ASSOCIATES</div>
                ${workerList}
              </div>
            </div>
          `)
          infoRef.current.open(map, marker)
        })

        markersRef.current.push(marker)
      })

      return () => {
        markersRef.current.forEach(m => m.setMap(null))
        markersRef.current = []
      }
    })
  }, [sites, search]) // eslint-disable-line react-hooks/exhaustive-deps

  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (!key) {
    return (
      <div className="flex items-center justify-center h-96 bg-muted rounded-xl text-muted-foreground gap-2">
        <AlertCircle className="h-5 w-5" />
        Google Maps API key not configured
      </div>
    )
  }

  return (
    <div className="relative">
      <div ref={ref} className="w-full h-[520px] rounded-xl border overflow-hidden bg-muted" />
      <div className="absolute bottom-4 left-4 flex gap-3 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow text-xs text-gray-700 dark:text-gray-200">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" />Pending tasks</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" />Clear</span>
      </div>
    </div>
  )
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const fmtStatus = (s: string) =>
  s.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")

// ── Site Card ────────────────────────────────────────────────────────────────

function SiteCard({ site }: { site: Site }) {
  const [expanded, setExpanded] = useState(false)
  const router = useRouter()
  const openHistory = () => router.push(`/worker-sites/${site.id}/history`)

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={openHistory}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          openHistory()
        }
      }}
      className="hover:shadow-md transition-shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${site.pendingCount > 0 ? "bg-red-500" : "bg-green-500"}`} />
              <span className="font-semibold text-sm truncate">{site.name}</span>
            </div>
            <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
              <Building2 className="h-3 w-3" /> {site.clientName}
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <MapPin className="h-3 w-3" /> {site.address}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            {site.pendingCount > 0 && (
              <Badge variant="destructive" className="text-xs">{site.pendingCount} pending</Badge>
            )}
            <Badge variant="outline" className="text-xs">{fmtStatus(site.status)}</Badge>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600">
              <History className="h-3 w-3" /> History
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span>{site.workers.length} associate{site.workers.length !== 1 ? "s" : ""} assigned</span>
          </div>
          {site.workers.length > 0 && (
            <button
              onClick={(event) => {
                event.stopPropagation()
                setExpanded(!expanded)
              }}
              className="text-xs text-blue-600 hover:underline"
            >
              {expanded ? "Hide" : "Show"} associates
            </button>
          )}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${site.latitude},${site.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <Navigation className="h-3 w-3" /> Map
          </a>
        </div>

        {expanded && site.workers.length > 0 && (
          <div className="mt-3 border-t pt-3 space-y-1.5">
            {site.workers.map(w => (
              <div key={w.id} className="flex items-center justify-between text-xs">
                <span className="text-foreground">👷 {w.name}</span>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px] py-0">{w.role}</Badge>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    w.status === "completed" || w.status === "done"
                      ? "bg-green-100 text-green-700"
                      : w.status === "in_progress"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}>
                    {fmtStatus(w.status)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function WorkerSitesPage() {
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [view, setView] = useState<"map" | "list">("list")
  const [search, setSearch] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await api.get("/api/admin/worker-sites")
      setSites(res.data.data ?? [])
    } catch {
      setError("Failed to load sites")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = sites.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.clientName.toLowerCase().includes(search.toLowerCase()) ||
    s.address.toLowerCase().includes(search.toLowerCase())
  )

  const withGps = filtered
  const totalWorkers = new Set(sites.flatMap(s => s.workers.map(w => w.id))).size
  const pendingSites = sites.filter(s => s.pendingCount > 0).length

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Associates Sites Location</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Project sites assigned to associates — GPS locations only</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Sites", value: sites.length, color: "text-foreground" },
          { label: "Pending Tasks", value: pendingSites, color: "text-red-600" },
          { label: "Clear Sites", value: sites.length - pendingSites, color: "text-green-600" },
          { label: "Assigned associates", value: totalWorkers, color: "text-blue-600" },
        ].map(({ label, value, color }) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className={`text-2xl font-bold ${color}`}>{loading ? "—" : value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search project, client, address..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex rounded-lg border overflow-hidden">
          <button
            onClick={() => setView("list")}
            className={`px-3 py-1.5 text-sm flex items-center gap-1.5 ${view === "list" ? "bg-blue-600 text-white" : "text-muted-foreground hover:bg-muted"}`}
          >
            <List className="h-4 w-4" /> List
          </button>
          <button
            onClick={() => setView("map")}
            className={`px-3 py-1.5 text-sm flex items-center gap-1.5 ${view === "map" ? "bg-blue-600 text-white" : "text-muted-foreground hover:bg-muted"}`}
          >
            <MapPin className="h-4 w-4" /> Map
          </button>
        </div>
      </div>

      {/* Content */}
      {error ? (
        <Card>
          <CardContent className="p-8 text-center text-destructive">{error}</CardContent>
        </Card>
      ) : loading ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">Loading sites...</CardContent>
        </Card>
      ) : sites.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <MapPin className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">No sites with GPS coordinates found</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Add GPS coordinates to projects to see them here</p>
          </CardContent>
        </Card>
      ) : view === "map" ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Map View — {filtered.length} site{filtered.length !== 1 ? "s" : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AdminMapView sites={withGps} search="" />
          </CardContent>
        </Card>
      ) : (
        <div>
          <p className="text-sm text-muted-foreground mb-3">{filtered.length} site{filtered.length !== 1 ? "s" : ""}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(site => <SiteCard key={site.id} site={site} />)}
          </div>
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">No sites match your search</p>
          )}
        </div>
      )}
    </div>
  )
}

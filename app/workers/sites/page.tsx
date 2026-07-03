"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  MapPin, List, Search, Navigation, Loader2, Wrench,
  FileText, Settings2, AlertTriangle, ChevronRight, RefreshCw,
} from "lucide-react"
import WorkerNav from "../components/worker-nav"
import api from "@/lib/axios"
import { toast } from "sonner"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Site {
  id: string
  name: string
  clientName: string
  address: string
  latitude: number | null
  longitude: number | null
  radius: number
  pendingCount: number
  totalCount: number
  sources: string[]
  projectStatus?: string
  // computed client-side
  distanceKm?: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function formatDistance(km: number) {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

function sourceIcon(source: string) {
  if (source === "maintenance") return <Wrench className="h-3 w-3" />
  if (source === "amc") return <FileText className="h-3 w-3" />
  return <Settings2 className="h-3 w-3" />
}

function sourceLabel(source: string) {
  if (source === "maintenance") return "Maintenance"
  if (source === "amc") return "AMC"
  return "Service"
}

// ─── Map component (lazy) ─────────────────────────────────────────────────────

function GoogleMapView({
  sites, workerLat, workerLng, onSelect,
}: {
  sites: Site[]
  workerLat: number | null
  workerLng: number | null
  onSelect: (site: Site) => void
}) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<google.maps.Map | null>(null)
  const markersRef = useRef<google.maps.Marker[]>([])
  const workerMarkerRef = useRef<google.maps.Marker | null>(null)

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!apiKey || !mapRef.current) return

    const initMap = () => {
      if (!mapRef.current) return
      const center = workerLat && workerLng
        ? { lat: workerLat, lng: workerLng }
        : sites.length > 0 && sites[0].latitude && sites[0].longitude
        ? { lat: sites[0].latitude!, lng: sites[0].longitude! }
        : { lat: 20.5937, lng: 78.9629 } // India center fallback

      const map = new google.maps.Map(mapRef.current, {
        center,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }],
      })
      mapInstanceRef.current = map

      // Worker location marker (blue dot)
      if (workerLat && workerLng) {
        workerMarkerRef.current = new google.maps.Marker({
          position: { lat: workerLat, lng: workerLng },
          map,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: "#3B82F6",
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
          title: "Your Location",
          zIndex: 100,
        })
      }

      // Site markers
      const bounds = new google.maps.LatLngBounds()
      if (workerLat && workerLng) bounds.extend({ lat: workerLat, lng: workerLng })

      sites.forEach(site => {
        if (!site.latitude || !site.longitude) return
        const pos = { lat: site.latitude, lng: site.longitude }
        bounds.extend(pos)

        const marker = new google.maps.Marker({
          position: pos,
          map,
          title: site.name,
          icon: {
            path: google.maps.SymbolPath.MAP_PIN,
            scale: 10,
            fillColor: site.pendingCount > 0 ? "#EF4444" : "#10B981",
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2,
            anchor: new google.maps.Point(0, 20),
          },
        })

        // Info window
        const info = new google.maps.InfoWindow({
          content: `
            <div style="font-family:sans-serif;min-width:160px">
              <p style="font-weight:700;font-size:13px;margin:0 0 4px">${site.name}</p>
              <p style="font-size:11px;color:#555;margin:0 0 2px">${site.clientName}</p>
              <p style="font-size:11px;color:#555;margin:0 0 6px">${site.address}</p>
              ${site.pendingCount > 0 ? `<span style="background:#FEE2E2;color:#DC2626;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600">${site.pendingCount} pending</span>` : `<span style="background:#D1FAE5;color:#059669;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600">All clear</span>`}
            </div>`,
        })

        marker.addListener("click", () => {
          info.open(map, marker)
          onSelect(site)
        })

        markersRef.current.push(marker)
      })

      if (!bounds.isEmpty()) map.fitBounds(bounds, 60)
    }

    if ((window as any).google?.maps) {
      initMap()
    } else {
      const script = document.createElement("script")
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry`
      script.async = true
      script.onload = initMap
      document.head.appendChild(script)
    }
  }, [sites, workerLat, workerLng]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={mapRef} className="w-full h-full rounded-xl" />
}

// ─── Site Card ────────────────────────────────────────────────────────────────

function SiteCard({ site, onDirections, selected, onClick }: {
  site: Site; onDirections: (site: Site) => void
  selected: boolean; onClick: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border overflow-hidden cursor-pointer hover:shadow-md transition-all active:scale-[0.99] ${
        selected ? "border-blue-400 ring-1 ring-blue-300" : site.pendingCount > 0 ? "border-orange-200" : "border-gray-200"
      }`}
    >
      <div className={`h-1 w-full ${site.pendingCount > 0 ? "bg-orange-400" : "bg-green-400"}`} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center mt-0.5 ${
              site.pendingCount > 0 ? "bg-orange-100" : "bg-green-100"
            }`}>
              <MapPin className={`h-4 w-4 ${site.pendingCount > 0 ? "text-orange-600" : "text-green-600"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-sm truncate">{site.name}</h3>
              <p className="text-xs text-gray-500 mt-0.5 truncate">{site.clientName}</p>
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                {site.pendingCount > 0 ? (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
                    {site.pendingCount} pending
                  </span>
                ) : (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">
                    All clear
                  </span>
                )}
                {site.sources.map(s => (
                  <span key={s} className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    {sourceIcon(s)}{sourceLabel(s)}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {site.latitude && <ChevronRight className="h-4 w-4 text-gray-300 shrink-0 mt-1" />}
        </div>

        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-xs text-gray-500 flex-1 min-w-0">
            <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            <span className="truncate">{site.address}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {site.distanceKm !== undefined && (
              <span className="text-xs text-blue-600 font-medium">{formatDistance(site.distanceKm)}</span>
            )}
            {site.latitude && site.longitude && (
              <Button
                size="sm" variant="outline"
                className="h-7 px-2 text-xs"
                onClick={e => { e.stopPropagation(); onDirections(site) }}
              >
                <Navigation className="h-3.5 w-3.5 mr-1" />Route
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function WorkerSitesPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [view, setView] = useState<"map" | "list">("list")
  const [mapSites, setMapSites] = useState<Site[]>([])
  const [listOnlySites, setListOnlySites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [workerLocation, setWorkerLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [selectedSite, setSelectedSite] = useState<Site | null>(null)

  // Auth
  const fetchUser = useCallback(async () => {
    try {
      const token = localStorage.getItem("workerToken")
      if (!token) { router.push("/workers/login"); return }
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`
      const res = await api.get("/api/workers/auth/me")
      setUser(res.data.data.user)
    } catch { router.push("/workers/login") }
  }, [router])

  // Load sites
  const fetchSites = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get("/api/workers/sites")
      if (res.data.success) {
        setMapSites(res.data.data.mapSites || [])
        setListOnlySites(res.data.data.listOnlySites || [])
      }
    } catch { toast.error("Failed to load sites") }
    finally { setLoading(false) }
  }, [])

  // Get worker GPS
  const getLocation = useCallback(() => {
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      p => {
        setWorkerLocation({ lat: p.coords.latitude, lng: p.coords.longitude })
        setLocating(false)
        toast.success("Location updated")
      },
      () => { toast.error("Location access denied"); setLocating(false) },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }, [])

  useEffect(() => { fetchUser() }, [fetchUser])
  useEffect(() => { fetchSites() }, [fetchSites])
  useEffect(() => { if (navigator.geolocation) getLocation() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = () => { localStorage.removeItem("workerToken"); router.push("/workers/login") }

  const handleDirections = (site: Site) => {
    if (!site.latitude || !site.longitude) return
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${site.latitude},${site.longitude}`, "_blank")
  }

  // Attach distances and apply search/sort
  const enrich = (sites: Site[]): Site[] =>
    sites
      .map(s => ({
        ...s,
        distanceKm: workerLocation && s.latitude && s.longitude
          ? haversineKm(workerLocation.lat, workerLocation.lng, s.latitude, s.longitude)
          : undefined,
      }))
      .filter(s => {
        if (!search) return true
        const q = search.toLowerCase()
        return s.name.toLowerCase().includes(q) || s.clientName.toLowerCase().includes(q) || s.address.toLowerCase().includes(q)
      })
      .sort((a, b) => {
        if (a.distanceKm !== undefined && b.distanceKm !== undefined) return a.distanceKm - b.distanceKm
        return b.pendingCount - a.pendingCount
      })

  const enrichedMap = enrich(mapSites)
  const enrichedList = enrich(listOnlySites)
  const allSites = [...enrichedMap, ...enrichedList]

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />
      <div className="lg:ml-64">
        <div className="max-w-3xl mx-auto px-4 py-6">

          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-xl font-bold text-gray-900">My Sites</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                {loading ? "Loading..." : `${allSites.length} site${allSites.length !== 1 ? "s" : ""} assigned to you`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm" variant="outline" className="h-8 text-xs"
                onClick={getLocation} disabled={locating}
              >
                {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
                <span className="ml-1 hidden sm:inline">{workerLocation ? "Update" : "Locate Me"}</span>
              </Button>
              <Button
                size="sm" variant="outline" className="h-8 text-xs"
                onClick={fetchSites} disabled={loading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          {/* Worker location indicator */}
          {workerLocation && (
            <div className="mb-4 flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
              Your location detected — distances shown from your current position
            </div>
          )}

          {/* View toggle + search */}
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search site, client, address..."
                value={search} onChange={e => setSearch(e.target.value)}
                className="pl-9 bg-white"
              />
            </div>
            <div className="flex rounded-lg border bg-white overflow-hidden shrink-0">
              <button
                onClick={() => setView("list")}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors ${view === "list" ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                <List className="h-4 w-4" />List
              </button>
              <button
                onClick={() => setView("map")}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition-colors ${view === "map" ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                <MapPin className="h-4 w-4" />Map
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-gray-300" />
            </div>
          ) : allSites.length === 0 ? (
            <div className="text-center py-20">
              <MapPin className="h-12 w-12 mx-auto mb-3 text-gray-200" />
              <p className="text-gray-500 font-medium">
                {search ? "No sites match your search" : "No sites assigned to you yet"}
              </p>
              <p className="text-sm text-gray-400 mt-1">Sites appear when you are assigned maintenance, AMC, or service tasks</p>
            </div>
          ) : view === "map" ? (
            /* ── MAP VIEW ── */
            <div className="space-y-4">
              {enrichedMap.length > 0 ? (
                <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: 420 }}>
                  <GoogleMapView
                    sites={enrichedMap}
                    workerLat={workerLocation?.lat ?? null}
                    workerLng={workerLocation?.lng ?? null}
                    onSelect={setSelectedSite}
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
                  <MapPin className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm text-gray-400">No sites with GPS coordinates</p>
                  <p className="text-xs text-gray-400 mt-1">Ask your admin to add coordinates to your project sites</p>
                </div>
              )}

              {/* Selected site details */}
              {selectedSite && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-blue-900 text-sm">{selectedSite.name}</p>
                      <p className="text-xs text-blue-700 mt-0.5">{selectedSite.clientName}</p>
                      <p className="text-xs text-blue-600 mt-1">{selectedSite.address}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {selectedSite.distanceKm !== undefined && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">
                          {formatDistance(selectedSite.distanceKm)}
                        </span>
                      )}
                      <Button
                        size="sm"
                        className="h-8 text-xs bg-blue-600 hover:bg-blue-700"
                        onClick={() => handleDirections(selectedSite)}
                      >
                        <Navigation className="h-3.5 w-3.5 mr-1" />Directions
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    {selectedSite.pendingCount > 0 ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
                        {selectedSite.pendingCount} pending task{selectedSite.pendingCount > 1 ? "s" : ""}
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">All clear</span>
                    )}
                    {selectedSite.sources.map(s => (
                      <span key={s} className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-white/70 text-gray-600 border border-blue-200">
                        {sourceIcon(s)}{sourceLabel(s)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Non-GPS sites in map view */}
              {enrichedList.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 font-medium mb-2 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    {enrichedList.length} site{enrichedList.length > 1 ? "s" : ""} without GPS — not shown on map
                  </p>
                  <div className="space-y-3">
                    {enrichedList.map(s => (
                      <SiteCard key={s.id} site={s} onDirections={handleDirections}
                        selected={selectedSite?.id === s.id} onClick={() => setSelectedSite(s)} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ── LIST VIEW ── */
            <div className="space-y-3">
              {enrichedMap.length > 0 && (
                <>
                  {enrichedMap.map(s => (
                    <SiteCard key={s.id} site={s} onDirections={handleDirections}
                      selected={selectedSite?.id === s.id} onClick={() => setSelectedSite(s)} />
                  ))}
                </>
              )}
              {enrichedList.length > 0 && (
                <>
                  {enrichedMap.length > 0 && (
                    <p className="text-xs text-gray-400 font-medium pt-1">Without GPS coordinates</p>
                  )}
                  {enrichedList.map(s => (
                    <SiteCard key={s.id} site={s} onDirections={handleDirections}
                      selected={selectedSite?.id === s.id} onClick={() => setSelectedSite(s)} />
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Globe, Building2, RefreshCw, MapPin, X } from "lucide-react"
import api from "@/lib/axios"
import { toast } from "sonner"

// Approximate centroid lat/lng for ISO-2 country codes — used to drop a
// pin per country on the map. Add more codes as needed.
const COUNTRY_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
  US: { lat: 39.8283, lng: -98.5795, name: "United States" },
  CA: { lat: 56.1304, lng: -106.3468, name: "Canada" },
  GB: { lat: 55.3781, lng: -3.4360, name: "United Kingdom" },
  UK: { lat: 55.3781, lng: -3.4360, name: "United Kingdom" },
  IN: { lat: 20.5937, lng: 78.9629, name: "India" },
  AU: { lat: -25.2744, lng: 133.7751, name: "Australia" },
  JP: { lat: 36.2048, lng: 138.2529, name: "Japan" },
  CN: { lat: 35.8617, lng: 104.1954, name: "China" },
  AE: { lat: 23.4241, lng: 53.8478, name: "United Arab Emirates" },
  SA: { lat: 23.8859, lng: 45.0792, name: "Saudi Arabia" },
  SG: { lat: 1.3521, lng: 103.8198, name: "Singapore" },
  CH: { lat: 46.8182, lng: 8.2275, name: "Switzerland" },
  DE: { lat: 51.1657, lng: 10.4515, name: "Germany" },
  FR: { lat: 46.2276, lng: 2.2137, name: "France" },
  BR: { lat: -14.2350, lng: -51.9253, name: "Brazil" },
  MX: { lat: 23.6345, lng: -102.5528, name: "Mexico" },
  ZA: { lat: -30.5595, lng: 22.9375, name: "South Africa" },
  NZ: { lat: -40.9006, lng: 174.8860, name: "New Zealand" },
  EU: { lat: 50.8503, lng: 4.3517, name: "European Union" },
  IT: { lat: 41.8719, lng: 12.5674, name: "Italy" },
  ES: { lat: 40.4637, lng: -3.7492, name: "Spain" },
  NL: { lat: 52.1326, lng: 5.2913, name: "Netherlands" },
  SE: { lat: 60.1282, lng: 18.6435, name: "Sweden" },
  NO: { lat: 60.4720, lng: 8.4689, name: "Norway" },
  DK: { lat: 56.2639, lng: 9.5018, name: "Denmark" },
  FI: { lat: 61.9241, lng: 25.7482, name: "Finland" },
  PL: { lat: 51.9194, lng: 19.1451, name: "Poland" },
  RU: { lat: 61.5240, lng: 105.3188, name: "Russia" },
  KR: { lat: 35.9078, lng: 127.7669, name: "South Korea" },
  TH: { lat: 15.8700, lng: 100.9925, name: "Thailand" },
  ID: { lat: -0.7893, lng: 113.9213, name: "Indonesia" },
  PH: { lat: 12.8797, lng: 121.7740, name: "Philippines" },
  MY: { lat: 4.2105, lng: 101.9758, name: "Malaysia" },
  VN: { lat: 14.0583, lng: 108.2772, name: "Vietnam" },
  PK: { lat: 30.3753, lng: 69.3451, name: "Pakistan" },
  BD: { lat: 23.6850, lng: 90.3563, name: "Bangladesh" },
  EG: { lat: 26.8206, lng: 30.8025, name: "Egypt" },
  NG: { lat: 9.0820, lng: 8.6753, name: "Nigeria" },
  KE: { lat: -0.0236, lng: 37.9062, name: "Kenya" },
  AR: { lat: -38.4161, lng: -63.6167, name: "Argentina" },
  CL: { lat: -35.6751, lng: -71.5430, name: "Chile" },
  CO: { lat: 4.5709, lng: -74.2973, name: "Colombia" },
}

interface TenantSummary {
  id: string
  name: string
  city: string | null
  state: string | null
  status: string | null
  subscriptionPlan: string | null
  createdAt: string
  adminName: string | null
  adminEmail: string | null
}

interface CountryBucket {
  code: string
  name: string
  count: number
  tenants: TenantSummary[]
}

interface TenantMapData {
  totalTenants: number
  knownTenants: number
  unknownTenants: number
  countries: CountryBucket[]
}

export default function TenantMapPage() {
  const [data, setData] = useState<TenantMapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<CountryBucket | null>(null)
  const [mapReady, setMapReady] = useState(false)

  const mapDivRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])

  const fetchData = async () => {
    try {
      setLoading(true)
      const res = await api.get("/api/super-admin/tenant-map")
      if (res.data?.success) {
        setData(res.data.data)
      } else {
        toast.error(res.data?.error || "Failed to load tenant map")
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to load tenant map")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // Self-loading Google Maps. Don't rely on the global async script — the
  // root layout uses loading=async which can leave google.maps.Map not
  // directly available. This loader matches the working pattern used by
  // <GoogleMapPicker>.
  useEffect(() => {
    if (mapReady) return
    if (typeof window === "undefined") return
    const w = window as any

    // Already loaded.
    if (w.google?.maps?.Map) {
      setMapReady(true)
      return
    }

    // Script tag already exists — wait for it.
    const existing = document.querySelector(
      'script[src*="maps.googleapis.com/maps/api/js"]'
    ) as HTMLScriptElement | null

    let cancelled = false
    const poll = () => {
      if (cancelled) return
      if (w.google?.maps?.Map) {
        setMapReady(true)
        return
      }
      setTimeout(poll, 200)
    }

    if (existing) {
      existing.addEventListener("load", poll, { once: true })
      poll() // start polling now too in case it already loaded
      return () => {
        cancelled = true
      }
    }

    // No script — inject one (synchronous-loading variant) so direct API works.
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!apiKey) {
      console.error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set")
      return
    }
    const script = document.createElement("script")
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry`
    script.async = true
    script.defer = true
    script.onload = () => {
      if (!cancelled) setMapReady(true)
    }
    script.onerror = () => {
      console.error("Failed to load Google Maps")
    }
    document.head.appendChild(script)

    return () => {
      cancelled = true
    }
  }, [mapReady])

  // Build the map + markers once both data and Google Maps are ready.
  useEffect(() => {
    if (!mapReady || !data || !mapDivRef.current) return
    const google = (window as any).google
    if (!google?.maps) return

    // Initialize map (or reuse existing).
    if (!mapRef.current) {
      mapRef.current = new google.maps.Map(mapDivRef.current, {
        center: { lat: 20, lng: 0 },
        zoom: 2,
        minZoom: 2,
        mapTypeId: google.maps.MapTypeId.ROADMAP,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true,
        zoomControl: true,
        clickableIcons: false,
        gestureHandling: "greedy",
      })
      // If the container's dimensions weren't ready when the map was first
      // mounted, a resize trigger ensures tiles render correctly.
      setTimeout(() => {
        if (mapRef.current) {
          google.maps.event.trigger(mapRef.current, "resize")
          mapRef.current.setCenter({ lat: 20, lng: 0 })
        }
      }, 50)
    }

    // Clear old markers.
    for (const m of markersRef.current) m.setMap(null)
    markersRef.current = []

    // Drop a marker per country bucket that we have coordinates for.
    const bounds = new google.maps.LatLngBounds()
    let hasBounds = false
    for (const bucket of data.countries) {
      if (bucket.code === "UNKNOWN") continue
      const coords = COUNTRY_COORDS[bucket.code]
      if (!coords) continue

      const size = Math.min(56, 28 + bucket.count * 4)
      const svg = encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="#3b82f6" fill-opacity="0.85" stroke="#1d4ed8" stroke-width="2"/>
          <text x="${size / 2}" y="${size / 2 + 5}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="${Math.max(13, size / 3)}" font-weight="700" fill="white">${bucket.count}</text>
        </svg>
      `)

      const marker = new google.maps.Marker({
        position: { lat: coords.lat, lng: coords.lng },
        map: mapRef.current,
        title: `${coords.name}: ${bucket.count} tenant${bucket.count === 1 ? "" : "s"}`,
        icon: {
          url: `data:image/svg+xml;charset=UTF-8,${svg}`,
          scaledSize: new google.maps.Size(size, size),
          anchor: new google.maps.Point(size / 2, size / 2),
        },
      })
      marker.addListener("click", () => {
        setSelected(bucket)
        mapRef.current.panTo({ lat: coords.lat, lng: coords.lng })
        if (mapRef.current.getZoom() < 4) mapRef.current.setZoom(4)
      })
      markersRef.current.push(marker)
      bounds.extend({ lat: coords.lat, lng: coords.lng })
      hasBounds = true
    }
    if (hasBounds && data.countries.filter((c) => c.code !== "UNKNOWN").length > 1) {
      mapRef.current.fitBounds(bounds, 60)
    }
  }, [mapReady, data])

  const topCountries = useMemo(
    () => (data?.countries ?? []).filter((c) => c.code !== "UNKNOWN"),
    [data]
  )

  const focusCountry = (bucket: CountryBucket) => {
    setSelected(bucket)
    const coords = COUNTRY_COORDS[bucket.code]
    if (coords && mapRef.current) {
      mapRef.current.panTo({ lat: coords.lat, lng: coords.lng })
      mapRef.current.setZoom(5)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Globe className="h-7 w-7 text-blue-600" />
            Tenant Map
          </h1>
          <p className="text-muted-foreground">
            Where tenants are based. Click any pin to see the tenants for that country.
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Summary tiles */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-600" />
              Total Tenants
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data?.totalTenants ?? "—"}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-600" />
              Countries on the Map
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {(data?.countries ?? []).filter((c) => c.code !== "UNKNOWN" && COUNTRY_COORDS[c.code]).length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {data?.knownTenants ?? 0} placed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <MapPin className="h-4 w-4 text-amber-600" />
              Unknown Country
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data?.unknownTenants ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Tenants without a country (set Tax Country in Settings)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Map + side panel */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>World Map</CardTitle>
            <CardDescription>Pin size scales with tenant count.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="relative w-full rounded-lg border bg-muted overflow-hidden"
              style={{ height: 520 }}
            >
              <div ref={mapDivRef} style={{ width: "100%", height: "100%" }} />
              {(!mapReady || loading) && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                  <div className="text-center text-muted-foreground">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    <p className="text-sm">{!mapReady ? "Loading map…" : "Loading tenants…"}</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">
                {selected ? selected.name : "Top Countries"}
              </CardTitle>
              <CardDescription>
                {selected
                  ? `${selected.count} tenant${selected.count === 1 ? "" : "s"}`
                  : "Click a pin or pick from this list"}
              </CardDescription>
            </div>
            {selected && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelected(null)}
                title="Clear selection"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {selected ? (
              <ul className="space-y-2 max-h-[510px] overflow-y-auto pr-1">
                {selected.tenants.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-md border bg-card px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">
                        {t.name?.trim() || <span className="text-muted-foreground italic">Unnamed company</span>}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {[t.city, t.state].filter(Boolean).join(", ") || "—"}
                      </div>
                      {(t.adminName || t.adminEmail) && (
                        <div className="text-xs text-muted-foreground truncate mt-0.5">
                          {t.adminName && <span className="font-medium text-foreground/70">{t.adminName}</span>}
                          {t.adminName && t.adminEmail && " · "}
                          {t.adminEmail && <span>{t.adminEmail}</span>}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {t.subscriptionPlan && (
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {t.subscriptionPlan}
                        </Badge>
                      )}
                      {t.status && (
                        <Badge
                          className={`text-[10px] ${
                            t.status === "Active"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                          }`}
                        >
                          {t.status}
                        </Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : topCountries.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No countries with tenants yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {topCountries.map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => focusCountry(c)}
                      className="w-full flex items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 hover:bg-accent transition-colors"
                    >
                      <span className="font-medium truncate">{c.name}</span>
                      <Badge variant="outline" className="text-xs">
                        {c.count}
                      </Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

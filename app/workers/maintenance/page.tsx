"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Wrench, Calendar, CheckCircle, Clock, AlertTriangle,
  Search, MapPin, Loader2, Play, ChevronRight, ArrowLeft,
  Camera, X, Eye, ClipboardList, ImageIcon, Navigation,
  Package, Plus, Trash2, FileText, XCircle, Settings2, PhoneCall, ChevronDown,
  Map, Info, Maximize2, Minimize2, Phone,
} from "lucide-react"
import WorkerNav from "../components/worker-nav"
import api from "@/lib/axios"
import { toast } from "sonner"
import { generateMaintenanceReportPdf } from "@/lib/utils/maintenance-report-pdf"
import { useFormatting } from "@/lib/hooks/use-formatting"

// ─── Types ────────────────────────────────────────────────────────────────────

interface ServiceImage {
  url: string; filename: string; originalName: string; uploadedAt: string; uploadedBy: string
}

interface Part { name: string; qty: number; unitPrice: number }

interface MaintenanceRecord {
  id: string; title: string; equipmentName: string; equipmentLocation: string | null
  status: string; priority: string; type: string | null; scheduledDate: string | null
  startDate: string | null; completedDate: string | null; estimatedDuration: number | null; notes: string | null
  isOverdue: boolean; daysOverdue?: number; isActive?: boolean; checkInTime?: string | null
  project: { id: string; name: string; clientName: string } | null
  inventoryItem: { id: string; name: string; category: string | null } | null
  maintenanceTemplate: { id: string; name: string; serviceType: string | null } | null
  serviceLocation?: {
    source: string; address: string
    latitude: number | null; longitude: number | null; radius: number
  } | null
}

interface FullRecord extends MaintenanceRecord {
  tasks: any[]
  beforeServiceImages: ServiceImage[]
  afterServiceImages: ServiceImage[]
  maintenanceTemplate: { id: string; name: string; serviceType: string | null; servicePrice: number | null } | null
  completionNotes: string | null
  actualDuration: number | null
  cost: number | null
  partsUsed: Part[] | null
  checkInTime: string | null
  checkInLocation: { lat: number; lng: number; accuracy: number | null; isWithinRadius: boolean; distance: number | null; radius: number | null; message: string } | null
  breakMinutes: number | null
  breakStartedAt: string | null
}

interface AmcQuarterItem {
  amcId: string; contractNo: string; clientName: string; clientPhone: string | null
  amcType: string; quarter: "q1" | "q2" | "q3" | "q4"; servicingDate: string | null
  status: string; isOverdue: boolean; isDone: boolean
  maintenanceRecordId: string | null; maintenanceRecordStatus: string | null; maintenanceCompletedDate: string | null; timeTaken: number | null
  isActive: boolean; isCompleted: boolean; isCheckedOut: boolean; checkInTime: string | null
  startDate: string; endDate: string; projectName: string | null; description: string | null
  projectId: string | null
  // AMC site address is source of truth (falls back to project if not set)
  siteAddress: string | null; siteLatitude: number | null; siteLongitude: number | null; siteRadius: number
}

interface ServiceEntry {
  id: string; serviceDate: string; serviceType: string; workDone: string | null
  partsReplaced: any; serviceCharge: number; cost: number | null; status: string; notes: string | null; createdAt: string
}

interface FullServiceAssignment extends MachineAssignment {
  beforeImages: ServiceImage[]; afterImages: ServiceImage[]
  serviceHistory: ServiceEntry[]
}

interface Stats { total: number; pending: number; inProgress: number; completed: number; overdue: number }

interface MachineAssignment {
  id: string; status: string; priority: string; purpose: string | null; notes: string | null
  scheduledDate: string | null; dueDate: string | null; visitDate: string | null
  completedAt: string | null; createdAt: string; isOverdue: boolean
  actualDuration: number | null
  checkInTime: string | null
  isActive?: boolean
  isCompleted?: boolean
  isCheckedOut?: boolean
  isDone?: boolean
  checkInLocation: { lat: number; lng: number; accuracy: number | null; message?: string } | null
  breakMinutes: number | null
  breakStartedAt: string | null
  machineContract: {
    id: string; machineNo: string; machineName: string; machineType: string | null
    clientName: string; clientPhone: string | null; location: string | null
    latitude: number | null; longitude: number | null; projectName: string | null
    source: string | null
  } | null
}

interface AssignmentStats { total: number; pending: number; inProgress: number; done: number; overdue: number }

interface CheckInVerification {
  isWithinRadius: boolean
  distance: number | null
  radius: number | null
  accuracy: number | null
  message: string
  hasProjectCoords: boolean
  lat: number
  lng: number
}

type CheckInState = null | "loading" | CheckInVerification

// ─── Helpers ──────────────────────────────────────────────────────────────────


function formatDuration(min: number | null) {
  if (!min) return null
  const h = Math.floor(min / 60), m = min % 60
  return m > 0 ? `${h}h ${m}m` : h > 0 ? `~${h}h` : `${min}m`
}

function fmtSeconds(s: number) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
}


function getCurrentLocation(): Promise<{ latitude: number; longitude: number; accuracy?: number } | null> {
  return new Promise(resolve => {
    if (!navigator.geolocation) { resolve(null); return }
    navigator.geolocation.getCurrentPosition(
      p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    )
  })
}

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-gray-400", medium: "bg-yellow-400", high: "bg-orange-500", critical: "bg-red-600",
}
const PRIORITY_COLOR: Record<string, string> = {
  low: "text-gray-600", medium: "text-yellow-700", high: "text-orange-700", critical: "text-red-700",
}
const Q_LABEL: Record<string, string> = { q1: "Q1", q2: "Q2", q3: "Q3", q4: "Q4" }
const Q_COLOR: Record<string, { badge: string; border: string; bg: string }> = {
  q1: { badge: "bg-sky-100 text-sky-700", border: "border-sky-300", bg: "bg-sky-50" },
  q2: { badge: "bg-emerald-100 text-emerald-700", border: "border-emerald-300", bg: "bg-emerald-50" },
  q3: { badge: "bg-amber-100 text-amber-700", border: "border-amber-300", bg: "bg-amber-50" },
  q4: { badge: "bg-rose-100 text-rose-700", border: "border-rose-300", bg: "bg-rose-50" },
}
const MAIN_TABS = [
  { key: "maintenance", label: "Maintenance" },
  { key: "amc", label: "AMC" },
  { key: "service", label: "Service Calls" },
]

const PRIORITY_BADGE: Record<string, string> = {
  Low: "bg-gray-100 text-gray-600",
  Normal: "bg-blue-50 text-blue-700",
  High: "bg-orange-100 text-orange-700",
  Urgent: "bg-red-100 text-red-700",
}
const STATUS_FILTER_TABS = [
  { key: "all", label: "All" }, { key: "overdue", label: "Overdue" },
  { key: "active", label: "Active" }, { key: "completed", label: "Completed" },
]

// ─── Live Timer (card indicator) ─────────────────────────────────────────────

function LiveTimer({ startIso, breakMinutes = 0 }: { startIso: string; breakMinutes?: number }) {
  const [secs, setSecs] = useState(() => {
    const elapsed = Math.floor((Date.now() - new Date(startIso).getTime()) / 1000)
    return Math.max(0, elapsed - (breakMinutes * 60))
  })
  useEffect(() => {
    const startMs = new Date(startIso).getTime()
    const tick = () => setSecs(Math.max(0, Math.floor((Date.now() - startMs) / 1000) - breakMinutes * 60))
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [startIso, breakMinutes])
  return <span className="font-mono text-xs font-bold text-orange-700">{fmtSeconds(secs)}</span>
}

// ─── Image Section ────────────────────────────────────────────────────────────

function ImageSection({
  label, accent, images, canUpload, uploading, onUpload, onRemove, onView,
}: {
  label: string; accent: "blue" | "green"; images: ServiceImage[]
  canUpload: boolean; uploading: boolean
  onUpload: (file: File) => void; onRemove: (filename: string) => void; onView: (url: string) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const bg = accent === "blue" ? "bg-blue-50 border-blue-200" : "bg-green-50 border-green-200"
  const titleCls = accent === "blue" ? "text-blue-700" : "text-green-700"
  const btnCls = accent === "blue" ? "bg-blue-600 hover:bg-blue-700" : "bg-green-600 hover:bg-green-700"

  return (
    <div className={`rounded-xl border p-4 ${bg}`}>
      <div className="flex items-center justify-between mb-3">
        <div className={`flex items-center gap-2 font-semibold text-sm ${titleCls}`}>
          <ImageIcon className="h-4 w-4" />
          {label}
          {images.length > 0 && <span className="text-xs font-normal opacity-60">({images.length})</span>}
        </div>
        {canUpload && (
          <>
            <input
              ref={fileRef} type="file" accept="image/*" capture="environment"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) { onUpload(f); e.target.value = "" } }}
            />
            <Button
              size="sm" className={`h-7 text-xs px-3 text-white ${btnCls}`}
              disabled={uploading} onClick={() => fileRef.current?.click()}
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Camera className="h-3.5 w-3.5 mr-1" />Add Photo</>}
            </Button>
          </>
        )}
      </div>
      {images.length === 0 ? (
        <div className="text-center py-5 opacity-40">
          <Camera className="h-8 w-8 mx-auto mb-1.5" />
          <p className="text-xs">No photos yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {images.map(img => (
            <div key={img.filename} className="relative group rounded-lg overflow-hidden border border-white shadow-sm aspect-square bg-gray-100">
              <img src={img.url} alt={img.originalName} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                <button onClick={() => onView(img.url)} className="p-1.5 rounded-full bg-white/90 text-gray-800 hover:bg-white">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                {canUpload && (
                  <button onClick={() => onRemove(img.filename)} className="p-1.5 rounded-full bg-red-500/90 text-white hover:bg-red-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function WorkerMaintenancePage() {
  const router = useRouter()
  const { formatDate: _fmt, preferences } = useFormatting()
  const formatDate = (d: string | null | undefined) => d ? _fmt(d) : null
  const [user, setUser] = useState<any>(null)

  // Main tab: maintenance | amc | service
  const [mainTab, setMainTab] = useState<"maintenance" | "amc" | "service">("maintenance")

  // Maintenance list
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState<"all" | "overdue" | "active" | "completed">("all")
  const [individualPage, setIndividualPage] = useState(1)
  const [individualTotalPages, setIndividualTotalPages] = useState(1)
  const [individualTotal, setIndividualTotal] = useState(0)
  const INDIVIDUAL_PAGE_LIMIT = 20

  // AMC list
  const [amcItems, setAmcItems] = useState<AmcQuarterItem[]>([])
  const [amcLoading, setAmcLoading] = useState(false)
  const [amcSearch, setAmcSearch] = useState("")
  const [amcFilter, setAmcFilter] = useState<"all" | "overdue" | "pending" | "done">("all")
  const [amcStats, setAmcStats] = useState<{ total: number; pending: number; overdue: number; done: number } | null>(null)
  const [amcPage, setAmcPage] = useState(1)
  const [amcTotalPages, setAmcTotalPages] = useState(1)
  const [amcTotal, setAmcTotal] = useState(0)
  const AMC_PAGE_LIMIT = 20

  // AMC detail modal
  const [amcDetailItem, setAmcDetailItem] = useState<AmcQuarterItem | null>(null)
  const [startingAmcService, setStartingAmcService] = useState(false)
  const [amcDetailReadOnly, setAmcDetailReadOnly] = useState(false)

  // Individual service visits (Maintenance tab)
  const [individualAssignments, setIndividualAssignments] = useState<MachineAssignment[]>([])
  const [individualLoading, setIndividualLoading] = useState(false)

  // Service Calls (MachineAssignment)
  const [serviceAssignments, setServiceAssignments] = useState<MachineAssignment[]>([])
  const [serviceStats, setServiceStats] = useState<AssignmentStats | null>(null)
  const [serviceLoading, setServiceLoading] = useState(false)
  const [serviceDetailReadOnly, setServiceDetailReadOnly] = useState(false)
  const [serviceDetail, setServiceDetail] = useState<MachineAssignment | null>(null)
  const [serviceCheckIn, setServiceCheckIn] = useState<CheckInState>(null)
  const [serviceWorkDone, setServiceWorkDone] = useState("")
  const [serviceNotes, setServiceNotes] = useState("")
  const [serviceUpdating, setServiceUpdating] = useState(false)
  const [serviceShowComplete, setServiceShowComplete] = useState(false)

  // Inventory search suggestions for parts
  type InvSuggestion = { inventoryItemId: string; name: string; category: string; unit: string; unitPrice: number; availableQty: number }

  const [servicePartSuggestions, setServicePartSuggestions] = useState<InvSuggestion[]>([])
  const [servicePartDropdownOpen, setServicePartDropdownOpen] = useState(false)
  const [servicePartSearch, setServicePartSearch] = useState("")
  const [servicePartLoading, setServicePartLoading] = useState(false)
  const servicePartCacheRef = useRef<InvSuggestion[] | null>(null)

  const [amcCheckIn, setAmcCheckIn] = useState<CheckInState>(null)
  const [amcCheckInTime, setAmcCheckInTime] = useState<string | null>(null)
  const [amcWorkingSeconds, setAmcWorkingSeconds] = useState(0)
  const amcWorkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const amcSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const individualSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const serviceSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // AMC completion form
  const [amcShowComplete, setAmcShowComplete] = useState(false)
  const [amcCost, setAmcCost] = useState("")
  const [amcNotes, setAmcNotes] = useState("")
  const [amcBeforePhotos, setAmcBeforePhotos] = useState<string[]>([])
  const [amcAfterPhotos, setAmcAfterPhotos] = useState<string[]>([])
  const [amcParts, setAmcParts] = useState<Part[]>([])
  const [amcCompleting, setAmcCompleting] = useState(false)
  const [amcIsMarkedComplete, setAmcIsMarkedComplete] = useState(false)
  const [uploadingAmcImg, setUploadingAmcImg] = useState<"before" | "after" | null>(null)
  const [serviceCheckInCompleted, setServiceCheckInCompleted] = useState(false)
  const [serviceIsMarkedComplete, setServiceIsMarkedComplete] = useState(false)

  // AMC map (inside detail modal)
  const [amcMapLoaded, setAmcMapLoaded] = useState(false)
  const amcMapRef = useRef<HTMLDivElement>(null)
  const amcMapInstanceRef = useRef<any>(null)
  // AMC standalone map modal
  const [amcMapRecord, setAmcMapRecord] = useState<typeof amcDetailItem>(null)
  const [amcMapFullscreen, setAmcMapFullscreen] = useState(false)
  const [amcMapDistance, setAmcMapDistance] = useState<string | null>(null)
  const [amcMapDuration, setAmcMapDuration] = useState<string | null>(null)
  const [amcMapUserLocation, setAmcMapUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [amcMapModalLoaded, setAmcMapModalLoaded] = useState(false)
  const [amcMapCheckingIn, setAmcMapCheckingIn] = useState(false)
  const amcMapModalRef = useRef<HTMLDivElement>(null)
  const amcMapModalInstanceRef = useRef<any>(null)

  // AMC view-only detail (fetched by amcId + quarter)
  const [amcViewDetail, setAmcViewDetail] = useState<any | null>(null)
  const [amcViewDetailLoading, setAmcViewDetailLoading] = useState(false)
  const [amcViewImageUrl, setAmcViewImageUrl] = useState<string | null>(null)

  // Session history
  const [serviceSessionHistory, setServiceSessionHistory] = useState<any[]>([])
  const [serviceSessionHistoryLoading, setServiceSessionHistoryLoading] = useState(false)
  const [amcSessionHistory, setAmcSessionHistory] = useState<any[]>([])
  const [amcSessionHistoryLoading, setAmcSessionHistoryLoading] = useState(false)

  // Service call break + working timer
  const [serviceOnBreak, setServiceOnBreak] = useState(false)
  const [serviceBreakStartedAt, setServiceBreakStartedAt] = useState<Date | null>(null)
  const [serviceBreakMinutes, setServiceBreakMinutes] = useState(0)
  const [serviceBreakElapsed, setServiceBreakElapsed] = useState(0)
  const serviceBreakTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [serviceWorkingSeconds, setServiceWorkingSeconds] = useState(0)
  const serviceWorkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Service call full detail (fetched separately from list)
  const [serviceDetailFull, setServiceDetailFull] = useState<FullServiceAssignment | null>(null)
  const [serviceDetailLoading, setServiceDetailLoading] = useState(false)

  // Service call photos
  const [uploadingServiceImg, setUploadingServiceImg] = useState<"before" | "after" | null>(null)
  const [viewServiceImageUrl, setViewServiceImageUrl] = useState<string | null>(null)

  // Service call parts
  const [serviceParts, setServiceParts] = useState<Part[]>([])
  const [showAddServicePart, setShowAddServicePart] = useState(false)
  const [newServicePartName, setNewServicePartName] = useState("")
  const [newServicePartQty, setNewServicePartQty] = useState("1")
  const [newServicePartPrice, setNewServicePartPrice] = useState("")

  // Service call sub-filter
  const [serviceTab, setServiceTab] = useState<"all" | "overdue" | "active" | "done">("all")
  const [serviceSearch, setServiceSearch] = useState("")
  const [servicePage, setServicePage] = useState(1)
  const [serviceTotalPages, setServiceTotalPages] = useState(1)
  const [serviceTotal, setServiceTotal] = useState(0)
  const SERVICE_PAGE_LIMIT = 20

  // Service cost (for mark-complete form)
  const [serviceCost, setServiceCost] = useState("")

  // Service map modal states
  const [serviceMapRecord, setServiceMapRecord] = useState<MachineAssignment | null>(null)
  const [serviceMapFullscreen, setServiceMapFullscreen] = useState(false)
  const [serviceMapCheckingIn, setServiceMapCheckingIn] = useState(false)
  const [serviceMapDistance, setServiceMapDistance] = useState<string | null>(null)
  const [serviceMapDuration, setServiceMapDuration] = useState<string | null>(null)
  const [serviceMapUserLocation, setServiceMapUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [serviceMapModalLoaded, setServiceMapModalLoaded] = useState(false)
  const serviceMapModalRef = useRef<HTMLDivElement>(null)
  const serviceMapModalInstanceRef = useRef<any>(null)
  const [serviceBeforePhotos, setServiceBeforePhotos] = useState<string[]>([])
  const [serviceAfterPhotos, setServiceAfterPhotos] = useState<string[]>([])
  const [serviceMapLoaded, setServiceMapLoaded] = useState(false)
  const serviceModalMapRef = useRef<HTMLDivElement>(null)
  const serviceModalMapInstanceRef = useRef<any>(null)

  // ── Auth ────────────────────────────────────────────────────────────────────

  const fetchUser = useCallback(async () => {
    try {
      const token = localStorage.getItem("workerToken")
      if (!token) { router.push("/workers/login"); return }
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`
      const res = await api.get("/api/workers/auth/me")
      setUser(res.data.data.user)
    } catch { router.push("/workers/login") }
  }, [router])

  // ── Data fetching ───────────────────────────────────────────────────────────

  const fetchIndividualAssignments = useCallback(async (statusFilter?: string, page = 1, searchVal?: string) => {
    setIndividualLoading(true)
    try {
      const apiStatus = statusFilter === "completed" ? "done" : (statusFilter || "all")
      const searchToUse = searchVal !== undefined ? searchVal : search
      const res = await api.post("/api/workers/maintenance-flow/assignments", {
        source: "Individual",
        status: apiStatus,
        page,
        limit: INDIVIDUAL_PAGE_LIMIT,
        ...(searchToUse ? { search: searchToUse } : {}),
      })
      if (res.data.success) {
        if (page === 1) setIndividualAssignments(res.data.data || [])
        else setIndividualAssignments(prev => [...prev, ...(res.data.data || [])])
        if (res.data.pagination) {
          setIndividualPage(res.data.pagination.page)
          setIndividualTotalPages(res.data.pagination.totalPages)
          setIndividualTotal(res.data.pagination.total)
        }
      }
    } catch { /* silent */ }
    finally { setIndividualLoading(false) }
  }, [search])

  const fetchAmcItems = useCallback(async (filter?: string, page = 1, search?: string) => {
    setAmcLoading(true)
    try {
      const status = filter || amcFilter
      const searchVal = search !== undefined ? search : amcSearch
      const res = await api.post("/api/workers/amc", {
        status,
        page,
        limit: AMC_PAGE_LIMIT,
        ...(searchVal ? { search: searchVal } : {}),
      })
      if (res.data.success) {
        if (page === 1) {
          setAmcItems(res.data.data || [])
        } else {
          setAmcItems(prev => [...prev, ...(res.data.data || [])])
        }
        if (res.data.stats) setAmcStats(res.data.stats)
        if (res.data.pagination) {
          setAmcPage(res.data.pagination.page)
          setAmcTotalPages(res.data.pagination.totalPages)
          setAmcTotal(res.data.pagination.total)
        }
      }
    } catch { /* silent — AMC may not have assigned items */ }
    finally { setAmcLoading(false) }
  }, [amcFilter, amcSearch])

  const fetchServiceAssignments = useCallback(async (filter?: string, page = 1, searchVal?: string) => {
    setServiceLoading(true)
    try {
      const status = filter || serviceTab
      const searchToUse = searchVal !== undefined ? searchVal : serviceSearch
      const res = await api.post("/api/workers/maintenance-flow/assignments", {
        source: "Service",
        status,
        page,
        limit: SERVICE_PAGE_LIMIT,
        ...(searchToUse ? { search: searchToUse } : {}),
      })
      if (res.data.success) {
        if (page === 1) setServiceAssignments(res.data.data || [])
        else setServiceAssignments(prev => [...prev, ...(res.data.data || [])])
        if (res.data.stats) setServiceStats(res.data.stats)
        if (res.data.pagination) {
          setServicePage(res.data.pagination.page)
          setServiceTotalPages(res.data.pagination.totalPages)
          setServiceTotal(res.data.pagination.total)
        }
      }
    } catch { /* silent */ }
    finally { setServiceLoading(false) }
  }, [serviceTab, serviceSearch])

  const tabSwitchedRef = useRef(false)

  useEffect(() => { fetchUser() }, [fetchUser])
  // Fetch on mount
  useEffect(() => { fetchIndividualAssignments("all", 1, "") }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fetchAmcItems() }, [fetchAmcItems])
  useEffect(() => { fetchServiceAssignments("all", 1, "") }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Refresh active tab data when user switches tabs (skip first render to avoid double fetch)
  useEffect(() => {
    if (!tabSwitchedRef.current) { tabSwitchedRef.current = true; return }
    if (mainTab === "maintenance") { setIndividualPage(1); fetchIndividualAssignments(tab, 1, search) }
    if (mainTab === "amc") fetchAmcItems()
    if (mainTab === "service") { setServicePage(1); fetchServiceAssignments(serviceTab, 1, serviceSearch) }
  }, [mainTab]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when maintenance sub-tab changes
  useEffect(() => {
    if (mainTab === "maintenance") { setIndividualPage(1); fetchIndividualAssignments(tab, 1, search) }
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when Individual search changes (debounced)
  useEffect(() => {
    if (mainTab !== "maintenance") return
    if (individualSearchTimerRef.current) clearTimeout(individualSearchTimerRef.current)
    individualSearchTimerRef.current = setTimeout(() => {
      setIndividualPage(1)
      fetchIndividualAssignments(tab, 1, search)
    }, 400)
    return () => { if (individualSearchTimerRef.current) clearTimeout(individualSearchTimerRef.current) }
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when AMC filter changes
  useEffect(() => { if (mainTab === "amc") { setAmcPage(1); fetchAmcItems(amcFilter, 1, amcSearch) } }, [amcFilter]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when AMC search changes (debounced)
  useEffect(() => {
    if (mainTab !== "amc") return
    if (amcSearchTimerRef.current) clearTimeout(amcSearchTimerRef.current)
    amcSearchTimerRef.current = setTimeout(() => {
      setAmcPage(1)
      fetchAmcItems(amcFilter, 1, amcSearch)
    }, 400)
    return () => { if (amcSearchTimerRef.current) clearTimeout(amcSearchTimerRef.current) }
  }, [amcSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when Service tab filter changes
  useEffect(() => { if (mainTab === "service") { setServicePage(1); fetchServiceAssignments(serviceTab, 1, serviceSearch) } }, [serviceTab]) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch when Service search changes (debounced)
  useEffect(() => {
    if (mainTab !== "service") return
    if (serviceSearchTimerRef.current) clearTimeout(serviceSearchTimerRef.current)
    serviceSearchTimerRef.current = setTimeout(() => {
      setServicePage(1)
      fetchServiceAssignments(serviceTab, 1, serviceSearch)
    }, 400)
    return () => { if (serviceSearchTimerRef.current) clearTimeout(serviceSearchTimerRef.current) }
  }, [serviceSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  // Inventory search — service parts (cached: no API call on reopen if no search)
  useEffect(() => {
    if (!servicePartDropdownOpen) return
    if (!servicePartSearch.trim() && servicePartCacheRef.current !== null) {
      setServicePartSuggestions(servicePartCacheRef.current)
      return
    }
    const t = setTimeout(async () => {
      setServicePartLoading(true)
      try {
        const res = await api.get(`/api/workers/inventory/search?q=${encodeURIComponent(servicePartSearch.trim())}`, { suppressErrorToast: true } as any)
        const data: InvSuggestion[] = res.data.data || []
        setServicePartSuggestions(data)
        if (!servicePartSearch.trim()) servicePartCacheRef.current = data
      } catch { setServicePartSuggestions([]) }
      finally { setServicePartLoading(false) }
    }, servicePartSearch.trim() ? 250 : 0)
    return () => clearTimeout(t)
  }, [servicePartSearch, servicePartDropdownOpen])

  // Service call break elapsed timer
  useEffect(() => {
    if (serviceOnBreak && serviceBreakStartedAt) {
      if (serviceBreakTimerRef.current) clearInterval(serviceBreakTimerRef.current)
      serviceBreakTimerRef.current = setInterval(() => {
        setServiceBreakElapsed(Math.floor((Date.now() - serviceBreakStartedAt.getTime()) / 1000))
      }, 1000)
    } else {
      if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
    }
    return () => { if (serviceBreakTimerRef.current) clearInterval(serviceBreakTimerRef.current) }
  }, [serviceOnBreak, serviceBreakStartedAt])

  // Service call working timer — uses persisted check-in time and break state
  useEffect(() => {
    const a = serviceDetail
    if (a?.status === "in_progress") {
      const startIso = a.checkInTime || a.visitDate
      if (startIso) {
        const startMs = new Date(startIso).getTime()
        const tick = () => {
          const totalSecs = Math.floor((Date.now() - startMs) / 1000)
          const breakSecs = serviceBreakMinutes * 60 + (serviceOnBreak && serviceBreakStartedAt
            ? Math.floor((Date.now() - serviceBreakStartedAt.getTime()) / 1000) : 0)
          setServiceWorkingSeconds(Math.max(0, totalSecs - breakSecs))
        }
        tick()
        if (serviceWorkTimerRef.current) clearInterval(serviceWorkTimerRef.current)
        serviceWorkTimerRef.current = setInterval(tick, 1000)
      }
    } else {
      if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
      setServiceWorkingSeconds(0)
    }
    return () => { if (serviceWorkTimerRef.current) clearInterval(serviceWorkTimerRef.current) }
  }, [serviceDetail?.status, serviceDetail?.checkInTime, serviceDetail?.visitDate, serviceDetail?.id, serviceBreakMinutes, serviceOnBreak, serviceBreakStartedAt])

  const handleLogout = () => { localStorage.removeItem("workerToken"); router.push("/workers/login") }

  // ── Google Maps loader (shared) ─────────────────────────────────────────────
  useEffect(() => {
    if ((window as any).google?.maps) { setAmcMapLoaded(true); setAmcMapModalLoaded(true); setServiceMapModalLoaded(true); setServiceMapLoaded(true); return }
    const existing = document.querySelector('script[src*="maps.googleapis.com"]')
    if (existing) {
      existing.addEventListener("load", () => { setAmcMapLoaded(true); setAmcMapModalLoaded(true); setServiceMapModalLoaded(true); setServiceMapLoaded(true) })
      return
    }
    const script = document.createElement("script")
    script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`
    script.async = true; script.defer = true
    script.onload = () => { setAmcMapLoaded(true); setAmcMapModalLoaded(true); setServiceMapModalLoaded(true); setServiceMapLoaded(true) }
    document.head.appendChild(script)
  }, [])

  // ── AMC map modal: get user location ────────────────────────────────────────
  useEffect(() => {
    if (!amcMapRecord) return
    setAmcMapDistance(null); setAmcMapDuration(null)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        p => setAmcMapUserLocation({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => {}
      )
    }
  }, [amcMapRecord?.amcId, amcMapRecord?.quarter])

  // ── AMC map modal: init map ──────────────────────────────────────────────────
  useEffect(() => {
    if (!amcMapModalLoaded || !amcMapRecord || !amcMapModalRef.current) return
    const siteLat = amcMapRecord.siteLatitude ? Number(amcMapRecord.siteLatitude) : null
    const siteLng = amcMapRecord.siteLongitude ? Number(amcMapRecord.siteLongitude) : null
    if (!siteLat || !siteLng) return
    const google = (window as any).google
    amcMapModalInstanceRef.current = null
    const map = new google.maps.Map(amcMapModalRef.current, {
      zoom: 15, center: { lat: siteLat, lng: siteLng }, mapTypeId: "roadmap",
      styles: [{ featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] }],
    })
    amcMapModalInstanceRef.current = map
    new google.maps.Marker({
      position: { lat: siteLat, lng: siteLng }, map,
      title: amcMapRecord.siteAddress || "Site",
      icon: { url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ef4444"/></svg>`), scaledSize: new google.maps.Size(32, 32), anchor: new google.maps.Point(16, 32) },
    })
    if (amcMapUserLocation) {
      new google.maps.Marker({
        position: amcMapUserLocation, map, title: "Your Location",
        icon: { url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#3b82f6"/></svg>`), scaledSize: new google.maps.Size(24, 24), anchor: new google.maps.Point(12, 24) },
      })
      const ds = new google.maps.DirectionsService()
      const dr = new google.maps.DirectionsRenderer({ suppressMarkers: true, polylineOptions: { strokeColor: "#3b82f6", strokeWeight: 4 } })
      dr.setMap(map)
      ds.route({ origin: amcMapUserLocation, destination: { lat: siteLat, lng: siteLng }, travelMode: google.maps.TravelMode.DRIVING }, (result: any, status: any) => {
        if (status === "OK") {
          dr.setDirections(result)
          const leg = result.routes?.[0]?.legs?.[0]
          if (leg) { setAmcMapDistance(leg.distance?.text ?? null); setAmcMapDuration(leg.duration?.text ?? null) }
        }
      })
    }
  }, [amcMapModalLoaded, amcMapRecord?.amcId, amcMapRecord?.quarter, amcMapUserLocation])

  // ── AMC map modal: check-in handler ─────────────────────────────────────────
  const handleAmcMapCheckIn = async () => {
    if (!amcMapRecord) return
    setAmcMapCheckingIn(true)
    const loc = await getCurrentLocation()
    if (!loc) { toast.error("Location access denied"); setAmcMapCheckingIn(false); return }
    try {
      await api.post(`/api/workers/amc/${amcMapRecord.amcId}/checkin`, {
        quarter: amcMapRecord.quarter, latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy,
      })
      toast.success("Checked in! Work started.")
      setAmcMapRecord(null)
      fetchAmcItems()
    } catch (err: any) {
      const msg = err?.response?.data?.error
      if (err?.response?.status === 409 || err?.response?.data?.errorType === "already_checked_in") {
        toast.error(msg || "You are already checked in to another task.")
      } else {
        toast.error(msg || "Check-in failed")
      }
    } finally { setAmcMapCheckingIn(false) }
  }

  // ── Service map modal: get user location + re-trigger map load if API already ready
  useEffect(() => {
    if (!serviceMapRecord) { serviceMapModalInstanceRef.current = null; return }
    setServiceMapDistance(null); setServiceMapDuration(null)
    if ((window as any).google?.maps) setServiceMapModalLoaded(true)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        setServiceMapUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      }, () => {})
    }
  }, [serviceMapRecord?.id])

  // ── Service map modal: init map ──────────────────────────────────────────────
  useEffect(() => {
    if (!serviceMapModalLoaded || !serviceMapRecord || !serviceMapModalRef.current) return
    const lat = serviceMapRecord.machineContract?.latitude ?? null
    const lng = serviceMapRecord.machineContract?.longitude ?? null
    if (!lat || !lng) return
    const map = new (window as any).google.maps.Map(serviceMapModalRef.current, {
      center: { lat: Number(lat), lng: Number(lng) },
      zoom: 15,
      disableDefaultUI: true,
      zoomControl: true,
    })
    serviceMapModalInstanceRef.current = map
    new (window as any).google.maps.Marker({
      position: { lat: Number(lat), lng: Number(lng) },
      map,
      title: serviceMapRecord.machineContract?.location || "Site",
    })
    if (serviceMapUserLocation) {
      new (window as any).google.maps.Marker({
        position: serviceMapUserLocation,
        map,
        icon: { path: (window as any).google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#4285F4", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 },
        title: "Your location",
      })
    }
  }, [serviceMapModalLoaded, serviceMapRecord?.id, serviceMapUserLocation])

  // ── Service detail modal: init embedded map ──────────────────────────────────
  useEffect(() => {
    if (!serviceMapLoaded || !serviceDetail || !serviceModalMapRef.current) return
    const lat = serviceDetail.machineContract?.latitude ?? null
    const lng = serviceDetail.machineContract?.longitude ?? null
    if (!lat || !lng) return
    if (serviceModalMapInstanceRef.current) return
    const map = new (window as any).google.maps.Map(serviceModalMapRef.current, {
      center: { lat: Number(lat), lng: Number(lng) },
      zoom: 15,
      disableDefaultUI: true,
      zoomControl: true,
    })
    serviceModalMapInstanceRef.current = map
    new (window as any).google.maps.Marker({
      position: { lat: Number(lat), lng: Number(lng) },
      map,
      title: serviceDetail.machineContract?.location || "Site",
    })
  }, [serviceMapLoaded, serviceDetail?.id])

  // Reset service detail map instance when modal closes; re-trigger load if API already available
  useEffect(() => {
    if (!serviceDetail) {
      serviceModalMapInstanceRef.current = null
      setServiceMapLoaded(false)
    } else {
      if ((window as any).google?.maps) setServiceMapLoaded(true)
    }
  }, [serviceDetail])

  // ── AMC map init — runs when modal opens with valid coords ──────────────────
  useEffect(() => {
    if (!amcMapLoaded || !amcDetailItem?.siteLatitude || !amcDetailItem?.siteLongitude || !amcMapRef.current) return
    const google = (window as any).google
    const siteLat = Number(amcDetailItem.siteLatitude)
    const siteLng = Number(amcDetailItem.siteLongitude)
    amcMapInstanceRef.current = null
    const map = new google.maps.Map(amcMapRef.current, {
      zoom: 15,
      center: { lat: siteLat, lng: siteLng },
      mapTypeId: "roadmap",
      styles: [{ featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] }],
    })
    amcMapInstanceRef.current = map
    // Site marker (red)
    new google.maps.Marker({
      position: { lat: siteLat, lng: siteLng },
      map,
      title: amcDetailItem.siteAddress || "Site",
      icon: {
        url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ef4444"/></svg>`),
        scaledSize: new google.maps.Size(32, 32),
        anchor: new google.maps.Point(16, 32),
      },
    })
    // Worker location marker (blue) + route
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        const wLat = pos.coords.latitude; const wLng = pos.coords.longitude
        new google.maps.Marker({
          position: { lat: wLat, lng: wLng },
          map,
          title: "Your Location",
          icon: {
            url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#3b82f6"/></svg>`),
            scaledSize: new google.maps.Size(24, 24),
            anchor: new google.maps.Point(12, 24),
          },
        })
        const ds = new google.maps.DirectionsService()
        const dr = new google.maps.DirectionsRenderer({ suppressMarkers: true, polylineOptions: { strokeColor: "#3b82f6", strokeWeight: 4 } })
        dr.setMap(map)
        ds.route({ origin: { lat: wLat, lng: wLng }, destination: { lat: siteLat, lng: siteLng }, travelMode: google.maps.TravelMode.DRIVING }, (result: any, status: any) => {
          if (status === "OK") dr.setDirections(result)
        })
      }, () => {})
    }
  }, [amcMapLoaded, amcDetailItem?.amcId, amcDetailItem?.siteLatitude, amcDetailItem?.siteLongitude])

  // ── Service map modal: check-in handler ─────────────────────────────────────
  const handleServiceMapCheckIn = async () => {
    const a = serviceMapRecord
    if (!a) return
    setServiceMapCheckingIn(true)
    const loc = await getCurrentLocation()
    if (!loc) {
      toast.error("Location access denied. Please enable location services.")
      setServiceMapCheckingIn(false)
      return
    }
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${a.id}/checkin`, {
        latitude: loc.latitude,
        longitude: loc.longitude,
        accuracy: loc.accuracy,
      })
      if (res.data.success) {
        toast.success("Checked in! Work started.")
        setServiceMapRecord(null)
        fetchIndividualAssignments(tab, 1, search)
        fetchServiceAssignments(serviceTab, 1, serviceSearch)
      } else if (res.data.errorType === "already_checked_in") {
        toast.error(res.data.error)
      } else {
        toast.error(res.data.error || "Check-in failed")
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error
      if (err?.response?.status === 409) {
        toast.error(msg || "You are already checked in to another task.")
        return
      }
      toast.error(msg || "Check-in failed")
    } finally {
      setServiceMapCheckingIn(false)
    }
  }

  // ── Service photo upload ─────────────────────────────────────────────────────
  const handleServiceUploadPhoto = async (file: File, type: "before" | "after") => {
    if (!serviceDetail) return
    setUploadingServiceImg(type)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", type)
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/images`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      if (res.data.success && res.data.data?.url) {
        if (type === "before") setServiceBeforePhotos(p => [...p, res.data.data.url])
        else setServiceAfterPhotos(p => [...p, res.data.data.url])
      }
    } catch { toast.error("Failed to upload photo") }
    finally { setUploadingServiceImg(null) }
  }

  // ── AMC photo upload ─────────────────────────────────────────────────────────
  const handleUploadAmcImage = async (type: "before" | "after", file: File) => {
    if (!amcDetailItem) return
    setUploadingAmcImg(type)
    const fd = new FormData()
    fd.append("file", file)
    fd.append("type", type)
    try {
      const res = await api.post(`/api/workers/amc/${amcDetailItem.amcId}/images`, fd)
      if (res.data.success && res.data.url) {
        if (type === "before") setAmcBeforePhotos(p => [...p, res.data.url])
        else setAmcAfterPhotos(p => [...p, res.data.url])
        toast.success("Photo uploaded")
      } else toast.error("Upload failed")
    } catch { toast.error("Upload failed") }
    finally { setUploadingAmcImg(null) }
  }

  // ── AMC mark as complete ──────────────────────────────────────────────────────
  const handleAmcMarkComplete = async (item: AmcQuarterItem) => {
    if (!amcCheckInTime) { toast.error("Check in first"); return }
    if (amcBeforePhotos.length === 0) { toast.error("Add at least one before-service photo"); return }
    if (amcAfterPhotos.length === 0) { toast.error("Add at least one after-service photo"); return }
    setAmcCompleting(true)
    const loc = await getCurrentLocation()
    try {
      const res = await api.post(`/api/workers/amc/${item.amcId}/mark-complete`, {
        quarter: item.quarter,
        checkInTime: amcCheckInTime,
        cost: amcCost ? Number(amcCost) : undefined,
        completionNotes: amcNotes.trim() || undefined,
        beforePhotos: amcBeforePhotos,
        afterPhotos: amcAfterPhotos,
        partsUsed: amcParts.length > 0 ? amcParts : undefined,
        ...(loc ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
      })
      if (res.data.success) {
        const d = res.data.data
        const hrs = Math.floor(d.timeTaken / 60); const mins = d.timeTaken % 60
        toast.success(`Task marked complete! Time: ${hrs > 0 ? `${hrs}h ` : ""}${mins}m`)
        setAmcShowComplete(false)
        setAmcIsMarkedComplete(true)
        fetchAmcItems()
      }
    } catch { toast.error("Failed to mark task as complete") }
    finally { setAmcCompleting(false) }
  }

  // ── AMC checkout ─────────────────────────────────────────────────────────────
  const handleAmcCheckout = async (item: AmcQuarterItem) => {
    setAmcCompleting(true)
    const loc = await getCurrentLocation()
    try {
      const res = await api.post(`/api/workers/amc/${item.amcId}/checkout`, {
        quarter: item.quarter,
        ...(loc ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
      })
      if (res.data.success) {
        const d = res.data.data
        if (d.finalStatus === "done") {
          toast.success("Checked out! Service marked as done.")
          if (d.invoiceId) toast.info("Draft invoice created")
        } else {
          toast.success("Checked out. You can check in again later to complete this task.")
        }
        // Reset all AMC state
        if (amcWorkTimerRef.current) { clearInterval(amcWorkTimerRef.current); amcWorkTimerRef.current = null }
        setAmcDetailItem(null); setAmcCheckIn(null); setAmcCheckInTime(null)
        setAmcWorkingSeconds(0); setAmcShowComplete(false); setAmcIsMarkedComplete(false)
        setAmcCost(""); setAmcNotes(""); setAmcBeforePhotos([]); setAmcAfterPhotos([]); setAmcParts([])
        fetchAmcItems()
      }
    } catch { toast.error("Failed to checkout") }
    finally { setAmcCompleting(false) }
  }

  // ── AMC View Details (fetches single quarter detail from AMC) ───────────────
  const handleAmcViewDetails = async (item: AmcQuarterItem) => {
    setAmcViewDetailLoading(true)
    setAmcSessionHistory([])
    try {
      const res = await api.get(`/api/workers/amc/${item.amcId}?quarter=${item.quarter}`)
      if (res.data.success) setAmcViewDetail(res.data.data)
      // fetch session history in background
      fetchAmcSessionHistory(item.amcId, item.quarter)
    } catch { toast.error("Failed to load details") }
    finally { setAmcViewDetailLoading(false) }
  }

  const fetchAmcSessionHistory = async (amcId: string, quarter: string) => {
    setAmcSessionHistoryLoading(true)
    try {
      const res = await api.get(`/api/workers/amc/history?amcId=${amcId}&quarter=${quarter}`, { suppressErrorToast: true } as any)
      if (res.data.success) setAmcSessionHistory(res.data.data.sessions ?? [])
    } catch { /* silent */ }
    finally { setAmcSessionHistoryLoading(false) }
  }

  const fetchServiceSessionHistory = async (id: string) => {
    setServiceSessionHistoryLoading(true)
    setServiceSessionHistory([])
    try {
      const res = await api.get(`/api/workers/maintenance-flow/assignments/${id}/history`, { suppressErrorToast: true } as any)
      if (res.data.success) setServiceSessionHistory(res.data.data.sessions ?? [])
    } catch { /* silent */ }
    finally { setServiceSessionHistoryLoading(false) }
  }

  // ── Service Assignment handlers ──────────────────────────────────────────────

  const handleServiceCheckIn = async () => {
    if (!serviceDetail) return
    setServiceCheckIn("loading")
    const loc = await getCurrentLocation()
    if (!loc) {
      toast.error("Location access denied. Please enable location services.")
      setServiceCheckIn(null)
      return
    }
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/checkin`, {
        latitude: loc.latitude,
        longitude: loc.longitude,
        accuracy: loc.accuracy,
      })
      if (res.data.success) {
        const d = res.data.data
        const loc_data = d.location
        const checkInIso = d.checkInTime
        const ci: CheckInVerification = {
          isWithinRadius: loc_data.isWithinRadius ?? true,
          distance: loc_data.distance ?? null,
          radius: loc_data.radius ?? null,
          accuracy: loc.accuracy ?? null,
          message: loc_data.message,
          hasProjectCoords: loc_data.siteLatitude !== null,
          lat: loc.latitude, lng: loc.longitude,
        }
        setServiceCheckIn(ci)
        if (loc_data.isWithinRadius === false) toast.warning(loc_data.message)
        else toast.success("Checked in! Work started.")
        // Directly mark as checked-in — no second step needed (API already sets in_progress + checkInTime)
        setServiceCheckInCompleted(true)
        setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null); setServiceBreakElapsed(0)
        const startMs = new Date(checkInIso).getTime()
        if (serviceWorkTimerRef.current) clearInterval(serviceWorkTimerRef.current)
        serviceWorkTimerRef.current = setInterval(() => setServiceWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
        // Close modal + refresh cards
        setServiceDetail(null)
        setServiceShowComplete(false)
        fetchIndividualAssignments(tab, 1, search)
        fetchServiceAssignments(serviceTab, 1, serviceSearch)
        return
      }
    } catch (err: any) {
      if (err?.response?.status === 409 || err?.response?.data?.errorType === "already_checked_in") {
        toast.error(err?.response?.data?.error || "You are already checked in to another task.")
        setServiceCheckIn(null)
        return
      }
    }
    // Fallback: no coords on server — still allow check-in
    setServiceCheckInCompleted(true)
    setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null); setServiceBreakElapsed(0)
    const startMs = Date.now()
    if (serviceWorkTimerRef.current) clearInterval(serviceWorkTimerRef.current)
    serviceWorkTimerRef.current = setInterval(() => setServiceWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
    toast.success("Location recorded! Work started.")
    setServiceDetail(null)
    setServiceShowComplete(false)
    fetchIndividualAssignments(tab, 1, search)
    fetchServiceAssignments(serviceTab, 1, serviceSearch)
  }

  const handleServiceClockIn = async () => {
    // Kept for backwards compat — not used in new flow (checkin does everything in one step)
  }

  const handleServiceBreakStart = async () => {
    if (!serviceDetail) return
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/break`, { action: "start" }, { suppressErrorToast: true } as any)
      const startedAt = res.data.data?.breakStartedAt ? new Date(res.data.data.breakStartedAt) : new Date()
      setServiceOnBreak(true); setServiceBreakStartedAt(startedAt); setServiceBreakElapsed(0)
      setServiceDetail(prev => prev ? { ...prev, breakStartedAt: startedAt.toISOString() } : prev)
      toast.success("Break started")
    } catch { toast.error("Failed to start break") }
  }

  const handleServiceBreakEnd = async () => {
    if (!serviceDetail || !serviceBreakStartedAt) return
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/break`, { action: "end" }, { suppressErrorToast: true } as any)
      const total = res.data.data?.breakMinutes ?? serviceBreakMinutes
      const elapsed = res.data.data?.addedMinutes ?? Math.round((Date.now() - serviceBreakStartedAt.getTime()) / 60000)
      setServiceOnBreak(false); setServiceBreakMinutes(total); setServiceBreakStartedAt(null); setServiceBreakElapsed(0)
      setServiceDetail(prev => prev ? { ...prev, breakMinutes: total, breakStartedAt: null } : prev)
      toast.success(`Break ended — ${elapsed}m added`)
    } catch { toast.error("Failed to end break") }
  }

  const handleAmcCheckIn = async () => {
    const item = amcDetailItem
    if (!item) return
    setAmcCheckIn("loading")
    const loc = await getCurrentLocation()
    if (!loc) {
      toast.error("Location access denied. Please enable location services.")
      setAmcCheckIn(null)
      return
    }
    try {
      const res = await api.post(`/api/workers/amc/${item.amcId}/checkin`, {
        quarter: item.quarter,
        latitude: loc.latitude,
        longitude: loc.longitude,
        accuracy: loc.accuracy,
      })
      if (res.data.success) {
        const d = res.data.data
        const loc_data = d.location
        setAmcCheckInTime(d.checkInTime)
        setAmcCheckIn({
          isWithinRadius: loc_data.isWithinRadius ?? true,
          distance: loc_data.distance ?? null,
          radius: loc_data.radius ?? null,
          accuracy: loc.accuracy ?? null,
          message: loc_data.message,
          hasProjectCoords: loc_data.siteLatitude !== null,
          lat: loc.latitude, lng: loc.longitude,
        })
        if (loc_data.isWithinRadius === false) toast.warning(loc_data.message)
        else toast.success("Checked in! Location recorded.")
        // Start working timer
        const startMs = new Date(d.checkInTime).getTime()
        if (amcWorkTimerRef.current) clearInterval(amcWorkTimerRef.current)
        amcWorkTimerRef.current = setInterval(() => {
          setAmcWorkingSeconds(Math.floor((Date.now() - startMs) / 1000))
        }, 1000)
        // Refresh card list so state updates
        fetchAmcItems()
      } else if (res.data.errorType === "already_checked_in") {
        toast.error(res.data.error)
        setAmcCheckIn(null)
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error
      if (err?.response?.status === 409 || err?.response?.data?.errorType === "already_checked_in") {
        toast.error(msg || "You are already checked in to another task.")
        setAmcCheckIn(null)
        return
      }
      // fallback: record GPS without server verification
      setAmcCheckInTime(new Date().toISOString())
      setAmcCheckIn({
        isWithinRadius: true, distance: null, radius: null,
        accuracy: loc.accuracy ?? null, message: "GPS location recorded",
        hasProjectCoords: false, lat: loc.latitude, lng: loc.longitude,
      })
      toast.success("Location recorded!")
    }
  }

  const handleServiceComplete = async () => {
    if (!serviceDetail) return
    if (!canServiceComplete) {
      toast.error(serviceCompleteBlockReason || "Complete required service details first")
      return
    }
    setServiceUpdating(true)
    try {
      const ci = (serviceCheckIn && serviceCheckIn !== "loading") ? serviceCheckIn as CheckInVerification : null
      const savedLocation = serviceDetail.checkInLocation
      const startIso = serviceDetail.checkInTime || serviceDetail.visitDate
      const loc = await getCurrentLocation()

      const beforeUrls = serviceBeforePhotos.length > 0 ? serviceBeforePhotos : (serviceDetailFull?.beforeImages || []).map((i: any) => i.url)
      const afterUrls = serviceAfterPhotos.length > 0 ? serviceAfterPhotos : (serviceDetailFull?.afterImages || []).map((i: any) => i.url)
      const payload: any = {
        checkInTime: startIso || new Date().toISOString(),
        completionNotes: [serviceWorkDone.trim(), serviceNotes.trim()].filter(Boolean).join("\n") || undefined,
        beforePhotos: beforeUrls.length > 0 ? beforeUrls : undefined,
        afterPhotos: afterUrls.length > 0 ? afterUrls : undefined,
        cost: serviceCost ? Number(serviceCost) : undefined,
        partsReplaced: serviceParts.length > 0 ? serviceParts : undefined,
        ...(loc
          ? { latitude: loc.latitude, longitude: loc.longitude }
          : ci
          ? { latitude: ci.lat, longitude: ci.lng }
          : savedLocation
          ? { latitude: savedLocation.lat, longitude: savedLocation.lng }
          : {}),
      }
      await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/mark-complete`, payload)
      toast.success("Task marked complete! Tap Checkout to finalize.")
      setServiceShowComplete(false)
      setServiceIsMarkedComplete(true)
      fetchServiceAssignments(serviceTab, 1, serviceSearch)
    } catch { toast.error("Failed to mark service as complete") }
    finally { setServiceUpdating(false) }
  }

  const handleServiceCheckout = async () => {
    if (!serviceDetail) return
    setServiceUpdating(true)
    try {
      const loc = await getCurrentLocation()
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/checkout`, {
        ...(loc ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
      })
      if (res.data.success) {
        const d = res.data.data
        if (d.finalStatus === "done") {
          toast.success(d.timeTaken ? `Service done! Time: ${Math.floor(d.timeTaken / 60)}h ${d.timeTaken % 60}m` : "Service completed!")
        } else {
          toast.success("Checked out. You can check in again later to complete this task.")
        }
      }
      setServiceDetail(null); setServiceDetailFull(null); setServiceShowComplete(false)
      setServiceWorkDone(""); setServiceNotes(""); setServiceCheckIn(null); setServiceParts([])
      setServiceIsMarkedComplete(false)
      setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
      if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
      if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
      fetchIndividualAssignments(tab, 1, search)
      fetchServiceAssignments(serviceTab, 1, serviceSearch)
    } catch { toast.error("Failed to checkout") }
    finally { setServiceUpdating(false) }
  }

  // ── Service full detail fetch ────────────────────────────────────────────────

  const fetchServiceDetail = useCallback(async (id: string) => {
    setServiceDetailLoading(true)
    try {
      const res = await api.get(`/api/workers/maintenance-flow/assignments/${id}`)
      if (res.data.success) {
        const d = res.data.data
        setServiceDetailFull({
          ...d,
          beforeImages: Array.isArray(d.beforeImages) ? d.beforeImages : [],
          afterImages: Array.isArray(d.afterImages) ? d.afterImages : [],
          serviceHistory: Array.isArray(d.serviceEntries) ? d.serviceEntries : [],
        })
      }
      fetchServiceSessionHistory(id)
    } catch { /* silent */ }
    finally { setServiceDetailLoading(false) }
  }, [])

  // ── Service photo handlers ────────────────────────────────────────────────────

  const handleUploadServiceImage = async (type: "before" | "after", file: File) => {
    if (!serviceDetail) return
    setUploadingServiceImg(type)
    const fd = new FormData(); fd.append("file", file); fd.append("type", type)
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/images`, fd)
      if (res.data.success) {
        toast.success("Photo uploaded")
        setServiceDetailFull(prev => prev ? {
          ...prev,
          beforeImages: type === "before" ? res.data.images : prev.beforeImages,
          afterImages: type === "after" ? res.data.images : prev.afterImages,
        } : prev)
      } else toast.error(res.data.error || "Upload failed")
    } catch { toast.error("Upload failed") }
    finally { setUploadingServiceImg(null) }
  }

  const handleRemoveServiceImage = async (type: "before" | "after", filename: string) => {
    if (!serviceDetail) return
    try {
      const res = await api.post(`/api/workers/maintenance-flow/assignments/${serviceDetail.id}/images/remove`, { type, filename })
      if (res.data.success) {
        setServiceDetailFull(prev => prev ? {
          ...prev,
          beforeImages: type === "before" ? res.data.images : prev.beforeImages,
          afterImages: type === "after" ? res.data.images : prev.afterImages,
        } : prev)
      } else toast.error("Remove failed")
    } catch { toast.error("Remove failed") }
  }

  // ── Service parts handler ─────────────────────────────────────────────────────

  const handleAddServicePart = () => {
    const name = newServicePartName.trim()
    const qty = parseInt(newServicePartQty) || 1
    const unitPrice = parseFloat(newServicePartPrice) || 0
    if (!name) { toast.error("Select a part from inventory"); return }
    setServiceParts(p => [...p, { name, qty, unitPrice }])
    setNewServicePartName(""); setNewServicePartQty("1"); setNewServicePartPrice("")
    setServicePartSearch(""); setServicePartDropdownOpen(false)
    setShowAddServicePart(false)
  }

  // ── Filter ────────────────────────────────────────────────────────────────────

  // Service Calls tab: serviceAssignments already fetched with source=Service
  const serviceOnlyAssignments = serviceAssignments

  // Individual assignments — server already filters by search; use directly
  const filteredIndividual = individualAssignments

  const pendingCount = individualAssignments.filter(a => a.status === "pending").length
  const inProgressCount = individualAssignments.filter(a => a.status === "in_progress").length
  const activeCount = pendingCount + inProgressCount
  const overdueCount = individualAssignments.filter(a => a.isOverdue).length
  const amcPendingCount = amcItems.filter(a => !a.isDone).length
  const servicePendingCount = serviceOnlyAssignments.filter(a => a.status !== "done").length

  const canServiceComplete = serviceBeforePhotos.length >= 1 && serviceAfterPhotos.length >= 1
  const serviceCompleteBlockReason = serviceBeforePhotos.length < 1
    ? "Add at least 1 before photo"
    : serviceAfterPhotos.length < 1
    ? "Add at least 1 after photo"
    : null

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />
      <div className="lg:ml-64">
        <div className="max-w-7xl mx-auto px-4 py-6">

          {/* ── Header + Main Tab Switch ────────────────────────────────────── */}
          <div className="flex items-center justify-between mb-5 gap-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900">My Tasks</h1>
              <p className="text-sm text-gray-500 mt-0.5">Assigned to you</p>
            </div>
            <div className="flex rounded-xl border bg-white overflow-hidden shrink-0 shadow-sm">
              {MAIN_TABS.map(t => (
                <button
                  key={t.key}
                  onClick={() => setMainTab(t.key as any)}
                  className={`px-6 py-2.5 text-sm font-semibold transition-colors ${mainTab === t.key ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════ */}
          {/* MAINTENANCE TAB                                                   */}
          {/* ══════════════════════════════════════════════════════════════════ */}
          {mainTab === "maintenance" && (
            <>
              {!individualLoading && (
                <div className="grid grid-cols-4 gap-3 mb-5">
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                      <Calendar className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-blue-600 leading-none">{pendingCount}</p>
                      <p className="text-xs text-gray-500 mt-1">Pending</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5 text-orange-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-orange-500 leading-none">{inProgressCount}</p>
                      <p className="text-xs text-gray-500 mt-1">In Progress</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600 leading-none">{individualAssignments.filter(a => a.status === "done" || a.status === "completed").length}</p>
                      <p className="text-xs text-gray-500 mt-1">Completed</p>
                    </div>
                  </div>
                  <div className={`rounded-xl border p-4 flex items-center gap-3 shadow-sm ${overdueCount > 0 ? "bg-red-50 border-red-200" : "bg-white"}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${overdueCount > 0 ? "bg-red-100" : "bg-gray-50"}`}>
                      <AlertTriangle className={`h-5 w-5 ${overdueCount > 0 ? "text-red-600" : "text-gray-400"}`} />
                    </div>
                    <div>
                      <p className={`text-2xl font-bold leading-none ${overdueCount > 0 ? "text-red-600" : "text-gray-400"}`}>{overdueCount}</p>
                      <p className="text-xs text-gray-500 mt-1">Overdue</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input placeholder="Search equipment, project..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-white" />
                </div>
                <div className="flex rounded-lg border bg-white overflow-hidden shrink-0">
                  {STATUS_FILTER_TABS.map(t => (
                    <button
                      key={t.key} onClick={() => setTab(t.key as any)}
                      className={`px-4 py-2 text-sm font-medium transition-colors ${tab === t.key ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                    >
                      {t.label}
                      {t.key === "overdue" && overdueCount > 0 && (
                        <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${tab === "overdue" ? "bg-red-500 text-white" : "bg-red-100 text-red-600"}`}>{overdueCount}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {individualLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-gray-400" /></div>
              ) : filteredIndividual.length === 0 ? (
                <div className="text-center py-16">
                  <Wrench className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                  <p className="text-gray-500 font-medium">
                    {search ? "No tasks match your search" : tab === "active" ? "No active tasks" : tab === "completed" ? "No completed tasks" : "No tasks assigned"}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {/* Individual service assignments from maintenance-flow */}
                  {filteredIndividual.map(a => {
                    const isOverdue = a.isOverdue
                    const isDone = a.isDone ?? a.status === "done"
                    const isInProgress = a.isActive ?? (a.status === "in_progress")
                    const isCompleted = a.isCompleted ?? false
                    const isCheckedOut = a.isCheckedOut ?? false
                    const hasLocation = !!(a.machineContract?.latitude && a.machineContract?.longitude)
                    return (
                      <div
                        key={a.id}
                        className={`bg-white rounded-xl border overflow-hidden transition-all hover:shadow-md ${
                          isOverdue ? "border-red-200" : isInProgress ? "border-orange-200" : isDone ? "border-green-100" : "border-gray-200"
                        }`}
                      >
                        <div className={`h-1.5 w-full ${isOverdue ? "bg-red-500" : isInProgress ? "bg-orange-400" : isDone ? "bg-green-400" : "bg-blue-400"}`} />
                        <div className="p-4">
                          <div className="flex items-start gap-2.5">
                            <div className={`mt-0.5 shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                              isOverdue ? "bg-red-100" : isInProgress ? "bg-orange-100" : isDone ? "bg-green-100" : "bg-blue-50"
                            }`}>
                              {isDone ? <CheckCircle className="h-4.5 w-4.5 text-green-600" />
                                : isOverdue ? <AlertTriangle className="h-4.5 w-4.5 text-red-600" />
                                : isInProgress ? <Clock className="h-4.5 w-4.5 text-orange-600" />
                                : <Calendar className="h-4.5 w-4.5 text-blue-500" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-gray-900 text-sm leading-snug">{a.machineContract?.machineName || "Service Visit"}</h3>
                              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded-full font-medium ${
                                  isOverdue ? "bg-red-100 text-red-700" : isInProgress ? "bg-orange-100 text-orange-700"
                                  : isDone ? "bg-green-100 text-green-700" : "bg-blue-50 text-blue-700"
                                }`}>
                                  {isOverdue ? "Overdue" : isInProgress ? "In Progress" : isDone ? "Completed" : "Scheduled"}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded-full">
                                  Individual
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 pt-3 border-t border-gray-100 space-y-1.5">
                            {a.machineContract?.clientName && (
                              <div className="flex items-center gap-1.5 text-xs text-gray-600">
                                <Wrench className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="font-medium truncate">{a.machineContract.clientName}</span>
                                {a.machineContract.machineNo && (
                                  <>
                                    <span className="text-gray-400 shrink-0">·</span>
                                    <span className="text-gray-500 truncate">{a.machineContract.machineNo}</span>
                                  </>
                                )}
                              </div>
                            )}
                            {a.machineContract?.location && (
                              <div className="flex items-center gap-1 text-xs text-gray-500">
                                <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="truncate">{a.machineContract.location}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-3 flex-wrap">
                              {a.scheduledDate && (
                                <span className={`flex items-center gap-1 text-xs ${isOverdue ? "text-red-600 font-medium" : "text-gray-500"}`}>
                                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                                  {isOverdue ? `Due: ${formatDate(a.scheduledDate)}` : formatDate(a.scheduledDate)}
                                </span>
                              )}
                            </div>
                          </div>

                          {!isDone && isInProgress ? (
                            /* in_progress — show Mark as Complete + View Details */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(true); setServiceParts([])
                                  setServiceIsMarkedComplete(false); setServiceBeforePhotos([]); setServiceAfterPhotos([])
                                  setServiceBreakMinutes(a.breakMinutes ?? 0)
                                  setServiceOnBreak(false); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  if (a.checkInTime) {
                                    const startMs = new Date(a.checkInTime).getTime()
                                    serviceWorkTimerRef.current = setInterval(() => setServiceWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
                                  }
                                }}
                                className="w-full flex items-center justify-between py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                              >
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  Mark as Complete
                                </span>
                                {(a.checkInTime || a.visitDate) && (
                                  <LiveTimer startIso={a.checkInTime || a.visitDate!} />
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : !isDone && isCompleted ? (
                            /* completed — mark-complete done, checkout pending */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceIsMarkedComplete(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors"
                              >
                                <CheckCircle className="h-3.5 w-3.5" />
                                Checkout
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : !isDone && isCheckedOut ? (
                            /* checked_out — can re-check-in */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceIsMarkedComplete(false)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                              >
                                <MapPin className="h-3.5 w-3.5" />
                                Check In Again
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : (
                            /* done or default — View Details + Map */
                            <div className={`mt-3 pt-3 border-t border-gray-100 grid gap-2 ${isDone ? "grid-cols-1" : "grid-cols-2"}`}>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                              {!isDone && (
                                <button
                                  onClick={() => { setServiceMapRecord(a); setServiceMapFullscreen(false) }}
                                  disabled={!hasLocation}
                                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                                    hasLocation ? "bg-gray-100 hover:bg-gray-200 text-gray-700" : "bg-gray-50 text-gray-400 cursor-not-allowed"
                                  }`}
                                >
                                  <Map className="h-3.5 w-3.5" />
                                  Map
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {/* Individual Pagination */}
              {individualTotalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(individualPage - 1) * INDIVIDUAL_PAGE_LIMIT + 1} to {Math.min(individualPage * INDIVIDUAL_PAGE_LIMIT, individualTotal)} of {individualTotal} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setIndividualPage(p => p - 1); fetchIndividualAssignments(tab, individualPage - 1, search) }} disabled={individualPage <= 1 || individualLoading}>
                      Previous
                    </Button>
                    <span className="text-sm">Page {individualPage} of {individualTotalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => { setIndividualPage(p => p + 1); fetchIndividualAssignments(tab, individualPage + 1, search) }} disabled={individualPage >= individualTotalPages || individualLoading}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ══════════════════════════════════════════════════════════════════ */}
          {/* AMC TAB                                                           */}
          {/* ══════════════════════════════════════════════════════════════════ */}
          {mainTab === "amc" && (
            <>
              {/* Summary counts */}
              {amcStats && (
                <div className="grid grid-cols-4 gap-3 mb-5">
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-blue-600 leading-none">{amcStats.pending}</p>
                      <p className="text-xs text-gray-500 mt-1">Pending</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5 text-orange-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-orange-500 leading-none">{amcStats.total}</p>
                      <p className="text-xs text-gray-500 mt-1">Total</p>
                    </div>
                  </div>
                  <div className={`rounded-xl border p-4 flex items-center gap-3 shadow-sm ${amcStats.overdue > 0 ? "bg-red-50 border-red-200" : "bg-white"}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${amcStats.overdue > 0 ? "bg-red-100" : "bg-gray-50"}`}>
                      <AlertTriangle className={`h-5 w-5 ${amcStats.overdue > 0 ? "text-red-600" : "text-gray-400"}`} />
                    </div>
                    <div>
                      <p className={`text-2xl font-bold leading-none ${amcStats.overdue > 0 ? "text-red-600" : "text-gray-400"}`}>{amcStats.overdue}</p>
                      <p className="text-xs text-gray-500 mt-1">Overdue</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600 leading-none">{amcStats.done}</p>
                      <p className="text-xs text-gray-500 mt-1">Done</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Search + filter bar */}
              <div className="flex flex-col sm:flex-row gap-2 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search client, contract, project..."
                    value={amcSearch}
                    onChange={e => setAmcSearch(e.target.value)}
                    className="pl-9 bg-white"
                  />
                </div>
                <div className="flex rounded-lg border bg-white overflow-hidden shrink-0">
                  {[
                    { key: "all", label: "All" },
                    { key: "overdue", label: "Overdue" },
                    { key: "pending", label: "Pending" },
                    { key: "done", label: "Done" },
                  ].map(t => (
                    <button
                      key={t.key}
                      onClick={() => setAmcFilter(t.key as any)}
                      className={`px-4 py-2 text-sm font-medium transition-colors ${amcFilter === t.key ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {amcLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-gray-400" /></div>
              ) : (() => {
                const filteredAmc = amcItems
                return filteredAmc.length === 0 ? (
                  <div className="text-center py-16">
                    <FileText className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 font-medium">
                      {amcSearch ? "No AMC items match your search" : amcItems.length === 0 ? "No AMC quarters assigned to you" : "No items in this filter"}
                    </p>
                  </div>
                ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredAmc.map((item) => {
                    const qc = Q_COLOR[item.quarter]
                    const today = new Date(); today.setHours(0, 0, 0, 0)
                    const diffDays = item.servicingDate
                      ? Math.ceil((new Date(item.servicingDate).getTime() - today.getTime()) / 86400000)
                      : null
                    const isActiveService = item.isActive || item.maintenanceRecordStatus === "in_progress"
                    return (
                      <div
                        key={`${item.amcId}_${item.quarter}`}
                        className={`bg-white rounded-xl border overflow-hidden transition-all ${
                          item.isDone ? "border-green-200 opacity-80" :
                          item.isCompleted ? "border-teal-300" :
                          isActiveService ? "border-orange-300" :
                          item.isCheckedOut ? "border-orange-200" :
                          item.isOverdue ? "border-red-200" : "border-gray-200"
                        }`}
                      >
                        <div className={`h-1.5 w-full ${item.isDone ? "bg-green-400" : item.isCompleted ? "bg-teal-400" : isActiveService ? "bg-orange-400" : item.isCheckedOut ? "bg-orange-300" : item.isOverdue ? "bg-red-500" : "bg-blue-400"}`} />
                        <div className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${qc.badge}`}>{Q_LABEL[item.quarter]}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full border ${item.amcType === "Comprehensive" ? "bg-teal-50 border-teal-200 text-teal-700" : "bg-gray-50 border-gray-200 text-gray-600"}`}>
                                  {item.amcType === "Comprehensive" ? "Comp." : "Non-Comp."}
                                </span>
                                {item.isDone && <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium">Done</span>}
                                {item.isCompleted && !item.isDone && <span className="text-xs px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 font-medium">Completed</span>}
                                {isActiveService && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">In Progress</span>}
                                {item.isCheckedOut && !item.isCompleted && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 font-medium border border-orange-200">Checked Out</span>}
                                {item.isOverdue && !item.isDone && !item.isCompleted && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Overdue</span>}
                              </div>
                              <h3 className="font-semibold text-gray-900 text-sm">{item.clientName}</h3>
                              <p className="text-xs text-gray-400 mt-0.5">{item.contractNo}</p>
                            </div>
                            <ChevronRight className="h-5 w-5 text-gray-300 mt-0.5 shrink-0" />
                          </div>


                          <div className="mt-3 pt-3 border-t border-gray-100 space-y-1.5">
                            {item.projectName && (
                              <div className="flex items-center gap-1 text-xs text-gray-600">
                                <Wrench className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="truncate font-medium">{item.projectName}</span>
                              </div>
                            )}
                            {item.servicingDate && (
                              <div className={`flex items-center gap-1 text-xs font-medium ${item.isOverdue ? "text-red-600" : diffDays !== null && diffDays <= 7 ? "text-amber-600" : "text-gray-500"}`}>
                                <Calendar className="h-3.5 w-3.5 shrink-0" />
                                Service: {formatDate(item.servicingDate)}
                                {diffDays !== null && !item.isDone && (
                                  <span className="ml-1">
                                    {diffDays < 0 ? `(${Math.abs(diffDays)}d overdue)` : diffDays === 0 ? "(Today)" : `(In ${diffDays}d)`}
                                  </span>
                                )}
                              </div>
                            )}
                            {item.clientPhone && (
                              <a href={`tel:${item.clientPhone}`} onClick={e => e.stopPropagation()} className="flex items-center gap-1 text-xs text-blue-600 underline">
                                <PhoneCall className="h-3.5 w-3.5 shrink-0" />{item.clientPhone}
                              </a>
                            )}
                          </div>
                          {item.description && (
                            <p className="mt-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2 line-clamp-2">{item.description}</p>
                          )}

                          {/* Card action buttons */}
                          {/* isActive = in_progress with checkInTime */}
                          {!item.isDone && isActiveService ? (
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              {/* Mark as Complete button */}
                              <button
                                onClick={() => {
                                  setAmcDetailReadOnly(false)
                                  setAmcIsMarkedComplete(false)
                                  setAmcDetailItem(item)
                                  if (item.isActive && item.checkInTime) {
                                    setAmcCheckInTime(item.checkInTime)
                                    setAmcCheckIn({ isWithinRadius: true, distance: null, radius: null, accuracy: null, message: "Previously checked in", hasProjectCoords: !!item.siteLatitude, lat: 0, lng: 0 })
                                    const startMs = new Date(item.checkInTime).getTime()
                                    if (amcWorkTimerRef.current) clearInterval(amcWorkTimerRef.current)
                                    amcWorkTimerRef.current = setInterval(() => setAmcWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
                                  } else {
                                    setAmcCheckIn(null); setAmcCheckInTime(null); setAmcWorkingSeconds(0)
                                  }
                                }}
                                className="w-full flex items-center justify-between py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                              >
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  Mark as Complete
                                </span>
                                {item.checkInTime && (
                                  <LiveTimer startIso={item.checkInTime} />
                                )}
                              </button>
                              <button
                                onClick={() => handleAmcViewDetails(item)}
                                disabled={amcViewDetailLoading}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors disabled:opacity-60"
                              >
                                {amcViewDetailLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Info className="h-3.5 w-3.5" />}
                                View Details
                              </button>
                            </div>
                          ) : !item.isDone && item.isCompleted ? (
                            /* completed status — mark-complete done, checkout pending */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setAmcDetailReadOnly(false)
                                  setAmcIsMarkedComplete(true)
                                  setAmcDetailItem(item)
                                  setAmcCheckIn(null); setAmcCheckInTime(null); setAmcWorkingSeconds(0)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors"
                              >
                                <CheckCircle className="h-3.5 w-3.5" />
                                Checkout
                              </button>
                              <button
                                onClick={() => handleAmcViewDetails(item)}
                                disabled={amcViewDetailLoading}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors disabled:opacity-60"
                              >
                                {amcViewDetailLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Info className="h-3.5 w-3.5" />}
                                View Details
                              </button>
                            </div>
                          ) : !item.isDone && item.isCheckedOut ? (
                            /* checked_out — checked out without mark-complete, can re-check-in */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setAmcDetailReadOnly(false)
                                  setAmcIsMarkedComplete(false)
                                  setAmcDetailItem(item)
                                  setAmcCheckIn(null); setAmcCheckInTime(null); setAmcWorkingSeconds(0)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                              >
                                <MapPin className="h-3.5 w-3.5" />
                                Check In Again
                              </button>
                              <button
                                onClick={() => handleAmcViewDetails(item)}
                                disabled={amcViewDetailLoading}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors disabled:opacity-60"
                              >
                                {amcViewDetailLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Info className="h-3.5 w-3.5" />}
                                View Details
                              </button>
                            </div>
                          ) : (
                            <div className={`mt-3 pt-3 border-t border-gray-100 grid gap-2 ${item.isDone ? "grid-cols-1" : "grid-cols-2"}`}>
                              <button
                                onClick={() => handleAmcViewDetails(item)}
                                disabled={amcViewDetailLoading}
                                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors disabled:opacity-60"
                              >
                                {amcViewDetailLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Info className="h-3.5 w-3.5" />}
                                View Details
                              </button>
                              {!item.isDone && (
                                <button
                                  onClick={() => { setAmcMapRecord(item); setAmcMapFullscreen(false) }}
                                  disabled={!item.siteLatitude && !item.siteLongitude}
                                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                                    (item.siteLatitude || item.siteLongitude) ? "bg-gray-100 hover:bg-gray-200 text-gray-700" : "bg-gray-50 text-gray-400 cursor-not-allowed"
                                  }`}
                                >
                                  <Map className="h-3.5 w-3.5" />
                                  Map
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                )
              })()}
              {/* Pagination */}
              {amcTotalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(amcPage - 1) * AMC_PAGE_LIMIT + 1} to {Math.min(amcPage * AMC_PAGE_LIMIT, amcTotal)} of {amcTotal} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setAmcPage(p => p - 1); fetchAmcItems(amcFilter, amcPage - 1, amcSearch) }} disabled={amcPage <= 1 || amcLoading}>
                      Previous
                    </Button>
                    <span className="text-sm">Page {amcPage} of {amcTotalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => { setAmcPage(p => p + 1); fetchAmcItems(amcFilter, amcPage + 1, amcSearch) }} disabled={amcPage >= amcTotalPages || amcLoading}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
          {/* ══════════════════════════════════════════════════════════════════ */}
          {/* SERVICE CALLS TAB                                                 */}
          {/* ══════════════════════════════════════════════════════════════════ */}
          {mainTab === "service" && (
            <>
              {serviceOnlyAssignments.length > 0 && (
                <div className="grid grid-cols-4 gap-3 mb-5">
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                      <Settings2 className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-blue-600 leading-none">{serviceOnlyAssignments.filter(a => a.status === "pending").length}</p>
                      <p className="text-xs text-gray-500 mt-1">Pending</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5 text-orange-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-orange-500 leading-none">{serviceOnlyAssignments.filter(a => a.status === "in_progress").length}</p>
                      <p className="text-xs text-gray-500 mt-1">In Progress</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border p-4 flex items-center gap-3 shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600 leading-none">{serviceOnlyAssignments.filter(a => a.status === "done").length}</p>
                      <p className="text-xs text-gray-500 mt-1">Done</p>
                    </div>
                  </div>
                  {(() => { const ov = serviceOnlyAssignments.filter(a => a.isOverdue).length; return (
                  <div className={`rounded-xl border p-4 flex items-center gap-3 shadow-sm ${ov > 0 ? "bg-red-50 border-red-200" : "bg-white"}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${ov > 0 ? "bg-red-100" : "bg-gray-50"}`}>
                      <AlertTriangle className={`h-5 w-5 ${ov > 0 ? "text-red-600" : "text-gray-400"}`} />
                    </div>
                    <div>
                      <p className={`text-2xl font-bold leading-none ${ov > 0 ? "text-red-600" : "text-gray-400"}`}>{ov}</p>
                      <p className="text-xs text-gray-500 mt-1">Overdue</p>
                    </div>
                  </div>
                  )})()}
                </div>
              )}
              {/* Search + filter bar */}
              <div className="flex flex-col sm:flex-row gap-2 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input placeholder="Search machine, client..." value={serviceSearch} onChange={e => setServiceSearch(e.target.value)} className="pl-9 bg-white" />
                </div>
                <div className="flex rounded-lg border bg-white overflow-hidden shrink-0">
                  {[{key:"all",label:"All"},{key:"active",label:"Active"},{key:"done",label:"Done"},{key:"overdue",label:"Overdue"}].map(t => (
                    <button key={t.key} onClick={() => setServiceTab(t.key as any)}
                      className={`px-4 py-2 text-sm font-medium transition-colors ${serviceTab === t.key ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              {serviceLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-gray-400" /></div>
              ) : serviceOnlyAssignments.length === 0 ? (
                <div className="text-center py-16">
                  <Settings2 className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                  <p className="text-gray-500 font-medium">{serviceSearch ? "No results match your search" : "No service calls assigned to you"}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {serviceOnlyAssignments.map(a => {
                    const isDone = a.isDone ?? a.status === "done"
                    const isInProgress = a.isActive ?? (a.status === "in_progress")
                    const isCompleted = a.isCompleted ?? false
                    const isCheckedOut = a.isCheckedOut ?? false
                    const hasLocation = !!(a.machineContract?.latitude && a.machineContract?.longitude)
                    const today = new Date(); today.setHours(0, 0, 0, 0)
                    const diffDays = a.scheduledDate
                      ? Math.ceil((new Date(a.scheduledDate).getTime() - today.getTime()) / 86400000)
                      : null
                    return (
                      <div
                        key={a.id}
                        className={`bg-white rounded-xl border overflow-hidden transition-all ${
                          a.isOverdue ? "border-red-200" : isInProgress ? "border-orange-200" : isDone ? "border-green-100" : "border-gray-200"
                        }`}
                      >
                        <div className={`h-1.5 w-full ${a.isOverdue ? "bg-red-500" : isInProgress ? "bg-orange-400" : isDone ? "bg-green-400" : "bg-blue-400"}`} />
                        <div className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5 flex-1 min-w-0">
                              <div className={`mt-0.5 shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                                a.isOverdue ? "bg-red-100" : isInProgress ? "bg-orange-100" : isDone ? "bg-green-100" : "bg-blue-50"
                              }`}>
                                {isDone ? <CheckCircle className="h-4.5 w-4.5 text-green-600" />
                                  : a.isOverdue ? <AlertTriangle className="h-4.5 w-4.5 text-red-600" />
                                  : isInProgress ? <Clock className="h-4.5 w-4.5 text-orange-600" />
                                  : <Settings2 className="h-4.5 w-4.5 text-blue-500" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-gray-900 text-sm leading-snug">{a.machineContract?.machineName || "—"}</h3>
                                <p className="text-xs text-gray-400 mt-0.5">{a.machineContract?.machineNo}</p>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                  <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded-full font-medium ${
                                    a.isOverdue ? "bg-red-100 text-red-700" : isInProgress ? "bg-orange-100 text-orange-700"
                                    : isDone ? "bg-green-100 text-green-700" : "bg-blue-50 text-blue-700"
                                  }`}>
                                    {isDone ? "Done" : isInProgress ? "In Progress" : a.isOverdue ? "Overdue" : "Pending"}
                                  </span>
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${PRIORITY_BADGE[a.priority] || "bg-gray-100 text-gray-600"}`}>
                                    {a.priority}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="h-5 w-5 text-gray-300 mt-0.5 shrink-0" />
                          </div>

                          {isDone && a.completedAt && (
                            <div className="mt-3 flex items-center gap-2 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                              <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />
                              <span className="text-xs font-semibold text-green-700">Completed</span>
                              <span className="text-xs text-green-600 ml-auto">
                                {new Date(a.completedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                                {" · "}{formatDate(a.completedAt)}
                              </span>
                            </div>
                          )}

                          <div className="mt-3 pt-3 border-t border-gray-100 space-y-1.5">
                            <div className="flex items-center gap-1 text-xs text-gray-700 font-medium">
                              <PhoneCall className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                              <span className="truncate">{a.machineContract?.clientName}</span>
                            </div>
                            {a.machineContract?.location && (
                              <div className="flex items-center gap-1 text-xs text-gray-500">
                                <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="truncate">{a.machineContract.location}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-3 flex-wrap">
                              {a.scheduledDate && (
                                <span className={`flex items-center gap-1 text-xs ${a.isOverdue ? "text-red-600 font-medium" : diffDays !== null && diffDays <= 3 ? "text-amber-600" : "text-gray-500"}`}>
                                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                                  {formatDate(a.scheduledDate)}
                                  {diffDays !== null && !isDone && (
                                    <span className="ml-1">
                                      {diffDays < 0 ? `(${Math.abs(diffDays)}d overdue)` : diffDays === 0 ? "(Today)" : `(In ${diffDays}d)`}
                                    </span>
                                  )}
                                </span>
                              )}
                              {a.actualDuration && isDone && (
                                <span className="flex items-center gap-1 text-xs text-gray-500">
                                  <Clock className="h-3.5 w-3.5 shrink-0" />{formatDuration(a.actualDuration)}
                                </span>
                              )}
                            </div>
                            {a.purpose && (
                              <p className="text-xs text-gray-500 truncate">{a.purpose}</p>
                            )}
                          </div>

                          {/* 4-state card buttons — same pattern as AMC */}
                          {!isDone && isInProgress ? (
                            /* in_progress — Mark as Complete + View Details */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceIsMarkedComplete(false)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(true); setServiceParts([])
                                  setServiceBeforePhotos([]); setServiceAfterPhotos([])
                                  setServiceBreakMinutes(a.breakMinutes ?? 0)
                                  setServiceOnBreak(false); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  if (a.checkInTime) {
                                    const startMs = new Date(a.checkInTime).getTime()
                                    serviceWorkTimerRef.current = setInterval(() => setServiceWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
                                  }
                                }}
                                className="w-full flex items-center justify-between py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                              >
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  Mark as Complete
                                </span>
                                {(a.checkInTime || a.visitDate) && (
                                  <LiveTimer startIso={a.checkInTime || a.visitDate!} />
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : !isDone && isCompleted ? (
                            /* completed — mark-complete done, checkout pending */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceIsMarkedComplete(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors"
                              >
                                <CheckCircle className="h-3.5 w-3.5" />
                                Checkout
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : !isDone && isCheckedOut ? (
                            /* checked_out — can re-check-in */
                            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(false)
                                  setServiceIsMarkedComplete(false)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                              >
                                <MapPin className="h-3.5 w-3.5" />
                                Check In Again
                              </button>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                            </div>
                          ) : (
                            /* done or default — View Details + Map */
                            <div className={`mt-3 pt-3 border-t border-gray-100 grid gap-2 ${isDone ? "grid-cols-1" : "grid-cols-2"}`}>
                              <button
                                onClick={() => {
                                  setServiceDetailReadOnly(true)
                                  setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                                  setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                                  setServiceCheckInCompleted(false); setServiceParts([])
                                  setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                                  setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                                  if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                                  if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                                  fetchServiceDetail(a.id)
                                }}
                                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors"
                              >
                                <Info className="h-3.5 w-3.5" />
                                View Details
                              </button>
                              {!isDone && (
                                <button
                                  onClick={() => { if (hasLocation) { setServiceMapRecord(a); setServiceMapFullscreen(false) } }}
                                  disabled={!hasLocation}
                                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${hasLocation ? "bg-gray-100 hover:bg-gray-200 text-gray-700" : "bg-gray-50 text-gray-400 cursor-not-allowed"}`}
                                >
                                  <Map className="h-3.5 w-3.5" />
                                  Map
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {/* Service Pagination */}
              {serviceTotalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(servicePage - 1) * SERVICE_PAGE_LIMIT + 1} to {Math.min(servicePage * SERVICE_PAGE_LIMIT, serviceTotal)} of {serviceTotal} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setServicePage(p => p - 1); fetchServiceAssignments(serviceTab, servicePage - 1, serviceSearch) }} disabled={servicePage <= 1 || serviceLoading}>
                      Previous
                    </Button>
                    <span className="text-sm">Page {servicePage} of {serviceTotalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => { setServicePage(p => p + 1); fetchServiceAssignments(serviceTab, servicePage + 1, serviceSearch) }} disabled={servicePage >= serviceTotalPages || serviceLoading}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* AMC VIEW DETAIL MODAL (read-only — photos, parts, notes)              */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {amcViewDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[92vh] shadow-2xl">
            {(() => {
              const d = amcViewDetail
              const qc = Q_COLOR[d.quarter as keyof typeof Q_COLOR] ?? Q_COLOR.q1
              const statusLabels: Record<string, string> = {
                pending: "Pending", in_progress: "In Progress", completed: "Marked Complete",
                checked_out: "Checked Out", done: "Done",
              }
              return (
                <>
                  {/* Header */}
                  <div className={`flex items-center gap-3 px-4 pt-4 pb-3 border-b shrink-0 rounded-t-2xl ${d.quarterStatus === "done" ? "bg-green-50" : qc.bg}`}>
                    <button
                      onClick={() => { setAmcViewDetail(null); setAmcViewImageUrl(null); setAmcSessionHistory([]) }}
                      className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white border shadow-sm hover:bg-gray-50"
                    >
                      <ArrowLeft className="h-4 w-4 text-gray-600" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <h2 className="font-bold text-gray-900 text-base leading-tight truncate">{d.client?.name ?? d.contractNo}</h2>
                      <p className="text-xs text-gray-500 truncate">{d.contractNo} · {d.amcType}</p>
                    </div>
                    <span className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full ${qc.badge}`}>{Q_LABEL[d.quarter]}</span>
                  </div>

                  {/* Body */}
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                    {/* Status */}
                    <div className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${
                      d.quarterStatus === "done" ? "border-green-200 bg-green-50" :
                      d.quarterStatus === "completed" ? "border-teal-200 bg-teal-50" :
                      d.quarterStatus === "in_progress" ? "border-orange-200 bg-orange-50" :
                      d.quarterStatus === "checked_out" ? "border-amber-200 bg-amber-50" :
                      "border-gray-200 bg-gray-50"
                    }`}>
                      <CheckCircle className={`h-5 w-5 shrink-0 ${d.quarterStatus === "done" ? "text-green-600" : d.quarterStatus === "completed" ? "text-teal-600" : "text-gray-400"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">{statusLabels[d.quarterStatus] ?? d.quarterStatus}</p>
                        {d.completedAt && (
                          <p className="text-xs text-gray-500 mt-0.5">Completed: {formatDate(d.completedAt)}</p>
                        )}
                        {d.timeTaken != null && (
                          <p className="text-xs text-gray-600 font-medium mt-0.5 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Time taken: {d.timeTaken >= 60 ? `${Math.floor(d.timeTaken / 60)}h ${d.timeTaken % 60}m` : `${d.timeTaken} min`}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Info grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      {d.servicingDate && (
                        <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                          <p className="text-xs text-gray-400 mb-0.5">Scheduled Service Date</p>
                          <p className="font-semibold text-sm text-gray-800">{formatDate(d.servicingDate)}</p>
                        </div>
                      )}
                      {d.client?.phone && (
                        <div className="bg-gray-50 rounded-xl p-3">
                          <p className="text-xs text-gray-400 mb-0.5">Client Phone</p>
                          <a href={`tel:${d.client.phone}`} className="font-semibold text-sm text-blue-600">{d.client.phone}</a>
                        </div>
                      )}
                      {d.project?.name && (
                        <div className="bg-gray-50 rounded-xl p-3">
                          <p className="text-xs text-gray-400 mb-0.5">Project</p>
                          <p className="font-semibold text-sm text-gray-800">{d.project.name}</p>
                        </div>
                      )}
                    </div>

                    {/* Completion notes */}
                    {d.completionNotes && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                        <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1"><FileText className="h-3.5 w-3.5" />Completion Notes</p>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{d.completionNotes}</p>
                      </div>
                    )}

                    {/* Before photos */}
                    {d.beforePhotos?.length > 0 && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                        <p className="text-xs font-semibold text-blue-700 mb-3 flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5" />Before Service Photos ({d.beforePhotos.length})
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {d.beforePhotos.map((url: string, i: number) => (
                            <button key={i} onClick={() => setAmcViewImageUrl(url)}
                              className="aspect-square rounded-lg overflow-hidden border border-white shadow-sm bg-gray-100">
                              <img src={url} alt={`before-${i}`} className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* After photos */}
                    {d.afterPhotos?.length > 0 && (
                      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                        <p className="text-xs font-semibold text-green-700 mb-3 flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5" />After Service Photos ({d.afterPhotos.length})
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {d.afterPhotos.map((url: string, i: number) => (
                            <button key={i} onClick={() => setAmcViewImageUrl(url)}
                              className="aspect-square rounded-lg overflow-hidden border border-white shadow-sm bg-gray-100">
                              <img src={url} alt={`after-${i}`} className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Parts used */}
                    {d.parts?.length > 0 && (
                      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <p className="text-xs font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                          <Package className="h-3.5 w-3.5" />Parts Used
                        </p>
                        <div className="space-y-1.5">
                          {d.parts.map((p: any, i: number) => (
                            <div key={i} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 text-sm">
                              <span className="text-gray-800 font-medium">{p.name}</span>
                              <span className="text-gray-500 text-xs">x{p.qty}{p.unitPrice ? ` · ₹${p.unitPrice}` : ""}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Machines */}
                    {d.machines?.length > 0 && (
                      <div className="rounded-xl border border-gray-200 p-4">
                        <p className="text-xs font-semibold text-gray-600 mb-3 flex items-center gap-1.5">
                          <Wrench className="h-3.5 w-3.5" />Machines / Equipment
                        </p>
                        <div className="space-y-1.5">
                          {d.machines.map((m: any) => (
                            <div key={m.id} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 text-sm">
                              <Settings2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                              <span className="text-gray-800">{m.inventoryItem?.name ?? "Machine"}</span>
                              {m.inventoryItem?.category && <span className="text-xs text-gray-400">({m.inventoryItem.category})</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Session History */}
                    {(amcSessionHistoryLoading || amcSessionHistory.length > 0) && (
                      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <p className="text-xs font-semibold text-gray-600 mb-3 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />Session History
                        </p>
                        {amcSessionHistoryLoading ? (
                          <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />Loading...
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {amcSessionHistory.map((s: any, i: number) => (
                              <div key={i} className="bg-white rounded-lg px-3 py-2.5 border border-gray-100">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                    s.status === "done" ? "bg-green-100 text-green-700" :
                                    s.status === "checked_out" ? "bg-amber-100 text-amber-700" :
                                    s.status === "completed" ? "bg-teal-100 text-teal-700" :
                                    "bg-blue-100 text-blue-700"
                                  }`}>
                                    {s.status === "done" ? "Done" : s.status === "checked_out" ? "Checked Out" : s.status === "completed" ? "Marked Complete" : "In Progress"}
                                  </span>
                                  {s.timeTaken != null && (
                                    <span className="text-xs text-gray-500 flex items-center gap-1">
                                      <Clock className="h-3 w-3" />{s.timeTaken >= 60 ? `${Math.floor(s.timeTaken / 60)}h ${s.timeTaken % 60}m` : `${s.timeTaken}m`}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-gray-500 space-y-0.5">
                                  {s.checkInTime && <p>Check-in: {formatDate(s.checkInTime)}</p>}
                                  {s.checkOutTime && <p>Check-out: {formatDate(s.checkOutTime)}</p>}
                                  {s.workCompleted && <p className="text-gray-600 mt-1 italic">"{s.workCompleted}"</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}

      {/* Image lightbox for AMC view detail */}
      {amcViewImageUrl && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4" onClick={() => setAmcViewImageUrl(null)}>
          <img src={amcViewImageUrl} alt="preview" className="max-w-full max-h-full object-contain rounded-lg" />
          <button onClick={() => setAmcViewImageUrl(null)} className="absolute top-4 right-4 text-white bg-black/40 rounded-full p-2">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* AMC MAP MODAL                                                         */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {amcMapRecord && (
        <div className={`fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 ${amcMapFullscreen ? "!p-0" : ""}`}>
          <div className={`bg-white w-full sm:max-w-4xl rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden ${amcMapFullscreen ? "!rounded-none h-screen max-w-none" : "h-[90vh] sm:h-[85vh]"}`}>

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-white shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => setAmcMapRecord(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
                  <ArrowLeft className="h-4 w-4 text-gray-600" />
                </button>
                <div>
                  <h2 className="font-bold text-gray-900 text-sm leading-tight">Preview</h2>
                  <p className="text-xs text-gray-500">Location</p>
                </div>
              </div>
              <button onClick={() => setAmcMapFullscreen(f => !f)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
                {amcMapFullscreen ? <Minimize2 className="h-4 w-4 text-gray-600" /> : <Maximize2 className="h-4 w-4 text-gray-600" />}
              </button>
            </div>

            {/* Body */}
            <div className="flex flex-col lg:flex-row flex-1 min-h-0">
              {/* Map */}
              <div className="relative flex-1 bg-gray-200 min-h-[40vh] lg:min-h-0">
                {amcMapRecord.siteLatitude && amcMapRecord.siteLongitude ? (
                  amcMapModalLoaded
                    ? <div ref={amcMapModalRef} className="w-full h-full" />
                    : <div className="w-full h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-gray-400" /></div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center flex-col gap-2 text-gray-400">
                    <MapPin className="h-10 w-10 opacity-40" />
                    <p className="text-sm">No location configured</p>
                  </div>
                )}
              </div>

              {/* Sidebar */}
              <div className="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l flex flex-col">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base leading-tight">{amcMapRecord.clientName}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{amcMapRecord.contractNo} · {Q_LABEL[amcMapRecord.quarter]}</p>
                  </div>
                  {(amcMapRecord.siteAddress || amcMapRecord.projectName) && (
                    <div className="flex items-start gap-2.5">
                      <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Address</p>
                        <p className="text-sm font-medium text-gray-800">{amcMapRecord.siteAddress || amcMapRecord.projectName}</p>
                      </div>
                    </div>
                  )}
                  {amcMapRecord.servicingDate && (
                    <div className="flex items-start gap-2.5">
                      <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Scheduled Date</p>
                        <p className="text-sm font-medium text-gray-800">{formatDate(amcMapRecord.servicingDate)}</p>
                      </div>
                    </div>
                  )}
                  {amcMapRecord.clientPhone && (
                    <div className="flex items-start gap-2.5">
                      <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Client</p>
                        <p className="text-sm font-medium text-gray-800">{amcMapRecord.clientName}</p>
                      </div>
                    </div>
                  )}
                  {amcMapUserLocation && (
                    <div className="rounded-lg bg-gray-50 border p-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-gray-500">Distance</p>
                        <p className="text-lg font-bold text-gray-800">{amcMapDistance ?? "—"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Drive time</p>
                        <p className="text-lg font-bold text-gray-800">{amcMapDuration ?? "—"}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t space-y-2 shrink-0">
                  {amcMapRecord.siteLatitude && amcMapRecord.siteLongitude && (
                    <button
                      onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${amcMapRecord.siteLatitude},${amcMapRecord.siteLongitude}`, "_blank")}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold"
                    >
                      <Navigation className="h-4 w-4" />
                      Get Directions
                    </button>
                  )}
                  {!amcMapRecord.isDone && !(amcMapRecord.isActive || amcMapRecord.maintenanceRecordStatus === "in_progress") && (
                    <button
                      onClick={handleAmcMapCheckIn}
                      disabled={amcMapCheckingIn}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {amcMapCheckingIn
                        ? <><Loader2 className="h-4 w-4 animate-spin" />Checking In...</>
                        : <><CheckCircle className="h-4 w-4" />Check-in at Location</>}
                    </button>
                  )}
                  {(amcMapRecord.isActive || amcMapRecord.maintenanceRecordStatus === "in_progress") && (
                    <button
                      onClick={() => {
                        const item = amcMapRecord; setAmcMapRecord(null)
                        setAmcDetailReadOnly(false); setAmcDetailItem(item)
                        if (item.isActive && item.checkInTime) {
                          setAmcCheckInTime(item.checkInTime)
                          setAmcCheckIn({ isWithinRadius: true, distance: null, radius: null, accuracy: null, message: "Previously checked in", hasProjectCoords: !!item.siteLatitude, lat: 0, lng: 0 })
                          const startMs = new Date(item.checkInTime).getTime()
                          if (amcWorkTimerRef.current) clearInterval(amcWorkTimerRef.current)
                          amcWorkTimerRef.current = setInterval(() => setAmcWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
                        }
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold"
                    >
                      <Clock className="h-4 w-4" />
                      Continue Working
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* AMC DETAIL MODAL                                                      */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {amcDetailItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[92vh] shadow-2xl">

            {/* Header */}
            {(() => {
              const item = amcDetailItem
              const qc = Q_COLOR[item.quarter]
              return (
                <>
                  <div className={`flex items-center gap-3 px-4 pt-4 pb-3 border-b shrink-0 rounded-t-2xl ${item.isDone ? "bg-green-50" : (item.isCompleted || amcIsMarkedComplete) ? "bg-teal-50" : item.isOverdue ? "bg-red-50" : qc.bg}`}>
                    <button
                      onClick={() => {
                        setAmcDetailItem(null); setAmcCheckIn(null); setAmcCheckInTime(null)
                        setAmcWorkingSeconds(0); setAmcShowComplete(false); setAmcDetailReadOnly(false); setAmcIsMarkedComplete(false)
                        setAmcCost(""); setAmcNotes(""); setAmcBeforePhotos([]); setAmcAfterPhotos([]); setAmcParts([])
                        if (amcWorkTimerRef.current) { clearInterval(amcWorkTimerRef.current); amcWorkTimerRef.current = null }
                        amcMapInstanceRef.current = null
                      }}
                      className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white border shadow-sm hover:bg-gray-50"
                    >
                      <ArrowLeft className="h-4 w-4 text-gray-600" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <h2 className="font-bold text-gray-900 text-base leading-tight truncate">{item.clientName}</h2>
                      <p className="text-xs text-gray-500 truncate">{item.contractNo}</p>
                    </div>
                    <span className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full ${qc.badge}`}>{Q_LABEL[item.quarter]}</span>
                  </div>

                  {/* Body */}
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                    {/* Status banner */}
                    {item.isDone ? (
                      <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
                        <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-green-800">Service Completed</p>
                          <p className="text-xs text-green-600">
                            {item.maintenanceCompletedDate ? `Completed on ${formatDate(item.maintenanceCompletedDate)}` : "This quarter has been marked as done."}
                          </p>
                          {item.timeTaken != null && (
                            <p className="text-xs text-green-700 font-medium mt-0.5 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Time taken: {item.timeTaken >= 60
                                ? `${Math.floor(item.timeTaken / 60)}h ${item.timeTaken % 60}m`
                                : `${item.timeTaken} min`}
                            </p>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs border-green-300 text-green-700 hover:bg-green-100"
                          disabled={amcViewDetailLoading}
                          onClick={async () => {
                            setAmcDetailItem(null)
                            await handleAmcViewDetails(item)
                          }}
                        >
                          {amcViewDetailLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                          View Report
                        </Button>
                      </div>
                    ) : item.isOverdue ? (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center gap-3">
                        <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-red-800">Overdue Service</p>
                          <p className="text-xs text-red-600">This service is past the scheduled servicing date.</p>
                        </div>
                      </div>
                    ) : null}

                    {/* Contract Info Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-400 mb-0.5">AMC Type</p>
                        <p className="font-semibold text-sm text-gray-800">{item.amcType}</p>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-400 mb-0.5">Quarter</p>
                        <p className={`font-bold text-sm px-2 py-0.5 rounded-full inline-block ${qc.badge}`}>{Q_LABEL[item.quarter]}</p>
                      </div>
                      {item.servicingDate && (
                        <div className={`rounded-xl p-3 col-span-2 ${item.isOverdue ? "bg-red-50 border border-red-100" : "bg-gray-50"}`}>
                          <p className="text-xs text-gray-400 mb-0.5">Scheduled Service Date</p>
                          <p className={`font-semibold text-sm ${item.isOverdue ? "text-red-700" : "text-gray-800"}`}>{formatDate(item.servicingDate)}</p>
                        </div>
                      )}
                      {(item.startDate || item.endDate) && (
                        <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                          <p className="text-xs text-gray-400 mb-0.5">Contract Period</p>
                          <p className="font-semibold text-sm text-gray-800">{formatDate(item.startDate)} — {formatDate(item.endDate)}</p>
                        </div>
                      )}
                      {item.projectName && (
                        <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                          <p className="text-xs text-gray-400 mb-0.5">Project</p>
                          <p className="font-semibold text-sm text-gray-800">{item.projectName}</p>
                        </div>
                      )}
                      {item.clientPhone && (
                        <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                          <p className="text-xs text-gray-400 mb-0.5">Client Contact</p>
                          <a href={`tel:${item.clientPhone}`} className="font-semibold text-sm text-blue-600 underline">{item.clientPhone}</a>
                        </div>
                      )}
                    </div>

                    {item.description && (
                      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                        <p className="text-xs text-gray-400 mb-1">Description / Scope</p>
                        <p className="text-sm text-gray-700 leading-relaxed">{item.description}</p>
                      </div>
                    )}

                    {/* ── AMC Action Section ─────────────────────────────── */}
                    {!item.isDone && !amcDetailReadOnly && (
                      <div className="space-y-3 pt-2 border-t border-gray-100">

                        {/* Site Address + Map */}
                        {(item.siteAddress || item.siteLatitude) && (
                          <div className="rounded-xl border border-blue-200 overflow-hidden">
                            {item.siteLatitude && item.siteLongitude ? (
                              <div className="h-44 bg-gray-100 relative">
                                {!amcMapLoaded ? (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                                  </div>
                                ) : (
                                  <div ref={amcMapRef} className="w-full h-full" />
                                )}
                              </div>
                            ) : null}
                            <div className="bg-blue-50 p-3">
                              <div className="flex items-start gap-2">
                                <MapPin className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-blue-800 mb-0.5">Site Address</p>
                                  <p className="text-sm text-blue-700">{item.siteAddress || item.projectName}</p>
                                  {item.siteLatitude && item.siteLongitude && (
                                    <p className="text-xs text-blue-500 mt-0.5">{Number(item.siteLatitude).toFixed(5)}, {Number(item.siteLongitude).toFixed(5)}</p>
                                  )}
                                  {item.clientPhone && (
                                    <a href={`tel:${item.clientPhone}`} className="text-xs text-blue-600 underline mt-0.5 block">{item.clientPhone}</a>
                                  )}
                                </div>
                              </div>
                              {item.siteLatitude && item.siteLongitude && (
                                <button
                                  onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${item.siteLatitude},${item.siteLongitude}`, "_blank")}
                                  className="mt-2 w-full flex items-center justify-center gap-2 bg-black text-white text-sm font-medium py-2 rounded-lg hover:bg-gray-800 active:scale-[0.98] transition-all"
                                >
                                  <Navigation className="h-4 w-4" /> Get Directions
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* ── STATE: completed (mark-complete done, waiting for checkout) ── */}
                        {(item.isCompleted || amcIsMarkedComplete) ? (
                          <>
                            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 flex items-center gap-3">
                              <CheckCircle className="h-5 w-5 text-teal-600 shrink-0" />
                              <div>
                                <p className="text-sm font-semibold text-teal-800">Task Marked Complete</p>
                                <p className="text-xs text-teal-600">Click Checkout below to finalise this service visit.</p>
                              </div>
                            </div>
                            <Button
                              className="w-full h-11 text-base font-semibold bg-green-600 hover:bg-green-700"
                              disabled={amcCompleting}
                              onClick={() => handleAmcCheckout(item)}
                            >
                              {amcCompleting
                                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Checking out...</>
                                : <><CheckCircle className="h-5 w-5 mr-2" />Checkout</>}
                            </Button>
                          </>
                        ) : (
                          <>
                            {/* ── STATE: in_progress — check-in + mark-complete + checkout ── */}

                            {/* Step 1: Check In */}
                            {!amcCheckIn && (
                              <Button onClick={handleAmcCheckIn} disabled={amcCheckIn === "loading"} variant="outline" className="w-full h-10">
                                {amcCheckIn === "loading"
                                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Getting Location...</>
                                  : <><MapPin className="mr-2 h-4 w-4" />Check In at Site</>}
                              </Button>
                            )}

                            {/* Location verification result */}
                            {amcCheckIn && amcCheckIn !== "loading" && (() => {
                              const ci = amcCheckIn as CheckInVerification
                              return (
                                <div className={`rounded-lg border p-3 ${ci.isWithinRadius ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}>
                                  <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                      {ci.isWithinRadius
                                        ? <CheckCircle className="h-4 w-4 text-green-600" />
                                        : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                                      <span className={`text-sm font-semibold ${ci.isWithinRadius ? "text-green-800" : "text-amber-800"}`}>
                                        {ci.isWithinRadius ? "At Site ✓" : "Outside Radius"}
                                      </span>
                                    </div>
                                    <button onClick={() => { setAmcCheckIn(null); setAmcCheckInTime(null); setAmcWorkingSeconds(0); setAmcShowComplete(false); if (amcWorkTimerRef.current) { clearInterval(amcWorkTimerRef.current); amcWorkTimerRef.current = null } }} className="text-gray-400 hover:text-gray-600">
                                      <XCircle className="h-4 w-4" />
                                    </button>
                                  </div>
                                  <p className={`text-xs ${ci.isWithinRadius ? "text-green-700" : "text-amber-700"}`}>{ci.message}</p>
                                  {ci.distance !== null && <p className="text-xs text-gray-500 mt-0.5">Distance: {ci.distance.toFixed(0)}m · Radius: {ci.radius}m</p>}
                                </div>
                              )
                            })()}

                            {/* Live timer after check-in */}
                            {amcCheckIn && amcCheckIn !== "loading" && (
                              <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 flex items-center justify-between">
                                <div>
                                  <p className="text-[10px] text-blue-500 font-medium uppercase tracking-wide">Working Time</p>
                                  <p className="text-lg font-bold font-mono text-blue-800">{fmtSeconds(amcWorkingSeconds)}</p>
                                </div>
                                {amcCheckInTime && (
                                  <p className="text-xs text-gray-400">
                                    Since {new Date(amcCheckInTime).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Mark as Complete button — shown after check-in, before form */}
                            {amcCheckIn && amcCheckIn !== "loading" && !amcShowComplete && (
                              <Button
                                className="w-full h-11 text-base font-semibold bg-teal-600 hover:bg-teal-700"
                                onClick={() => setAmcShowComplete(true)}
                              >
                                <CheckCircle className="h-5 w-5 mr-2" /> Mark as Complete
                              </Button>
                            )}

                            {/* Checkout without mark-complete — shown after check-in */}
                            {amcCheckIn && amcCheckIn !== "loading" && !amcShowComplete && (
                              <Button
                                variant="outline"
                                className="w-full h-10 text-sm font-medium border-gray-300 text-gray-600 hover:bg-gray-50"
                                disabled={amcCompleting}
                                onClick={() => handleAmcCheckout(item)}
                              >
                                {amcCompleting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Checking out...</> : "Checkout"}
                              </Button>
                            )}

                            {/* Mark as Complete form */}
                            {amcShowComplete && (
                              <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                                <p className="text-sm font-semibold text-teal-800 border-b border-teal-200 pb-2">Mark as Complete</p>

                                {/* Before photos */}
                                <div className="rounded-xl border p-4 bg-blue-50 border-blue-200">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2 font-semibold text-sm text-blue-700">
                                      <ImageIcon className="h-4 w-4" />
                                      Before Photos <span className="text-red-500 font-normal text-xs">*</span>
                                      {amcBeforePhotos.length > 0 && <span className="text-xs font-normal opacity-60">({amcBeforePhotos.length})</span>}
                                    </div>
                                    <label className="cursor-pointer">
                                      <div className="h-7 text-xs px-3 text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center gap-1 font-medium">
                                        {uploadingAmcImg === "before" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Camera className="h-3.5 w-3.5" />Add Photo</>}
                                      </div>
                                      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { handleUploadAmcImage("before", f); e.target.value = "" } }} />
                                    </label>
                                  </div>
                                  {amcBeforePhotos.length === 0 ? (
                                    <div className="text-center py-5 opacity-40">
                                      <Camera className="h-8 w-8 mx-auto mb-1.5" />
                                      <p className="text-xs">No photos yet</p>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-3 gap-2">
                                      {amcBeforePhotos.map((url, i) => (
                                        <div key={i} className="relative group rounded-lg overflow-hidden border border-white shadow-sm aspect-square bg-gray-100">
                                          <img src={url} className="w-full h-full object-cover" alt="" />
                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                            <button onClick={() => setAmcViewImageUrl(url)} className="p-1.5 rounded-full bg-white/90 text-gray-800 hover:bg-white"><Eye className="h-3.5 w-3.5" /></button>
                                            <button onClick={() => setAmcBeforePhotos(p => p.filter((_, j) => j !== i))} className="p-1.5 rounded-full bg-red-500/90 text-white hover:bg-red-600"><X className="h-3.5 w-3.5" /></button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* After photos */}
                                <div className="rounded-xl border p-4 bg-green-50 border-green-200">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2 font-semibold text-sm text-green-700">
                                      <ImageIcon className="h-4 w-4" />
                                      After Photos <span className="text-red-500 font-normal text-xs">*</span>
                                      {amcAfterPhotos.length > 0 && <span className="text-xs font-normal opacity-60">({amcAfterPhotos.length})</span>}
                                    </div>
                                    <label className="cursor-pointer">
                                      <div className="h-7 text-xs px-3 text-white bg-green-600 hover:bg-green-700 rounded-md flex items-center gap-1 font-medium">
                                        {uploadingAmcImg === "after" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Camera className="h-3.5 w-3.5" />Add Photo</>}
                                      </div>
                                      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { handleUploadAmcImage("after", f); e.target.value = "" } }} />
                                    </label>
                                  </div>
                                  {amcAfterPhotos.length === 0 ? (
                                    <div className="text-center py-5 opacity-40">
                                      <Camera className="h-8 w-8 mx-auto mb-1.5" />
                                      <p className="text-xs">No photos yet</p>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-3 gap-2">
                                      {amcAfterPhotos.map((url, i) => (
                                        <div key={i} className="relative group rounded-lg overflow-hidden border border-white shadow-sm aspect-square bg-gray-100">
                                          <img src={url} className="w-full h-full object-cover" alt="" />
                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                            <button onClick={() => setAmcViewImageUrl(url)} className="p-1.5 rounded-full bg-white/90 text-gray-800 hover:bg-white"><Eye className="h-3.5 w-3.5" /></button>
                                            <button onClick={() => setAmcAfterPhotos(p => p.filter((_, j) => j !== i))} className="p-1.5 rounded-full bg-red-500/90 text-white hover:bg-red-600"><X className="h-3.5 w-3.5" /></button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Cost */}
                                <div>
                                  <Label className="text-xs text-gray-600">Cost (optional)</Label>
                                  <Input type="number" placeholder="0" value={amcCost} onChange={e => setAmcCost(e.target.value)} className="h-9 mt-1 text-sm" />
                                </div>

                                {/* Notes */}
                                <div>
                                  <Label className="text-xs text-gray-600">Completion Notes (optional)</Label>
                                  <Textarea placeholder="Work done, observations..." value={amcNotes} onChange={e => setAmcNotes(e.target.value)} className="mt-1 text-sm resize-none" rows={3} />
                                </div>

                                {/* Parts */}
                                <div>
                                  <div className="flex items-center justify-between mb-1.5">
                                    <p className="text-xs font-medium text-gray-600 flex items-center gap-1"><Package className="h-3.5 w-3.5" /> Parts Used</p>
                                    <button onClick={() => setAmcParts(p => [...p, { name: "", qty: 1, unitPrice: 0 }])} className="text-xs text-teal-600 underline">+ Add Part</button>
                                  </div>
                                  {amcParts.map((part, i) => (
                                    <div key={i} className="flex gap-1.5 items-center mb-1.5">
                                      <Input placeholder="Part name" value={part.name} onChange={e => setAmcParts(p => p.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="h-8 text-xs flex-1" />
                                      <Input type="number" placeholder="Qty" value={part.qty} onChange={e => setAmcParts(p => p.map((x, j) => j === i ? { ...x, qty: Number(e.target.value) } : x))} className="h-8 text-xs w-14" />
                                      <button onClick={() => setAmcParts(p => p.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                                    </div>
                                  ))}
                                </div>

                                <div className="flex gap-2 pt-1">
                                  <Button variant="outline" className="flex-1 h-10" onClick={() => setAmcShowComplete(false)}>Cancel</Button>
                                  <Button
                                    className="flex-1 h-10 bg-teal-600 hover:bg-teal-700 font-semibold"
                                    disabled={amcCompleting || amcBeforePhotos.length === 0 || amcAfterPhotos.length === 0}
                                    onClick={() => handleAmcMarkComplete(item)}
                                  >
                                    {amcCompleting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : "Submit & Mark Complete"}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* SERVICE MAP MODAL                                                      */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {serviceMapRecord && (
        <div className={`fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 ${serviceMapFullscreen ? "!p-0" : ""}`}>
          <div className={`bg-white w-full sm:max-w-4xl rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden ${serviceMapFullscreen ? "!rounded-none h-screen max-w-none" : "h-[90vh] sm:h-[85vh]"}`}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-white shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => setServiceMapRecord(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
                  <ArrowLeft className="h-4 w-4 text-gray-600" />
                </button>
                <div>
                  <h2 className="font-bold text-gray-900 text-sm leading-tight">Preview</h2>
                  <p className="text-xs text-gray-500">Location</p>
                </div>
              </div>
              <button onClick={() => setServiceMapFullscreen(f => !f)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
                {serviceMapFullscreen ? <Minimize2 className="h-4 w-4 text-gray-600" /> : <Maximize2 className="h-4 w-4 text-gray-600" />}
              </button>
            </div>
            {/* Body */}
            <div className="flex flex-col lg:flex-row flex-1 min-h-0">
              {/* Map */}
              <div className="relative flex-1 bg-gray-200 min-h-[40vh] lg:min-h-0">
                {serviceMapRecord.machineContract?.latitude && serviceMapRecord.machineContract?.longitude ? (
                  serviceMapModalLoaded
                    ? <div ref={serviceMapModalRef} className="w-full h-full" />
                    : <div className="w-full h-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-gray-400" /></div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center flex-col gap-2 text-gray-400">
                    <MapPin className="h-10 w-10 opacity-40" />
                    <p className="text-sm">No location configured</p>
                  </div>
                )}
              </div>
              {/* Sidebar */}
              <div className="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l flex flex-col">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base leading-tight">{serviceMapRecord.machineContract?.clientName}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{serviceMapRecord.machineContract?.machineNo} · {serviceMapRecord.machineContract?.machineName}</p>
                  </div>
                  {serviceMapRecord.machineContract?.location && (
                    <div className="flex items-start gap-2.5">
                      <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Address</p>
                        <p className="text-sm font-medium text-gray-800">{serviceMapRecord.machineContract.location}</p>
                      </div>
                    </div>
                  )}
                  {serviceMapRecord.scheduledDate && (
                    <div className="flex items-start gap-2.5">
                      <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Scheduled Date</p>
                        <p className="text-sm font-medium text-gray-800">{formatDate(serviceMapRecord.scheduledDate)}</p>
                      </div>
                    </div>
                  )}
                  {serviceMapRecord.machineContract?.clientPhone && (
                    <div className="flex items-start gap-2.5">
                      <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Client Phone</p>
                        <a href={`tel:${serviceMapRecord.machineContract.clientPhone}`} className="text-sm font-medium text-blue-600 underline">{serviceMapRecord.machineContract.clientPhone}</a>
                      </div>
                    </div>
                  )}
                  {serviceMapUserLocation && serviceMapDistance && (
                    <div className="rounded-lg bg-gray-50 border p-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-gray-500">Distance</p>
                        <p className="text-lg font-bold text-gray-800">{serviceMapDistance}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Drive time</p>
                        <p className="text-lg font-bold text-gray-800">{serviceMapDuration ?? "—"}</p>
                      </div>
                    </div>
                  )}
                </div>
                {/* Footer */}
                <div className="p-4 border-t space-y-2 shrink-0">
                  {serviceMapRecord.machineContract?.latitude && serviceMapRecord.machineContract?.longitude && (
                    <button
                      onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${serviceMapRecord.machineContract!.latitude},${serviceMapRecord.machineContract!.longitude}`, "_blank")}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold"
                    >
                      <Navigation className="h-4 w-4" />
                      Get Directions
                    </button>
                  )}
                  {!(serviceMapRecord.isActive) && !(serviceMapRecord.isDone) && !(serviceMapRecord.isCompleted) && (
                    <button
                      onClick={handleServiceMapCheckIn}
                      disabled={serviceMapCheckingIn}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {serviceMapCheckingIn
                        ? <><Loader2 className="h-4 w-4 animate-spin" />Checking In...</>
                        : <><CheckCircle className="h-4 w-4" />Check-in at Location</>}
                    </button>
                  )}
                  {serviceMapRecord.isActive && (
                    <button
                      onClick={() => {
                        const a = serviceMapRecord; setServiceMapRecord(null)
                        setServiceDetailReadOnly(false); setServiceIsMarkedComplete(false)
                        setServiceDetail(a); setServiceDetailFull(null); setServiceCheckIn(null)
                        setServiceWorkDone(""); setServiceNotes(""); setServiceShowComplete(false)
                        setServiceCheckInCompleted(true); setServiceParts([])
                        setServiceBreakMinutes(a.breakMinutes ?? 0)
                        setServiceOnBreak(false); setServiceBreakStartedAt(null)
                        setServiceBreakElapsed(0); setServiceWorkingSeconds(0)
                        if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                        if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                        if (a.checkInTime) {
                          setServiceCheckInCompleted(true)
                          const startMs = new Date(a.checkInTime).getTime()
                          serviceWorkTimerRef.current = setInterval(() => setServiceWorkingSeconds(Math.floor((Date.now() - startMs) / 1000)), 1000)
                        }
                        fetchServiceDetail(a.id)
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold"
                    >
                      <Clock className="h-4 w-4" />
                      Continue Working
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* SERVICE ASSIGNMENT DETAIL MODAL                                       */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {serviceDetail && (() => {
        const a = serviceDetail
        const isDone = a.isDone ?? a.status === "done"
        const isCompleted = a.isCompleted ?? false
        const isCheckedOut = a.isCheckedOut ?? false
        const hasCoords = !!(a.machineContract?.latitude && a.machineContract?.longitude)
        return (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[95vh] sm:max-h-[90vh] shadow-2xl">
              {/* Header */}
              <div className={
                `flex items-center gap-3 px-4 pt-4 pb-3 border-b shrink-0 rounded-t-2xl ${
                  a.isActive ? "bg-orange-50" : isDone ? "bg-green-50" : isCompleted ? "bg-teal-50" : isCheckedOut ? "bg-orange-50" : a.isOverdue ? "bg-red-50" : "bg-gray-50"
                }`
              }>
                <button
                  onClick={() => {
                    setServiceDetail(null); setServiceDetailFull(null); setServiceCheckIn(null)
                    setServiceShowComplete(false); setServiceParts([])
                    setServiceIsMarkedComplete(false); setServiceBeforePhotos([]); setServiceAfterPhotos([])
                    setServiceOnBreak(false); setServiceBreakMinutes(0); setServiceBreakStartedAt(null)
                    setServiceDetailReadOnly(false); setServiceSessionHistory([])
                    if (serviceWorkTimerRef.current) { clearInterval(serviceWorkTimerRef.current); serviceWorkTimerRef.current = null }
                    if (serviceBreakTimerRef.current) { clearInterval(serviceBreakTimerRef.current); serviceBreakTimerRef.current = null }
                  }}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white border shadow-sm hover:bg-gray-50"
                >
                  <ArrowLeft className="h-4 w-4 text-gray-600" />
                </button>
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-gray-900 text-base leading-tight truncate">{a.machineContract?.machineName}</h2>
                  <p className="text-xs text-gray-500 truncate">{a.machineContract?.machineNo} · {a.machineContract?.clientName}</p>
                </div>
                <span className={`shrink-0 text-xs px-2.5 py-1 rounded-full font-semibold ${
                  a.isActive ? "bg-orange-100 text-orange-700" : isDone ? "bg-green-100 text-green-700"
                  : isCompleted ? "bg-teal-100 text-teal-700" : isCheckedOut ? "bg-orange-100 text-orange-700"
                  : a.isOverdue ? "bg-red-100 text-red-700" : "bg-blue-50 text-blue-700"
                }`}>
                  {isDone ? "Done" : a.isActive ? "In Progress" : isCompleted ? "Ready to Checkout" : isCheckedOut ? "Checked Out" : a.isOverdue ? "Overdue" : "Pending"}
                </span>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 mb-0.5">Priority</p>
                    <span className={`text-sm font-semibold px-2 py-0.5 rounded-full ${PRIORITY_BADGE[a.priority] || "bg-gray-100 text-gray-600"}`}>{a.priority}</span>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 mb-0.5">Scheduled</p>
                    <p className={`font-semibold text-sm ${a.isOverdue && !isDone ? "text-red-600" : "text-gray-700"}`}>{formatDate(a.scheduledDate) || "—"}</p>
                  </div>
                  {a.machineContract?.machineType && (
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Machine Type</p>
                      <p className="font-semibold text-sm text-gray-700">{a.machineContract.machineType}</p>
                    </div>
                  )}
                  {a.machineContract?.clientPhone && (
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs text-gray-400 mb-0.5">Client Phone</p>
                      <a href={`tel:${a.machineContract.clientPhone}`} className="font-semibold text-sm text-blue-600 underline">{a.machineContract.clientPhone}</a>
                    </div>
                  )}
                  {a.machineContract?.location && (
                    <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                      <p className="text-xs text-gray-400 mb-0.5">Location</p>
                      <p className="font-semibold text-sm text-gray-700">{a.machineContract.location}</p>
                    </div>
                  )}
                  {a.purpose && (
                    <div className="bg-gray-50 rounded-xl p-3 col-span-2">
                      <p className="text-xs text-gray-400 mb-0.5">Purpose</p>
                      <p className="font-semibold text-sm text-gray-700">{a.purpose}</p>
                    </div>
                  )}
                </div>

                {/* Embedded map + Get Directions */}
                {hasCoords && (
                  <div className="rounded-xl border border-gray-200 overflow-hidden">
                    <div ref={serviceModalMapRef} className="w-full h-36 bg-gray-100">
                      {!serviceMapLoaded && <div className="w-full h-full flex items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>}
                    </div>
                    <div className="p-3 border-t bg-gray-50">
                      <button
                        onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${a.machineContract!.latitude},${a.machineContract!.longitude}`, "_blank")}
                        className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Get Directions
                      </button>
                    </div>
                  </div>
                )}

                {/* ── ACTION SECTION — exact AMC flow ──────────────────────── */}
                {!isDone && (
                  <div className="space-y-3 pt-2 border-t border-gray-100">

                    {/* STATE: completed (mark-complete done, checkout pending) */}
                    {(isCompleted || serviceIsMarkedComplete) ? (
                      <>
                        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 flex items-center gap-3">
                          <CheckCircle className="h-5 w-5 text-teal-600 shrink-0" />
                          <div>
                            <p className="text-sm font-semibold text-teal-800">Task Marked Complete</p>
                            <p className="text-xs text-teal-600">Click Checkout below to finalise this service visit.</p>
                          </div>
                        </div>
                        <Button
                          className="w-full h-11 text-base font-semibold bg-green-600 hover:bg-green-700"
                          disabled={serviceUpdating}
                          onClick={handleServiceCheckout}
                        >
                          {serviceUpdating
                            ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Checking out...</>
                            : <><CheckCircle className="h-5 w-5 mr-2" />Checkout</>}
                        </Button>
                      </>
                    ) : isCheckedOut ? (
                      /* STATE: checked_out — show Check In at Site */
                      <>
                        {!serviceCheckIn && (
                          <Button onClick={handleServiceCheckIn} disabled={serviceCheckIn === "loading"} variant="outline" className="w-full h-10">
                            {serviceCheckIn === "loading"
                              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Getting Location...</>
                              : <><MapPin className="mr-2 h-4 w-4" />Check In at Site</>}
                          </Button>
                        )}
                      </>
                    ) : (
                      /* STATE: in_progress (active) */
                      <>
                        {/* Check In at Site button (if not yet checked in this session) */}
                        {!serviceCheckInCompleted && (
                          <Button onClick={handleServiceCheckIn} disabled={serviceCheckIn === "loading"} variant="outline" className="w-full h-10">
                            {serviceCheckIn === "loading"
                              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Getting Location...</>
                              : <><MapPin className="mr-2 h-4 w-4" />Check In at Site</>}
                          </Button>
                        )}

                        {/* At Site banner + Working timer (after check-in) */}
                        {serviceCheckInCompleted && (
                          <>
                            <div className={`rounded-lg border p-3 ${serviceCheckIn && (serviceCheckIn as CheckInVerification).isWithinRadius ? "bg-green-50 border-green-200" : "bg-green-50 border-green-200"}`}>
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                  <CheckCircle className="h-4 w-4 text-green-600" />
                                  <span className="text-sm font-semibold text-green-800">At Site ✓</span>
                                </div>
                                <button onClick={() => { setServiceCheckIn(null) }} className="text-gray-400 hover:text-gray-600"><XCircle className="h-4 w-4" /></button>
                              </div>
                              <p className="text-xs text-green-700">Previously checked in</p>
                            </div>

                            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 flex items-center justify-between">
                              <div>
                                <p className="text-[10px] text-blue-500 font-medium uppercase tracking-wide">Working Time</p>
                                <p className="text-lg font-bold font-mono text-blue-800">{fmtSeconds(serviceWorkingSeconds)}</p>
                              </div>
                              {a.checkInTime && (
                                <p className="text-xs text-gray-400">
                                  Since {new Date(a.checkInTime).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                                </p>
                              )}
                            </div>
                          </>
                        )}

                        {/* Mark as Complete button — shown after check-in, before form */}
                        {serviceCheckInCompleted && !serviceShowComplete && (
                          <Button className="w-full h-11 text-base font-semibold bg-teal-600 hover:bg-teal-700" onClick={() => setServiceShowComplete(true)}>
                            <CheckCircle className="h-5 w-5 mr-2" /> Mark as Complete
                          </Button>
                        )}

                        {/* Checkout without mark-complete */}
                        {serviceCheckInCompleted && !serviceShowComplete && (
                          <Button variant="outline" className="w-full h-10 text-sm font-medium border-gray-300 text-gray-600 hover:bg-gray-50" disabled={serviceUpdating} onClick={handleServiceCheckout}>
                            {serviceUpdating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Checking out...</> : "Checkout"}
                          </Button>
                        )}

                        {/* Mark as Complete form */}
                        {serviceShowComplete && (
                          <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                            <p className="text-sm font-semibold text-teal-800 border-b border-teal-200 pb-2">Mark as Complete</p>

                            {/* Before photos */}
                            <div className="rounded-xl border p-4 bg-blue-50 border-blue-200">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2 font-semibold text-sm text-blue-700">
                                  <ImageIcon className="h-4 w-4" />
                                  Before Photos <span className="text-red-500 font-normal text-xs">*</span>
                                  {serviceBeforePhotos.length > 0 && <span className="text-xs font-normal opacity-60">({serviceBeforePhotos.length})</span>}
                                </div>
                                <label className="cursor-pointer">
                                  <div className="h-7 text-xs px-3 text-white bg-blue-600 hover:bg-blue-700 rounded-md flex items-center gap-1 font-medium">
                                    {uploadingServiceImg === "before" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Camera className="h-3.5 w-3.5" />Add Photo</>}
                                  </div>
                                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { handleServiceUploadPhoto(f, "before"); e.currentTarget.value = "" } }} />
                                </label>
                              </div>
                              {serviceBeforePhotos.length === 0 ? (
                                <div className="text-center py-5 opacity-40"><Camera className="h-8 w-8 mx-auto mb-1.5" /><p className="text-xs">No photos yet</p></div>
                              ) : (
                                <div className="grid grid-cols-3 gap-2">
                                  {serviceBeforePhotos.map((url, i) => (
                                    <div key={i} className="relative group rounded-lg overflow-hidden border border-white shadow-sm aspect-square bg-gray-100">
                                      <img src={url} className="w-full h-full object-cover" alt="" />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                        <button onClick={() => setAmcViewImageUrl(url)} className="p-1.5 rounded-full bg-white/90 text-gray-800 hover:bg-white"><Eye className="h-3.5 w-3.5" /></button>
                                        <button onClick={() => setServiceBeforePhotos(p => p.filter((_, j) => j !== i))} className="p-1.5 rounded-full bg-red-500/90 text-white hover:bg-red-600"><X className="h-3.5 w-3.5" /></button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* After photos */}
                            <div className="rounded-xl border p-4 bg-green-50 border-green-200">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2 font-semibold text-sm text-green-700">
                                  <ImageIcon className="h-4 w-4" />
                                  After Photos <span className="text-red-500 font-normal text-xs">*</span>
                                  {serviceAfterPhotos.length > 0 && <span className="text-xs font-normal opacity-60">({serviceAfterPhotos.length})</span>}
                                </div>
                                <label className="cursor-pointer">
                                  <div className="h-7 text-xs px-3 text-white bg-green-600 hover:bg-green-700 rounded-md flex items-center gap-1 font-medium">
                                    {uploadingServiceImg === "after" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Camera className="h-3.5 w-3.5" />Add Photo</>}
                                  </div>
                                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { handleServiceUploadPhoto(f, "after"); e.currentTarget.value = "" } }} />
                                </label>
                              </div>
                              {serviceAfterPhotos.length === 0 ? (
                                <div className="text-center py-5 opacity-40"><Camera className="h-8 w-8 mx-auto mb-1.5" /><p className="text-xs">No photos yet</p></div>
                              ) : (
                                <div className="grid grid-cols-3 gap-2">
                                  {serviceAfterPhotos.map((url, i) => (
                                    <div key={i} className="relative group rounded-lg overflow-hidden border border-white shadow-sm aspect-square bg-gray-100">
                                      <img src={url} className="w-full h-full object-cover" alt="" />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                        <button onClick={() => setAmcViewImageUrl(url)} className="p-1.5 rounded-full bg-white/90 text-gray-800 hover:bg-white"><Eye className="h-3.5 w-3.5" /></button>
                                        <button onClick={() => setServiceAfterPhotos(p => p.filter((_, j) => j !== i))} className="p-1.5 rounded-full bg-red-500/90 text-white hover:bg-red-600"><X className="h-3.5 w-3.5" /></button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Cost */}
                            <div>
                              <Label className="text-xs text-gray-600">Cost (optional)</Label>
                              <Input type="number" placeholder="0" value={serviceCost} onChange={e => setServiceCost(e.target.value)} className="h-9 mt-1 text-sm" />
                            </div>

                            {/* Notes */}
                            <div>
                              <Label className="text-xs text-gray-600">Completion Notes (optional)</Label>
                              <Textarea placeholder="Work done, observations..." value={serviceNotes} onChange={e => setServiceNotes(e.target.value)} className="mt-1 text-sm resize-none" rows={3} />
                            </div>

                            {/* Parts */}
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <p className="text-xs font-medium text-gray-600 flex items-center gap-1"><Package className="h-3.5 w-3.5" /> Parts Used</p>
                                <button onClick={() => setServiceParts(p => [...p, { name: "", qty: 1, unitPrice: 0 }])} className="text-xs text-teal-600 underline">+ Add Part</button>
                              </div>
                              {serviceParts.map((part, i) => (
                                <div key={i} className="flex gap-1.5 items-center mb-1.5">
                                  <Input placeholder="Part name" value={part.name} onChange={e => setServiceParts(p => p.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} className="h-8 text-xs flex-1" />
                                  <Input type="number" placeholder="Qty" value={part.qty} onChange={e => setServiceParts(p => p.map((x, j) => j === i ? { ...x, qty: Number(e.target.value) } : x))} className="h-8 text-xs w-14" />
                                  <button onClick={() => setServiceParts(p => p.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                                </div>
                              ))}
                            </div>

                            <div className="flex gap-2 pt-1">
                              <Button variant="outline" className="flex-1 h-10" onClick={() => setServiceShowComplete(false)}>Cancel</Button>
                              <Button
                                className="flex-1 h-10 bg-teal-600 hover:bg-teal-700 font-semibold"
                                disabled={serviceUpdating || serviceBeforePhotos.length === 0 || serviceAfterPhotos.length === 0}
                                onClick={handleServiceComplete}
                              >
                                {serviceUpdating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : "Submit & Mark Complete"}
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    )}

                  </div>
                )}

                {/* Done state */}
                {isDone && (
                  <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-green-800">Service Completed</p>
                      {a.completedAt && <p className="text-xs text-green-600">Completed on {formatDate(a.completedAt)}</p>}
                      {a.actualDuration && <p className="text-xs text-green-700 font-medium mt-0.5">{formatDuration(a.actualDuration)}</p>}
                    </div>
                  </div>
                )}

                {/* Session History */}
                {(serviceSessionHistoryLoading || serviceSessionHistory.length > 0) && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-xs font-semibold text-gray-600 mb-3 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />Session History
                    </p>
                    {serviceSessionHistoryLoading ? (
                      <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />Loading...
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {serviceSessionHistory.map((s: any, i: number) => (
                          <div key={i} className="bg-white rounded-lg px-3 py-2.5 border border-gray-100">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                s.status === "done" ? "bg-green-100 text-green-700" :
                                s.status === "checked_out" ? "bg-amber-100 text-amber-700" :
                                s.status === "completed" ? "bg-teal-100 text-teal-700" :
                                "bg-blue-100 text-blue-700"
                              }`}>
                                {s.status === "done" ? "Done" : s.status === "checked_out" ? "Checked Out" : s.status === "completed" ? "Marked Complete" : "In Progress"}
                              </span>
                              {s.timeTaken != null && (
                                <span className="text-xs text-gray-500 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />{s.timeTaken >= 60 ? `${Math.floor(s.timeTaken / 60)}h ${s.timeTaken % 60}m` : `${s.timeTaken}m`}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 space-y-0.5">
                              {s.checkInTime && <p>Check-in: {formatDate(s.checkInTime)}</p>}
                              {s.checkOutTime && <p>Check-out: {formatDate(s.checkOutTime)}</p>}
                              {s.workCompleted && <p className="text-gray-600 mt-1 italic">"{s.workCompleted}"</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

              </div>
            </div>
          </div>
        )
      })()}


      {/* Full-screen image viewer */}
      {amcViewImageUrl && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4" onClick={() => setAmcViewImageUrl(null)}>
          <button
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white"
            onClick={() => setAmcViewImageUrl(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={amcViewImageUrl} alt="Service photo"
            className="max-w-full max-h-full rounded-xl object-contain"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* Full-screen image viewer — service calls */}
      {viewServiceImageUrl && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4" onClick={() => setViewServiceImageUrl(null)}>
          <button
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white"
            onClick={() => setViewServiceImageUrl(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={viewServiceImageUrl} alt="Service photo"
            className="max-w-full max-h-full rounded-xl object-contain"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Edit,
  Trash2,
  Search,
  FileText,
  Phone,
  Mail,
  User,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  CalendarCheck,
  IndianRupee,
  RefreshCw,
  MapPin,
  X,
  Camera,
  ImagePlus,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import { CURRENCIES } from "@/lib/constants/preferences";
import api from "@/lib/axios";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { GoogleMapPicker } from "@/components/ui/google-map-picker";
import { PlacesAutocomplete } from "@/components/ui/places-autocomplete";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DatePicker } from "@/components/ui/date-picker";

const strToDate = (s: string | null | undefined) => s ? new Date(s + "T12:00:00") : undefined;
const dateToStr = (d: Date | undefined) => {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

type QuarterKey = "q1" | "q2" | "q3" | "q4";
interface AssignedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}
interface AmcRecord {
  id: string;
  contractNo: string;
  clientId: string | null;
  description: string | null;
  amount: number | null;
  currency: string | null;
  amcType: string | null;
  status: string | null;
  startDate: string;
  endDate: string;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  clientCompanyName: string | null;
  q1StartDate: string | null;
  q1EndDate: string | null;
  q1ServicingDate: string | null;
  q1Billing: string | null;
  q1BillingNotes: string | null;
  q1AssignedTo: string | null;
  q1Status: string | null;
  q1CompletedAt: string | null;
  q1AssignedUser?: AssignedUser | null;
  q2StartDate: string | null;
  q2EndDate: string | null;
  q2ServicingDate: string | null;
  q2Billing: string | null;
  q2BillingNotes: string | null;
  q2AssignedTo: string | null;
  q2Status: string | null;
  q2CompletedAt: string | null;
  q2AssignedUser?: AssignedUser | null;
  q3StartDate: string | null;
  q3EndDate: string | null;
  q3ServicingDate: string | null;
  q3Billing: string | null;
  q3BillingNotes: string | null;
  q3AssignedTo: string | null;
  q3Status: string | null;
  q3CompletedAt: string | null;
  q3AssignedUser?: AssignedUser | null;
  q4StartDate: string | null;
  q4EndDate: string | null;
  q4ServicingDate: string | null;
  q4Billing: string | null;
  q4BillingNotes: string | null;
  q4AssignedTo: string | null;
  q4Status: string | null;
  q4CompletedAt: string | null;
  q4AssignedUser?: AssignedUser | null;
  client: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
  project?: { id: string; name: string } | null;
  machines?: Array<{
    id: string;
    inventoryItemId: string;
    serialNumber: string | null;
    notes: string | null;
    inventoryItem: {
      name: string;
      brand: string | null;
      model: string | null;
      capacity: number | null;
      unit: string | null;
    };
  }> | null;
}
interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
}
interface AcMachine {
  inventoryItemId: string;
  name: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  capacity: number | null;
  unit: string | null;
  count?: number;
}
interface ClientProject {
  id: string;
  name: string;
  locationAddress: string | null;
  latitude: number | null;
  longitude: number | null;
}
interface AppUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}
type FormData = Omit<
  AmcRecord,
  | "id"
  | "client"
  | "q1CompletedAt"
  | "q2CompletedAt"
  | "q3CompletedAt"
  | "q4CompletedAt"
  | "q1AssignedUser"
  | "q2AssignedUser"
  | "q3AssignedUser"
  | "q4AssignedUser"
> & {
  status: string | null;
  projectId: string | null;
  siteAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  currency: string | null;
};

const emptyForm = (): FormData => ({
  contractNo: "",
  clientId: null,
  projectId: null,
  description: null,
  amount: null,
  currency: null,
  amcType: "Non-Comprehensive",
  status: null,
  startDate: "",
  endDate: "",
  contactPerson: null,
  contactPhone: null,
  contactEmail: null,
  clientCompanyName: null,
  siteAddress: null,
  latitude: null,
  longitude: null,
  q1StartDate: null,
  q1EndDate: null,
  q1ServicingDate: null,
  q1Billing: null,
  q1BillingNotes: null,
  q1AssignedTo: null,
  q1Status: "pending",
  q2StartDate: null,
  q2EndDate: null,
  q2ServicingDate: null,
  q2Billing: null,
  q2BillingNotes: null,
  q2AssignedTo: null,
  q2Status: "pending",
  q3StartDate: null,
  q3EndDate: null,
  q3ServicingDate: null,
  q3Billing: null,
  q3BillingNotes: null,
  q3AssignedTo: null,
  q3Status: "pending",
  q4StartDate: null,
  q4EndDate: null,
  q4ServicingDate: null,
  q4Billing: null,
  q4BillingNotes: null,
  q4AssignedTo: null,
  q4Status: "pending",
});

function toInputDate(d: string | null | undefined) {
  if (!d) return "";
  // Use T12:00:00 to avoid UTC midnight shifting date back by one day in IST
  const dateStr = typeof d === "string" && d.length === 10 ? d + "T12:00:00" : d;
  const dt = new Date(dateStr);
  if (isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function getCurrencySymbol(code: string | null | undefined): string {
  if (!code) return "₹";
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}

function computeQuarterDates(
  startStr: string,
  endStr: string,
): Partial<FormData> {
  const start = new Date(startStr + "T12:00:00");
  const end = new Date(endStr + "T12:00:00");
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return {};
  const qMs = (end.getTime() - start.getTime()) / 4;
  const q1End = new Date(start.getTime() + qMs - 86400000);
  const q2Start = addDays(q1End, 1);
  const q2End = new Date(start.getTime() + qMs * 2 - 86400000);
  const q3Start = addDays(q2End, 1);
  const q3End = new Date(start.getTime() + qMs * 3 - 86400000);
  const q4Start = addDays(q3End, 1);
  const f = (d: Date) => { const y = d.getFullYear(); const m = String(d.getMonth()+1).padStart(2,"0"); const day = String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${day}`; };
  return {
    q1StartDate: f(start),
    q1EndDate: f(q1End),
    q1ServicingDate: f(q1End),
    q2StartDate: f(q2Start),
    q2EndDate: f(q2End),
    q2ServicingDate: f(q2End),
    q3StartDate: f(q3Start),
    q3EndDate: f(q3End),
    q3ServicingDate: f(q3End),
    q4StartDate: f(q4Start),
    q4EndDate: f(end),
    q4ServicingDate: f(end),
  };
}

function getQStatus(svcDate: string | null | undefined, status: string | null) {
  if (status === "done") return { type: "done" as const, diff: 0 };
  if (!svcDate) return { type: "notset" as const, diff: 0 };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(svcDate);
  d.setHours(0, 0, 0, 0);
  const diff = Math.ceil((d.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { type: "overdue" as const, diff };
  if (diff === 0) return { type: "today" as const, diff: 0 };
  if (diff <= 7) return { type: "soon" as const, diff };
  return { type: "upcoming" as const, diff };
}

const QUARTERS: { key: QuarterKey; label: string }[] = [
  { key: "q1", label: "Q1" },
  { key: "q2", label: "Q2" },
  { key: "q3", label: "Q3" },
  { key: "q4", label: "Q4" },
];
const Q_COLORS = {
  q1: {
    border: "border-sky-300 dark:border-sky-500/40",
    bg: "bg-sky-50 dark:bg-sky-500/10",
    text: "text-sky-700 dark:text-sky-400",
    dot: "bg-sky-400 dark:bg-sky-500",
  },
  q2: {
    border: "border-emerald-300 dark:border-emerald-500/40",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500 dark:bg-emerald-500",
  },
  q3: {
    border: "border-amber-300 dark:border-amber-500/40",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    text: "text-amber-700 dark:text-amber-400",
    dot: "bg-amber-400 dark:bg-amber-500",
  },
  q4: {
    border: "border-rose-300 dark:border-rose-500/40",
    bg: "bg-rose-50 dark:bg-rose-500/10",
    text: "text-rose-700 dark:text-rose-400",
    dot: "bg-rose-400 dark:bg-rose-500",
  },
};

function QChip({
  svcDate,
  status,
}: {
  svcDate: string | null;
  status: string | null;
}) {
  const { formatDate } = usePreferences();
  const fmtShort = (d: string | null | undefined) => (!d ? "—" : formatDate(d));
  const s = getQStatus(svcDate, status);
  if (s.type === "done")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-500/15 rounded-md px-1.5 py-0.5 whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" /> Done
      </span>
    );
  if (s.type === "notset")
    return <span className="text-[11px] text-muted-foreground">Not set</span>;
  if (s.type === "overdue")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-500/15 rounded-md px-1.5 py-0.5 whitespace-nowrap">
        <AlertCircle className="h-3 w-3" /> {Math.abs(s.diff)}d overdue
      </span>
    );
  if (s.type === "today")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/15 rounded-md px-1.5 py-0.5 whitespace-nowrap">
        <Clock className="h-3 w-3" /> Today
      </span>
    );
  if (s.type === "soon")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15 rounded-md px-1.5 py-0.5 whitespace-nowrap">
        <Clock className="h-3 w-3" /> In {s.diff}d
      </span>
    );
  return (
    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
      {fmtShort(svcDate)}
    </span>
  );
}

async function resizeImage(
  dataUrl: string,
  maxW = 1024,
  maxH = 768,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width: w, height: h } = img;
      if (w > maxW || h > maxH) {
        const scale = Math.min(maxW / w, maxH / h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.src = dataUrl;
  });
}

function AmcMultiAssign({
  value,
  users,
  onChange,
  disabled,
}: {
  value: string | null;
  users: AppUser[];
  onChange: (val: string | null) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const ids = value
    ? value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    onChange(next.length > 0 ? next.join(",") : null);
  };
  const label =
    ids.length === 0
      ? "Not assigned"
      : ids.length === 1
        ? (() => {
            const u = users.find((u) => u.id === ids[0]);
            return u ? `${u.firstName} ${u.lastName}`.trim() : ids[0];
          })()
        : `${ids.length} assigned`;
  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(v) => !disabled && setOpen(v)}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={`flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-sm text-left focus:outline-none ${disabled ? "opacity-50 cursor-not-allowed bg-muted/50" : "cursor-pointer"} ${ids.length === 0 ? "text-muted-foreground" : "text-foreground"}`}
        >
          <span className="truncate flex-1">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 ml-1 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1" align="start">
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {users.map((u) => {
            const checked = ids.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => toggle(u.id)}
                className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs text-left hover:bg-muted transition-colors ${checked ? "bg-primary/5" : ""}`}
              >
                <div
                  className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-muted-foreground"}`}
                >
                  {checked && <Check className="h-2.5 w-2.5 text-white" />}
                </div>
                <span className="truncate">
                  {u.firstName} {u.lastName}
                </span>
                {u.role && (
                  <span className="ml-auto text-muted-foreground capitalize shrink-0">
                    ({u.role})
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {ids.length > 0 && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="w-full mt-1 text-[11px] text-muted-foreground hover:text-destructive text-center py-1 border-t"
          >
            Clear all
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default function AmcRegisterPage() {
  const { formatDate, getDatePlaceholder } = usePreferences();
  const fmt = (d: string | null | undefined) => (!d ? "—" : formatDate(d));
  const fmtShort = (d: string | null | undefined) => (!d ? "—" : formatDate(d));
  const searchParams = useSearchParams();
  const [amcs, setAmcs] = React.useState<AmcRecord[]>([]);
  const [clients, setClients] = React.useState<Client[]>([]);
  const [clientProjects, setClientProjects] = React.useState<ClientProject[]>(
    [],
  );
  const [loadingProjects, setLoadingProjects] = React.useState(false);
  const [acMachines, setAcMachines] = React.useState<AcMachine[]>([]);
  const [loadingMachines, setLoadingMachines] = React.useState(false);
  const [selectedMachineIds, setSelectedMachineIds] = React.useState<
    Set<string>
  >(new Set());
  const [users, setUsers] = React.useState<AppUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [openDialog, setOpenDialog] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormData>(emptyForm());
  const [clientDropdownOpen, setClientDropdownOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [togglingQuarter, setTogglingQuarter] = React.useState<string | null>(
    null,
  );
  const [confirmDone, setConfirmDone] = React.useState<{
    amcId: string;
    quarter: QuarterKey;
    label: string;
    clientName: string;
  } | null>(null);
  const [showCompletionStep, setShowCompletionStep] = React.useState(false);
  const [completionTimeTaken, setCompletionTimeTaken] = React.useState("");
  const [completionNotes, setCompletionNotes] = React.useState("");
  const [partsEnabled, setPartsEnabled] = React.useState(false);
  const [parts, setParts] = React.useState<
    Array<{
      id: string;
      inventoryId: string;
      name: string;
      qtyStr: string;
      priceStr: string;
    }>
  >([]);
  const [inventoryItemsList, setInventoryItemsList] = React.useState<
    Array<{
      id: string;
      name: string;
      unit: string;
      category: string;
      unitPrice: number | null;
    }>
  >([]);
  const [openPartPopover, setOpenPartPopover] = React.useState<string | null>(
    null,
  );
  const [partSearches, setPartSearches] = React.useState<
    Record<string, string>
  >({});
  const [beforePhotos, setBeforePhotos] = React.useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = React.useState<string[]>([]);
  const [photoViewer, setPhotoViewer] = React.useState<{
    before: string[];
    after: string[];
    label: string;
    clientName: string;
    completedAt?: string | null;
    timeTaken?: number | null;
    notes?: string | null;
    parts?: any[];
    currency?: string | null;
  } | null>(null);
  const [renewId, setRenewId] = React.useState<string | null>(null);
  const [renewForm, setRenewForm] = React.useState({
    startDate: "",
    endDate: "",
    amount: "",
    currency: "INR",
  });
  const [renewSaving, setRenewSaving] = React.useState(false);
  const [renewErrors, setRenewErrors] = React.useState<Record<string, string>>(
    {},
  );
  const [companyCurrency, setCompanyCurrency] = React.useState<string>("INR");
  const [taxConfig, setTaxConfig] = React.useState<{
    taxRateDefault?: number;
    taxType?: string;
    taxCountry?: string;
  } | null>(null);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const [pagination, setPagination] = React.useState<{
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  } | null>(null);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");

  const fetchAmcs = React.useCallback(
    async (q?: string, pg?: number, ps?: number, sf?: string, tf?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q) params.set("search", q);
        params.set("page", String(pg ?? page));
        params.set("limit", String(ps ?? pageSize));
        const resolvedSf = sf !== undefined ? sf : statusFilter;
        const resolvedTf = tf !== undefined ? tf : typeFilter;
        if (resolvedSf !== "all") params.set("status", resolvedSf);
        if (resolvedTf !== "all") params.set("amcType", resolvedTf);
        const res = await api.get(`/api/amc?${params}`);
        if (res.data.success) {
          setAmcs(res.data.data);
          setPagination(res.data.pagination || null);
        }
      } catch {
        toast.error("Failed to load AMC records");
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, statusFilter, typeFilter],
  );

  const fetchClients = React.useCallback(async () => {
    try {
      const res = await api.get("/api/clients?limit=500");
      if (res.data.success) {
        const payload = res.data.data;
        setClients(Array.isArray(payload) ? payload : (payload?.data ?? []));
      }
    } catch {}
  }, []);

  const fetchUsers = React.useCallback(async () => {
    try {
      const res = await api.get("/api/users?role=worker,technician");
      if (res.data.success) setUsers(res.data.data || []);
    } catch {}
  }, []);

  React.useEffect(() => {
    fetchAmcs();
    fetchClients();
    fetchUsers();
  }, [fetchAmcs, fetchClients, fetchUsers]);

  React.useEffect(() => {
    api
      .get("/api/currency-settings", { suppressErrorToast: true } as any)
      .then((res) => {
        if (res.data.success)
          setCompanyCurrency(res.data.data?.currencyConfig?.currency || "INR");
      })
      .catch(() => {});
    api
      .get("/api/company/tax-config", { suppressErrorToast: true } as any)
      .then((res) => {
        if (res.data.success) setTaxConfig(res.data.data);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (searchParams.get("action") === "create") openCreate();
  }, [searchParams]);

  React.useEffect(() => {
    // Only auto-compute quarter dates when CREATING (not editing)
    // Editing should preserve saved servicing dates
    if (!editingId && form.startDate && form.endDate) {
      const qDates = computeQuarterDates(form.startDate, form.endDate);
      if (Object.keys(qDates).length > 0)
        setForm((prev) => ({ ...prev, ...qDates }));
    }
  }, [editingId, form.startDate, form.endDate]);

  React.useEffect(() => {
    if (!form.clientId) {
      setClientProjects([]);
      return;
    }
    setLoadingProjects(true);
    api
      .get(`/api/projects?clientId=${form.clientId}&limit=100`)
      .then((res) =>
        setClientProjects(
          (res.data.data?.projects || []).map((p: any) => ({
            id: p.id,
            name: p.name,
            locationAddress: p.locationAddress ?? null,
            latitude: p.latitude != null ? Number(p.latitude) : null,
            longitude: p.longitude != null ? Number(p.longitude) : null,
          })),
        ),
      )
      .catch(() => {})
      .finally(() => setLoadingProjects(false));
  }, [form.clientId]);

  React.useEffect(() => {
    if (!openDialog) return;
    setLoadingMachines(true);
    const url = form.projectId
      ? `/api/amc/machines?projectId=${form.projectId}`
      : "/api/amc/machines";
    api
      .get(url, { suppressErrorToast: true } as any)
      .then((res) => setAcMachines(res.data.data || []))
      .catch(() => setAcMachines([]))
      .finally(() => setLoadingMachines(false));
  }, [form.projectId, openDialog]);

  React.useEffect(() => {
    if (!confirmDone || inventoryItemsList.length > 0) return;
    api
      .get("/api/inventory/stock?limit=500&page=1&sortBy=name&sortOrder=asc")
      .then((res) => {
        const items = res.data.data?.items || [];
        setInventoryItemsList(
          items.map((it: any) => ({
            id: it.id,
            name: it.name,
            unit: it.unit || "",
            category: it.category || "",
            unitPrice: it.unitPrice != null ? Number(it.unitPrice) : null,
          })),
        );
      })
      .catch(() => {});
  }, [confirmDone]);

  const openCreate = async () => {
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setSelectedMachineIds(new Set());
    setOpenDialog(true);
    try {
      const res = await api.get("/api/amc/next-number");
      if (res.data.success)
        setForm((f) => ({ ...f, contractNo: res.data.data }));
    } catch {}
  };

  const openEdit = (amc: AmcRecord) => {
    setEditingId(amc.id);
    setForm({
      contractNo: amc.contractNo,
      clientId: amc.clientId,
      projectId: (amc as any).projectId ?? null,
      description: amc.description,
      amount: amc.amount,
      currency: amc.currency ?? null,
      amcType: amc.amcType,
      status: amc.status,
      startDate: toInputDate(amc.startDate),
      endDate: toInputDate(amc.endDate),
      contactPerson: amc.contactPerson,
      contactPhone: amc.contactPhone,
      contactEmail: amc.contactEmail,
      clientCompanyName: (amc as any).clientCompanyName ?? null,
      siteAddress: (amc as any).siteAddress ?? null,
      latitude: (amc as any).latitude ?? null,
      longitude: (amc as any).longitude ?? null,
      q1StartDate: toInputDate(amc.q1StartDate),
      q1EndDate: toInputDate(amc.q1EndDate),
      q1ServicingDate: toInputDate(amc.q1ServicingDate),
      q1Billing: amc.q1Billing,
      q1BillingNotes: amc.q1BillingNotes,
      q1AssignedTo: amc.q1AssignedTo,
      q1Status: amc.q1Status,
      q2StartDate: toInputDate(amc.q2StartDate),
      q2EndDate: toInputDate(amc.q2EndDate),
      q2ServicingDate: toInputDate(amc.q2ServicingDate),
      q2Billing: amc.q2Billing,
      q2BillingNotes: amc.q2BillingNotes,
      q2AssignedTo: amc.q2AssignedTo,
      q2Status: amc.q2Status,
      q3StartDate: toInputDate(amc.q3StartDate),
      q3EndDate: toInputDate(amc.q3EndDate),
      q3ServicingDate: toInputDate(amc.q3ServicingDate),
      q3Billing: amc.q3Billing,
      q3BillingNotes: amc.q3BillingNotes,
      q3AssignedTo: amc.q3AssignedTo,
      q3Status: amc.q3Status,
      q4StartDate: toInputDate(amc.q4StartDate),
      q4EndDate: toInputDate(amc.q4EndDate),
      q4ServicingDate: toInputDate(amc.q4ServicingDate),
      q4Billing: amc.q4Billing,
      q4BillingNotes: amc.q4BillingNotes,
      q4AssignedTo: amc.q4AssignedTo,
      q4Status: amc.q4Status,
    });
    setErrors({});
    const savedMachines: string[] = ((amc as any).machines || []).map(
      (m: any) => m.inventoryItemId,
    );
    setSelectedMachineIds(new Set(savedMachines));
    setOpenDialog(true);
  };

  const setField = (key: string, val: any) => {
    setForm((prev) => ({ ...prev, [key]: val === "" ? null : val }));
    if (errors[key])
      setErrors((prev) => {
        const e = { ...prev };
        delete e[key];
        return e;
      });
  };

  const handleDateChange = (field: "startDate" | "endDate", val: string) => {
    setForm((prev) => ({ ...prev, [field]: val }));
    if (errors[field])
      setErrors((prev) => {
        const e = { ...prev };
        delete e[field];
        return e;
      });
  };

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};
    if (editingId && !form.contractNo.trim())
      newErrors.contractNo = "Contract number is required";
    if (!form.startDate) newErrors.startDate = "Start date is required";
    if (!form.endDate) newErrors.endDate = "End date is required";
    if (!form.contactPerson?.trim())
      newErrors.contactPerson = "Contact person name is required";
    if (!form.contactPhone?.trim())
      newErrors.contactPhone = "Contact person phone is required";
    if (!form.clientCompanyName?.trim())
      newErrors.clientCompanyName = "Company name is required";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setSaving(true);
    try {
      const selectedMachines = acMachines
        .filter((m) => selectedMachineIds.has(m.inventoryItemId))
        .map((m) => ({
          inventoryItemId: m.inventoryItemId,
          serialNumber: m.serialNumber || null,
        }));

      if (!editingId && selectedMachines.length === 0) {
        toast.error(
          "Please select at least one AC System item to create an AMC",
        );
        setSaving(false);
        return;
      }

      if (editingId) {
        // Edit: update single AMC with all selected machines
        const payload = {
          ...form,
          amount: form.amount ? Number(form.amount) : null,
          currency: form.currency || null,
          machines: selectedMachines,
        };
        await api.post(`/api/amc/${editingId}`, payload);
        toast.success("AMC updated");
      } else if (selectedMachines.length > 1) {
        // Create: one AMC per machine
        for (const machine of selectedMachines) {
          const payload = {
            ...form,
            contractNo: "", // API auto-generates unique number per AMC
            amount: form.amount ? Number(form.amount) : null,
            currency: form.currency || null,
            machines: [machine],
          };
          await api.post("/api/amc", payload);
        }
        toast.success(`${selectedMachines.length} AMC records created`);
        fetchClients();
        setPage(1);
      } else {
        // Create: single machine or no machine
        const payload = {
          ...form,
          amount: form.amount ? Number(form.amount) : null,
          currency: form.currency || null,
          machines: selectedMachines,
        };
        await api.post("/api/amc", payload);
        toast.success("AMC created");
        fetchClients();
        setPage(1);
      }

      setOpenDialog(false);
      fetchAmcs(search || undefined, editingId ? page : 1, pageSize);
    } catch {
      toast.error("Failed to save AMC");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await api.delete(`/api/amc/${deleteId}`);
      toast.success("AMC deleted");
      setDeleteId(null);
      fetchAmcs(search || undefined, page, pageSize);
    } catch {
      toast.error("Failed to delete AMC");
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkDone = async () => {
    if (!confirmDone) return;
    if (!completionTimeTaken || Number(completionTimeTaken) <= 0) {
      toast.error("Time Taken is required");
      return;
    }
    if (beforePhotos.length === 0) {
      toast.error("Please upload at least one Before Service photo");
      return;
    }
    if (afterPhotos.length === 0) {
      toast.error("Please upload at least one After Service photo");
      return;
    }
    if (partsEnabled && parts.filter((p) => p.name).length === 0) {
      toast.error("Please add at least one part, or disable Part Replacement");
      return;
    }
    const { amcId, quarter } = confirmDone;
    setTogglingQuarter(`${amcId}_${quarter}`);
    setConfirmDone(null);
    setShowCompletionStep(false);
    try {
      const res = await api.post(`/api/amc/${amcId}/quarter`, {
        quarter,
        status: "done",
        timeTaken: completionTimeTaken ? Number(completionTimeTaken) : null,
        completionNotes: completionNotes || null,
        parts:
          partsEnabled && parts.filter((p) => p.name).length > 0
            ? parts
                .filter((p) => p.name)
                .map((p) => ({
                  name: p.name,
                  qty: Number(p.qtyStr) || 1,
                  price: Number(p.priceStr) || 0,
                }))
            : null,
        beforePhotos: beforePhotos.length > 0 ? beforePhotos : null,
        afterPhotos: afterPhotos.length > 0 ? afterPhotos : null,
      });
      if (res.data.success) {
        setAmcs((prev) =>
          prev.map((a) => (a.id === amcId ? { ...a, ...res.data.data } : a)),
        );
        toast.success(`${quarter.toUpperCase()} marked as done`);
        setCompletionTimeTaken("");
        setCompletionNotes("");
        setPartsEnabled(false);
        setParts([]);
        setPartSearches({});
        setOpenPartPopover(null);
        setBeforePhotos([]);
        setAfterPhotos([]);
      }
    } catch {
      toast.error("Failed to update quarter status");
    } finally {
      setTogglingQuarter(null);
    }
  };

  const openRenew = (amc: AmcRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    const today = new Date();
    const nextYear = new Date(today);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setRenewForm({
      startDate: today.toISOString().split("T")[0],
      endDate: nextYear.toISOString().split("T")[0],
      amount: "",
      currency: amc.currency || companyCurrency || "INR",
    });
    setRenewErrors({});
    setRenewId(amc.id);
  };

  const handleRenew = async () => {
    const errs: Record<string, string> = {};
    if (!renewForm.startDate) errs.startDate = "Start date required";
    if (!renewForm.endDate) errs.endDate = "End date required";
    if (
      renewForm.startDate &&
      renewForm.endDate &&
      new Date(renewForm.endDate) <= new Date(renewForm.startDate)
    )
      errs.endDate = "End date must be after start date";
    if (Object.keys(errs).length > 0) {
      setRenewErrors(errs);
      return;
    }

    const amc = amcs.find((a) => a.id === renewId);
    if (!amc) return;
    const qDates = computeQuarterDates(renewForm.startDate, renewForm.endDate);
    const payload = {
      contractNo: amc.contractNo,
      clientId: amc.clientId,
      description: amc.description,
      amount: renewForm.amount !== "" ? Number(renewForm.amount) : null,
      currency: renewForm.currency || null,
      amcType: amc.amcType,
      startDate: renewForm.startDate,
      endDate: renewForm.endDate,
      contactPerson: amc.contactPerson,
      contactPhone: amc.contactPhone,
      contactEmail: amc.contactEmail,
      q1Status: "pending",
      q1Billing: null,
      q1BillingNotes: null,
      q1AssignedTo: null,
      q2Status: "pending",
      q2Billing: null,
      q2BillingNotes: null,
      q2AssignedTo: null,
      q3Status: "pending",
      q3Billing: null,
      q3BillingNotes: null,
      q3AssignedTo: null,
      q4Status: "pending",
      q4Billing: null,
      q4BillingNotes: null,
      q4AssignedTo: null,
      ...qDates,
    };
    setRenewSaving(true);
    try {
      await api.post(`/api/amc/${renewId}/renew`, payload);
      toast.success("AMC renewed successfully");
      setRenewId(null);
      fetchAmcs(search || undefined, page, pageSize);
    } catch {
      toast.error("Failed to renew AMC");
    } finally {
      setRenewSaving(false);
    }
  };

  const amcStatus = (amc: AmcRecord) => {
    if (amc.status) return amc.status;
    const now = new Date();
    if (new Date(amc.endDate) < now) return "expired";
    if (new Date(amc.startDate) <= now) return "active";
    return "inactive";
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">AMC Register <PageInfoTooltip pageKey="amc-register" /></h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Annual Maintenance Contract management
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add AMC
        </Button>
      </div>

      {/* Search + Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by contract, client, contact..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                  fetchAmcs(e.target.value || undefined, 1, pageSize, statusFilter, typeFilter);
                }}
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
                fetchAmcs(search || undefined, 1, pageSize, v, typeFilter);
              }}
            >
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
            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                setPage(1);
                fetchAmcs(search || undefined, 1, pageSize, statusFilter, v);
              }}
            >
              <SelectTrigger className="w-full sm:w-[160px]">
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

      {/* List */}
      <Card>
        <CardContent className="p-0">
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : amcs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
          <FileText className="h-10 w-10 mb-3 opacity-25" />
          <p className="font-medium">No AMC records found</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={openCreate}
          >
            Add your first AMC
          </Button>
        </div>
      ) : (
        <ScrollableTable>
          <Table className="min-w-[1200px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-9" />
                <TableHead className="w-8">#</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Project</TableHead>
                <TableHead className="whitespace-nowrap">Contract No</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>AMC Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[88px]">Q1</TableHead>
                <TableHead className="w-[88px]">Q2</TableHead>
                <TableHead className="w-[88px]">Q3</TableHead>
                <TableHead className="w-[88px]">Q4</TableHead>
                <TableHead className="text-right w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {amcs.map((amc, idx) => {
                const status = amcStatus(amc);
                const isExpanded = expandedId === amc.id;
                return (
                  <React.Fragment key={amc.id}>
                    <TableRow
                      className={`cursor-pointer hover:bg-muted/50 ${isExpanded ? "bg-muted/30" : ""}`}
                      onClick={() => setExpandedId(isExpanded ? null : amc.id)}
                    >
                      <TableCell className="text-muted-foreground">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-teal-600" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-foreground">
                          {amc.client?.name || amc.contactPerson || (
                            <span className="text-muted-foreground font-normal italic">
                              No client
                            </span>
                          )}
                        </p>
                        {amc.contactPerson &&
                          amc.client?.name &&
                          amc.contactPerson !== amc.client.name && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {amc.contactPerson}
                            </p>
                          )}
                      </TableCell>
                      <TableCell>
                        {amc.project?.name ? (
                          <span className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                            {amc.project.name}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono whitespace-nowrap">
                        {amc.contractNo}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground whitespace-nowrap">
                        {amc.amount != null ? (
                          (() => {
                            const sym = getCurrencySymbol(amc.currency);
                            const base = Number(amc.amount);
                            const curr = (amc.currency || "INR").toUpperCase();
                            const isIndia = ["india", "in"].includes(
                              (taxConfig?.taxCountry || "").trim().toLowerCase()
                            );
                            const taxRate =
                              isIndia && curr === "INR" && taxConfig?.taxRateDefault
                                ? Number(taxConfig.taxRateDefault)
                                : 0;
                            const hasTax = taxRate > 0;
                            const total = hasTax
                              ? base + (base * taxRate) / 100
                              : base;
                            return (
                              <>
                                {sym}{total.toLocaleString("en-IN")}
                                {hasTax && (
                                  <span className="block text-[10px] text-muted-foreground font-normal">
                                    incl. {taxConfig?.taxType || "GST"}
                                  </span>
                                )}
                              </>
                            );
                          })()
                        ) : (
                          <span className="text-muted-foreground font-normal">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            amc.amcType === "Comprehensive"
                              ? "bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-400 border-0"
                              : "bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground border-0"
                          }
                        >
                          {amc.amcType === "Comprehensive" ? "Comp." : "Non-Comp."}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {fmtShort(amc.startDate)} – {fmtShort(amc.endDate)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            status === "active"
                              ? "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400 border-0"
                              : status === "expired"
                              ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400 border-0"
                              : "bg-gray-100 text-gray-600 dark:bg-muted dark:text-muted-foreground border-0"
                          }
                        >
                          {status === "active" ? "Active" : status === "expired" ? "Expired" : "Inactive"}
                        </Badge>
                      </TableCell>
                      {QUARTERS.map(({ key }) => (
                        <TableCell key={key}>
                          <QChip
                            svcDate={(amc as any)[`${key}ServicingDate`]}
                            status={(amc as any)[`${key}Status`]}
                          />
                        </TableCell>
                      ))}
                      <TableCell
                        className="w-[100px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(() => {
                          const allDone = QUARTERS.every(
                            ({ key }) =>
                              (amc as any)[`${key}Status`] === "done",
                          );
                          const showRenew = status === "expired" || allDone;
                          return (
                            <div className="flex justify-end items-center gap-1 whitespace-nowrap">
                              {showRenew ? (
                                <button
                                  className="p-1.5 rounded-md hover:bg-teal-50 dark:hover:bg-teal-500/15 transition-colors"
                                  onClick={(e) => openRenew(amc, e)}
                                  title={
                                    allDone
                                      ? "All quarters done — Renew AMC"
                                      : "Renew AMC"
                                  }
                                >
                                  <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
                                </button>
                              ) : (
                                <button
                                  className="p-1.5 rounded-md hover:bg-muted transition-colors"
                                  onClick={() => openEdit(amc)}
                                >
                                  <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                                </button>
                              )}
                              <button
                                className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                                onClick={() => setDeleteId(amc.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-400" />
                              </button>
                            </div>
                          );
                        })()}
                      </TableCell>
                    </TableRow>

                    {/* Expanded detail row */}
                    {isExpanded && (
                      <TableRow className="bg-muted/20 hover:bg-muted/20">
                        <TableCell colSpan={14} className="px-5 py-5">
                          <div className="flex gap-4">
                            {/* Contact card */}
                            <div className="w-48 shrink-0 bg-card border rounded-lg p-3.5 space-y-2.5 self-start">
                              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Contact
                              </p>
                              <div className="space-y-1.5">
                                {amc.contactPerson && (
                                  <div className="flex items-start gap-2">
                                    <User className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                                    <span className="text-sm font-medium leading-tight">
                                      {amc.contactPerson}
                                    </span>
                                  </div>
                                )}
                                {amc.contactPhone && (
                                  <div className="flex items-center gap-2">
                                    <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <a
                                      href={`tel:${amc.contactPhone}`}
                                      className="text-teal-600 hover:underline text-xs"
                                    >
                                      {amc.contactPhone}
                                    </a>
                                  </div>
                                )}
                                {amc.contactEmail && (
                                  <div className="flex items-center gap-2">
                                    <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <a
                                      href={`mailto:${amc.contactEmail}`}
                                      className="text-teal-600 hover:underline text-xs truncate"
                                    >
                                      {amc.contactEmail}
                                    </a>
                                  </div>
                                )}
                                {!amc.contactPerson &&
                                  !amc.contactPhone &&
                                  !amc.contactEmail && (
                                    <p className="text-xs text-muted-foreground italic">
                                      No contact details
                                    </p>
                                  )}
                              </div>
                              {amc.amount != null &&
                                (() => {
                                  const sym = getCurrencySymbol(amc.currency);
                                  const base = Number(amc.amount);
                                  const curr = (amc.currency || "INR").toUpperCase();
                                  const isIndia = ["india", "in"].includes(
                                    (taxConfig?.taxCountry || "").trim().toLowerCase()
                                  );
                                  const taxRate =
                                    isIndia && curr === "INR" && taxConfig?.taxRateDefault
                                      ? Number(taxConfig.taxRateDefault)
                                      : 0;
                                  const hasTax = taxRate > 0;
                                  const total = hasTax
                                    ? base + (base * taxRate) / 100
                                    : base;
                                  return (
                                    <div className="pt-2 border-t flex items-center gap-1.5">
                                      <IndianRupee className="h-3.5 w-3.5 text-muted-foreground" />
                                      <span className="text-sm font-semibold">
                                        {sym}
                                        {total.toLocaleString("en-IN")}
                                      </span>
                                      {hasTax && (
                                        <span className="text-[10px] text-muted-foreground font-normal">
                                          incl. {taxConfig?.taxType || "GST"}
                                        </span>
                                      )}
                                      {amc.currency &&
                                        amc.currency !== "INR" && (
                                          <span className="text-xs text-muted-foreground">
                                            {amc.currency}
                                          </span>
                                        )}
                                    </div>
                                  );
                                })()}
                              {amc.description && (
                                <div className="pt-2 border-t">
                                  <p className="text-xs text-muted-foreground leading-relaxed">
                                    {amc.description}
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Project + Machines card */}
                            {((amc as any).project ||
                              (amc as any).machines?.length > 0) && (
                              <div className="w-52 shrink-0 bg-card border rounded-lg p-3.5 space-y-2.5 self-start">
                                {(amc as any).project && (
                                  <div>
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                                      Project
                                    </p>
                                    <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                                      {(amc as any).project.name}
                                    </p>
                                  </div>
                                )}
                                {(amc as any).machines?.length > 0 && (
                                  <div
                                    className={`${(amc as any).project ? "pt-2 border-t" : ""}`}
                                  >
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                                      AC Machines{" "}
                                      <span className="normal-case font-normal">
                                        ({(amc as any).machines.length})
                                      </span>
                                    </p>
                                    <div className="space-y-1.5">
                                      {(amc as any).machines.map((m: any) => (
                                        <div
                                          key={m.id}
                                          className="flex items-start gap-1.5"
                                        >
                                          <span className="inline-block mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
                                          <div>
                                            <p className="text-xs font-medium leading-tight">
                                              {m.inventoryItem.name}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                              {[
                                                m.inventoryItem.brand,
                                                m.inventoryItem.model,
                                                m.inventoryItem.capacity
                                                  ? `${m.inventoryItem.capacity} ${m.inventoryItem.unit || "TR"}`
                                                  : null,
                                              ]
                                                .filter(Boolean)
                                                .join(" · ")}
                                            </p>
                                            {m.serialNumber && (
                                              <p className="text-[11px] text-muted-foreground">
                                                S/N: {m.serialNumber}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Q1–Q4: 2×2 grid — always fits, never overflows */}
                            <div className="flex-1 grid grid-cols-2 gap-3">
                              {QUARTERS.map(({ key, label }) => {
                                const c = Q_COLORS[key];
                                const svcDate = (amc as any)[
                                  `${key}ServicingDate`
                                ];
                                const qStatus = (amc as any)[`${key}Status`];
                                const completedAt = (amc as any)[
                                  `${key}CompletedAt`
                                ];
                                const au = (amc as any)[
                                  `${key}AssignedUser`
                                ] as AssignedUser | null;
                                const billing = (amc as any)[
                                  `${key}Billing`
                                ] as string | null;
                                const billingNotes = (amc as any)[
                                  `${key}BillingNotes`
                                ] as string | null;
                                const s = getQStatus(svcDate, qStatus);
                                const isDone = s.type === "done";
                                const isToggling =
                                  togglingQuarter === `${amc.id}_${key}`;
                                return (
                                  <div
                                    key={key}
                                    className={`bg-card rounded-xl border-2 ${c.border} overflow-hidden`}
                                  >
                                    <div
                                      className={`${c.bg} px-3 py-2 flex items-center justify-between`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`h-2 w-2 rounded-full ${c.dot}`}
                                        />
                                        <span
                                          className={`font-bold text-sm ${c.text}`}
                                        >
                                          {label}
                                        </span>
                                      </div>
                                      {isDone && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-500/15 rounded-full px-2 py-0.5">
                                          <CheckCircle2 className="h-3 w-3" />{" "}
                                          Done
                                        </span>
                                      )}
                                      {!isDone && s.type === "overdue" && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-500/15 rounded-full px-2 py-0.5">
                                          <AlertCircle className="h-3 w-3" />{" "}
                                          Overdue
                                        </span>
                                      )}
                                      {!isDone &&
                                        (s.type === "today" ||
                                          s.type === "soon") && (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/15 rounded-full px-2 py-0.5">
                                            <Clock className="h-3 w-3" />{" "}
                                            {s.type === "today"
                                              ? "Today"
                                              : `In ${s.diff}d`}
                                          </span>
                                        )}
                                    </div>
                                    <div className="px-3 py-2.5 space-y-1.5 text-xs">
                                      <div className="flex justify-between text-muted-foreground">
                                        <span>Period</span>
                                        <span className="text-foreground font-medium">
                                          {fmtShort(
                                            (amc as any)[`${key}StartDate`],
                                          )}{" "}
                                          –{" "}
                                          {fmtShort(
                                            (amc as any)[`${key}EndDate`],
                                          )}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-muted-foreground">
                                        <span>Servicing</span>
                                        <span
                                          className={`font-medium ${s.type === "overdue" ? "text-red-600" : "text-foreground"}`}
                                        >
                                          {fmt(svcDate)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-muted-foreground">
                                        <span>Assigned</span>
                                        <span
                                          className={`font-medium ${au ? "text-foreground" : "opacity-40 italic"}`}
                                        >
                                          {(() => {
                                            const raw = (amc as any)[
                                              `${key}AssignedTo`
                                            ] as string | null;
                                            if (!raw) return "Not assigned";
                                            const ids = raw
                                              .split(",")
                                              .map((s: string) => s.trim())
                                              .filter(Boolean);
                                            if (ids.length === 1 && au)
                                              return `${au.firstName} ${au.lastName}`;
                                            return `${ids.length} assigned`;
                                          })()}
                                        </span>
                                      </div>
                                      {billing && (
                                        <div className="flex justify-between text-muted-foreground">
                                          <span>Billing</span>
                                          <span className="text-foreground">
                                            {billing}
                                          </span>
                                        </div>
                                      )}
                                      {completedAt && (
                                        <div className="border-t pt-1.5">
                                          {(() => {
                                            const bp: string[] = (() => {
                                              try {
                                                return JSON.parse(
                                                  (amc as any)[
                                                    `${key}BeforePhotos`
                                                  ] || "[]",
                                                );
                                              } catch {
                                                return [];
                                              }
                                            })();
                                            const ap: string[] = (() => {
                                              try {
                                                return JSON.parse(
                                                  (amc as any)[
                                                    `${key}AfterPhotos`
                                                  ] || "[]",
                                                );
                                              } catch {
                                                return [];
                                              }
                                            })();
                                            const pts: any[] = (() => {
                                              try {
                                                return JSON.parse(
                                                  (amc as any)[`${key}Parts`] ||
                                                    "[]",
                                                );
                                              } catch {
                                                return [];
                                              }
                                            })();
                                            const timeTaken = (amc as any)[
                                              `${key}TimeTaken`
                                            ];
                                            const notes = (amc as any)[
                                              `${key}CompletionNotes`
                                            ];
                                            return (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setPhotoViewer({
                                                    before: bp,
                                                    after: ap,
                                                    label,
                                                    clientName:
                                                      amc.client?.name ||
                                                      amc.contractNo,
                                                    completedAt,
                                                    timeTaken,
                                                    notes,
                                                    parts: pts,
                                                    currency: amc.currency,
                                                  });
                                                }}
                                                className="flex items-center gap-1.5 text-[11px] font-medium text-teal-600 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 dark:hover:bg-teal-500/25 border border-teal-200 dark:border-teal-500/30 rounded-md px-2 py-1 transition-colors"
                                              >
                                                <FileText className="h-3 w-3" />
                                                View Service Report
                                                {bp.length + ap.length > 0 && (
                                                  <span className="bg-teal-600 text-white rounded-full px-1.5 py-0.5 text-[10px] leading-none">
                                                    {bp.length + ap.length} 📷
                                                  </span>
                                                )}
                                              </button>
                                            );
                                          })()}
                                        </div>
                                      )}
                                      {billingNotes && (
                                        <p className="italic text-muted-foreground border-t pt-1">
                                          {billingNotes}
                                        </p>
                                      )}
                                    </div>
                                    {!isDone && (
                                      <div className="px-3 pb-3 space-y-1">
                                        <button
                                          disabled={
                                            isToggling || status === "expired"
                                          }
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setConfirmDone({
                                              amcId: amc.id,
                                              quarter: key,
                                              label,
                                              clientName:
                                                amc.client?.name ||
                                                amc.contractNo,
                                            });
                                          }}
                                          className="w-full flex items-center justify-center gap-2 h-8 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                          {isToggling ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <>
                                              <CalendarCheck className="h-3.5 w-3.5" />{" "}
                                              Mark Done
                                            </>
                                          )}
                                        </button>
                                        {status === "expired" && (
                                          <p className="text-[10px] text-red-500 text-center">
                                            AMC expired — renew to mark done
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
          {pagination && pagination.total > 0 && (
            <div className="border-t p-4">
              <PaginationControls
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                pageSize={pageSize}
                totalItems={pagination.total}
                onPageChange={(newPage) => {
                  setPage(newPage);
                  fetchAmcs(search || undefined, newPage, pageSize, statusFilter, typeFilter);
                }}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize);
                  setPage(1);
                  fetchAmcs(search || undefined, 1, newSize, statusFilter, typeFilter);
                }}
              />
            </div>
          )}
        </ScrollableTable>
      )}
        </CardContent>
      </Card>


      {/* Create / Edit Dialog */}
      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent
          className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>{editingId ? "Edit AMC" : "Add New AMC"}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 py-2">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b pb-2">
                Basic Information
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Contract No</Label>
                  <Input
                    value={form.contractNo}
                    readOnly={!editingId}
                    onChange={
                      editingId
                        ? (e) => setField("contractNo", e.target.value)
                        : undefined
                    }
                    placeholder={!editingId ? "Generating…" : "AMC-2025-001"}
                    className={`${errors.contractNo ? "border-destructive" : ""} ${!editingId ? "bg-muted text-muted-foreground cursor-default" : ""}`}
                  />
                  {errors.contractNo && (
                    <p className="text-xs text-destructive">
                      {errors.contractNo}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Customer</Label>
                  <Popover open={clientDropdownOpen} onOpenChange={setClientDropdownOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        className="w-full justify-between font-normal h-10"
                      >
                        <span className="truncate">
                          {form.clientId
                            ? (clients.find((c) => c.id === form.clientId)?.name ?? "Select customer")
                            : "No customer"}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search customer..." />
                        <CommandList>
                          <CommandEmpty>No customer found.</CommandEmpty>
                          <CommandGroup>
                            <CommandItem
                              value="__none__"
                              onSelect={() => {
                                setForm((prev) => ({
                                  ...prev,
                                  clientId: null,
                                  projectId: null,
                                  contactPerson: null,
                                  contactPhone: null,
                                  contactEmail: null,
                                  clientCompanyName: null,
                                  siteAddress: null,
                                  latitude: null,
                                  longitude: null,
                                }));
                                setClientDropdownOpen(false);
                              }}
                            >
                              <Check className={`mr-2 h-4 w-4 ${!form.clientId ? "opacity-100" : "opacity-0"}`} />
                              No customer
                            </CommandItem>
                            {clients.map((c) => (
                              <CommandItem
                                key={c.id}
                                value={c.name}
                                onSelect={() => {
                                  setForm((prev) => ({
                                    ...prev,
                                    clientId: c.id,
                                    projectId: null,
                                    contactPerson: c.name || prev.contactPerson,
                                    contactPhone: (c as any).phone || prev.contactPhone,
                                    contactEmail: (c as any).email || prev.contactEmail,
                                    clientCompanyName: (c as any).companyName || prev.clientCompanyName,
                                    siteAddress: null,
                                    latitude: null,
                                    longitude: null,
                                  }));
                                  setClientDropdownOpen(false);
                                }}
                              >
                                <Check className={`mr-2 h-4 w-4 ${form.clientId === c.id ? "opacity-100" : "opacity-0"}`} />
                                {c.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                {form.clientId && (
                  <div className="space-y-1">
                    <Label>
                      Project{" "}
                      <span className="text-muted-foreground text-xs font-normal">
                        (optional)
                      </span>
                    </Label>
                    <Select
                      value={form.projectId || "__none__"}
                      onValueChange={(v) => {
                        if (v === "__none__") {
                          setForm((prev) => ({
                            ...prev,
                            projectId: null,
                            siteAddress: null,
                            latitude: null,
                            longitude: null,
                          }));
                        } else {
                          const project = clientProjects.find(
                            (p) => p.id === v,
                          );
                          setForm((prev) => ({
                            ...prev,
                            projectId: v,
                            siteAddress: project?.locationAddress || null,
                            latitude: project?.latitude || null,
                            longitude: project?.longitude || null,
                          }));
                        }
                      }}
                      disabled={loadingProjects}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            loadingProjects
                              ? "Loading projects..."
                              : clientProjects.length === 0
                                ? "No projects found"
                                : "Select project"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">No project</SelectItem>
                        {clientProjects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1">
                  <Label>Currency</Label>
                  <Select
                    value={form.currency || companyCurrency || "INR"}
                    onValueChange={(v) => setField("currency", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.symbol} {c.label} ({c.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>
                    Amount (
                    {getCurrencySymbol(form.currency || companyCurrency)})
                  </Label>
                  <Input
                    type="number"
                    value={form.amount ?? ""}
                    onChange={(e) =>
                      setField(
                        "amount",
                        e.target.value ? Number(e.target.value) : null,
                      )
                    }
                    placeholder="0"
                  />
                  {(form.currency || companyCurrency) === "INR" &&
                    taxConfig?.taxRateDefault && (
                      <p className="text-[11px] text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 rounded px-2 py-1">
                        {taxConfig.taxType ? `${taxConfig.taxType}` : "Tax"}{" "}
                        {taxConfig.taxRateDefault}% will be included as per
                        settings.
                        {form.amount
                          ? ` Tax: ₹${((Number(form.amount) * taxConfig.taxRateDefault) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                          : ""}
                      </p>
                    )}
                </div>
                <div className="space-y-1">
                  <Label>Type</Label>
                  <Select
                    value={form.amcType || "Non-Comprehensive"}
                    onValueChange={(v) => setField("amcType", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Non-Comprehensive">
                        Non-Comprehensive
                      </SelectItem>
                      <SelectItem value="Comprehensive">
                        Comprehensive
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Status Override</Label>
                  <Select
                    value={form.status || "__auto__"}
                    onValueChange={(v) =>
                      setField("status", v === "__auto__" ? null : v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__auto__">
                        Auto (based on dates)
                      </SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Override auto-computed status from dates
                  </p>
                </div>
                <div className="space-y-1">
                  <Label>
                    AMC Start Date <span className="text-destructive">*</span>
                  </Label>
                  <DatePicker
                    value={strToDate(form.startDate)}
                    onChange={(d) => handleDateChange("startDate", dateToStr(d))}
                    className={errors.startDate ? "border-destructive" : ""}
                  />
                  {errors.startDate && (
                    <p className="text-xs text-destructive">
                      {errors.startDate}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>
                    AMC End Date <span className="text-destructive">*</span>
                  </Label>
                  <DatePicker
                    value={strToDate(form.endDate)}
                    onChange={(d) => handleDateChange("endDate", dateToStr(d))}
                    disabled={(date) => {
                      const start = form.startDate ? new Date(form.startDate + "T00:00:00") : new Date();
                      start.setHours(0, 0, 0, 0);
                      return date < start;
                    }}
                    className={errors.endDate ? "border-destructive" : ""}
                  />
                  {errors.endDate && (
                    <p className="text-xs text-destructive">{errors.endDate}</p>
                  )}
                </div>
              </div>
              {form.startDate && form.endDate && (
                <p className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-md px-3 py-2">
                  Q1–Q4 dates are auto-calculated from the AMC period. You can
                  override servicing dates below.
                </p>
              )}
              <div className="space-y-1">
                <Label>Description / Notes</Label>
                <Textarea
                  value={form.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                  placeholder="Any additional notes..."
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Contact Person
                </p>
                {form.clientId && (
                  <p className="text-[11px] text-muted-foreground italic">
                    Auto-filled from selected client
                  </p>
                )}
              </div>
              {(() => {
                const isDisabled = !!form.clientId;
                return (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>
                        Company <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        value={form.clientCompanyName || ""}
                        onChange={(e) =>
                          setField("clientCompanyName", e.target.value)
                        }
                        placeholder="Company name"
                        disabled={isDisabled}
                        className={`${errors.clientCompanyName ? "border-destructive" : ""} ${isDisabled ? "bg-muted/50 cursor-not-allowed" : ""}`}
                      />
                      {errors.clientCompanyName && (
                        <p className="text-xs text-destructive">
                          {errors.clientCompanyName}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>
                        Name <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        value={form.contactPerson || ""}
                        onChange={(e) =>
                          setField("contactPerson", e.target.value)
                        }
                        placeholder="Contact name"
                        disabled={isDisabled}
                        className={`${errors.contactPerson ? "border-destructive" : ""} ${isDisabled ? "bg-muted/50 cursor-not-allowed" : ""}`}
                      />
                      {errors.contactPerson && (
                        <p className="text-xs text-destructive">
                          {errors.contactPerson}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>
                        Phone <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        value={form.contactPhone || ""}
                        onChange={(e) =>
                          setField("contactPhone", e.target.value)
                        }
                        placeholder="+91 98765 43210"
                        disabled={isDisabled}
                        className={`${errors.contactPhone ? "border-destructive" : ""} ${isDisabled ? "bg-muted/50 cursor-not-allowed" : ""}`}
                      />
                      {errors.contactPhone && (
                        <p className="text-xs text-destructive">
                          {errors.contactPhone}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        value={form.contactEmail || ""}
                        onChange={(e) =>
                          setField("contactEmail", e.target.value)
                        }
                        placeholder="contact@example.com"
                        disabled={isDisabled}
                        className={
                          isDisabled ? "bg-muted/50 cursor-not-allowed" : ""
                        }
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b pb-2">
                Site Address
              </p>
              <div className="space-y-1">
                <Label className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> Address
                </Label>
                <PlacesAutocomplete
                  value={form.siteAddress || ""}
                  onChange={(v) => setField("siteAddress", v)}
                  onPlaceSelect={(place: any) => {
                    setForm((prev) => ({
                      ...prev,
                      siteAddress:
                        place.formatted_address ||
                        place.name ||
                        prev.siteAddress,
                      latitude: place.geometry?.location?.lat ?? prev.latitude,
                      longitude:
                        place.geometry?.location?.lng ?? prev.longitude,
                    }));
                  }}
                  onLocationSelect={(lat: number, lng: number) => {
                    setForm((prev) => ({
                      ...prev,
                      latitude: lat,
                      longitude: lng,
                    }));
                  }}
                  placeholder="Search or enter site address..."
                />
              </div>
              <GoogleMapPicker
                latitude={form.latitude ?? undefined}
                longitude={form.longitude ?? undefined}
                onLocationChange={(lat, lng) =>
                  setForm((prev) => ({
                    ...prev,
                    latitude: lat,
                    longitude: lng,
                  }))
                }
                onAddressChange={(address) =>
                  setForm((prev) => ({ ...prev, siteAddress: address }))
                }
                height="h-52"
              />
              {form.latitude && form.longitude && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />{" "}
                  {Number(form.latitude).toFixed(6)},{" "}
                  {Number(form.longitude).toFixed(6)}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  AC Machines / Equipment
                  {form.projectId
                    ? " (from selected project)"
                    : " (all company machines)"}
                </p>
                {selectedMachineIds.size > 0 && (
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 rounded-full">
                    {selectedMachineIds.size} selected
                  </span>
                )}
              </div>
              {loadingMachines ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading
                  machines...
                </div>
              ) : acMachines.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2 italic">
                  {form.projectId
                    ? "No AC Systems found in this project."
                    : "No AC Systems found in inventory."}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {acMachines.map((m, idx) => {
                    const checked = selectedMachineIds.has(m.inventoryItemId);
                    return (
                      <label
                        key={`${m.inventoryItemId}_${m.serialNumber || ""}_${idx}`}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${checked ? "bg-teal-50 border-teal-200 dark:bg-teal-500/15 dark:border-teal-500/30" : "bg-card border-border hover:bg-muted/30"}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded accent-teal-600"
                          checked={checked}
                          onChange={() => {
                            setSelectedMachineIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(m.inventoryItemId))
                                next.delete(m.inventoryItemId);
                              else next.add(m.inventoryItemId);
                              return next;
                            });
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium leading-tight">
                            {m.name}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {[
                              m.brand,
                              m.model,
                              m.capacity
                                ? `${m.capacity} ${m.unit || "TR"}`
                                : null,
                              (m as any).count > 1
                                ? `${(m as any).count} units`
                                : null,
                              m.serialNumber ? `S/N: ${m.serialNumber}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {QUARTERS.map(({ key, label }) => {
              const isDone = (form as any)[`${key}Status`] === "done";
              const c = Q_COLORS[key];
              return (
                <div
                  key={key}
                  className={`space-y-3 ${isDone ? "opacity-60" : ""}`}
                >
                  <div className="flex items-center gap-2 border-b pb-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} />
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {label} — Quarter Details
                    </p>
                    {isDone && (
                      <span className="text-[11px] font-semibold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-500/15 px-2 py-0.5 rounded-full ml-1">
                        Locked
                      </span>
                    )}
                  </div>
                  {isDone && (
                    <p className="text-xs text-muted-foreground bg-muted/60 rounded-md px-3 py-2">
                      This quarter has been marked as done and is locked for
                      editing.
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{label} Start Date</Label>
                      <DatePicker
                        value={strToDate((form as any)[`${key}StartDate`])}
                        onChange={(d) => setField(`${key}StartDate`, dateToStr(d))}
                        disabled={isDone}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>{label} End Date</Label>
                      <DatePicker
                        value={strToDate((form as any)[`${key}EndDate`])}
                        onChange={(d) => setField(`${key}EndDate`, dateToStr(d))}
                        disabled={isDone}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Servicing Date</Label>
                      <DatePicker
                        value={strToDate((form as any)[`${key}ServicingDate`])}
                        onChange={(d) => setField(`${key}ServicingDate`, dateToStr(d))}
                        disabled={isDone}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Assign To</Label>
                      <AmcMultiAssign
                        value={(form as any)[`${key}AssignedTo`] || null}
                        users={users}
                        onChange={(val) => setField(`${key}AssignedTo`, val)}
                        disabled={isDone}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Billing Status</Label>
                      <Input
                        value={(form as any)[`${key}Billing`] || ""}
                        onChange={(e) =>
                          setField(`${key}Billing`, e.target.value)
                        }
                        placeholder="e.g. Billed, Pending..."
                        disabled={isDone}
                      />
                    </div>
                    <div className="col-span-2 space-y-1">
                      <Label>Billing Notes</Label>
                      <Input
                        value={(form as any)[`${key}BillingNotes`] || ""}
                        onChange={(e) =>
                          setField(`${key}BillingNotes`, e.target.value)
                        }
                        placeholder="Notes for this quarter's billing..."
                        disabled={isDone}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter className="shrink-0 pt-2 border-t">
            <Button
              variant="outline"
              onClick={() => setOpenDialog(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingId ? "Save Changes" : "Create AMC"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mark Done — Two-step Dialog */}
      {(() => {
        const doneAmc = confirmDone
          ? amcs.find((a) => a.id === confirmDone.amcId)
          : null;
        const q = confirmDone?.quarter;
        const svcDate =
          doneAmc && q ? (doneAmc as any)[`${q}ServicingDate`] : null;
        const qStart = doneAmc && q ? (doneAmc as any)[`${q}StartDate`] : null;
        const qEnd = doneAmc && q ? (doneAmc as any)[`${q}EndDate`] : null;
        const assignedUser =
          doneAmc && q
            ? ((doneAmc as any)[`${q}AssignedUser`] as AssignedUser | null)
            : null;
        const machines: any[] = (doneAmc as any)?.machines || [];
        const svcStatus = q ? getQStatus(svcDate, null) : null;

        return (
          <Dialog
            open={!!confirmDone}
            onOpenChange={(open) => {
              if (!open) {
                setConfirmDone(null);
                setShowCompletionStep(false);
                setCompletionTimeTaken("");
                setCompletionNotes("");
                setBeforePhotos([]);
                setAfterPhotos([]);
              }
            }}
          >
            <DialogContent
              className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              {!showCompletionStep ? (
                <>
                  {/* ── Step 1: Service Detail View ── */}
                  <DialogHeader className="shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${Q_COLORS[q || "q1"].bg} ${Q_COLORS[q || "q1"].text} border ${Q_COLORS[q || "q1"].border}`}
                      >
                        {confirmDone?.label}
                      </span>
                      <span>{confirmDone?.clientName}</span>
                    </DialogTitle>
                  </DialogHeader>

                  <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 py-1">
                    {/* Overdue / status banner */}
                    {svcStatus && svcStatus.type === "overdue" && (
                      <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:border-red-500/30 dark:text-red-400">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>
                          Servicing was due{" "}
                          <strong>
                            {Math.abs(svcStatus.diff)} day
                            {Math.abs(svcStatus.diff) !== 1 ? "s" : ""} ago
                          </strong>
                          . Please complete as soon as possible.
                        </span>
                      </div>
                    )}
                    {svcStatus && svcStatus.type === "today" && (
                      <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>
                          Servicing is <strong>due today</strong>. Please
                          complete it.
                        </span>
                      </div>
                    )}

                    {/* Schedule */}
                    <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Schedule
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Servicing Date
                          </p>
                          <p
                            className={`font-semibold ${svcStatus?.type === "overdue" ? "text-red-600" : "text-foreground"}`}
                          >
                            {fmt(svcDate)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Quarter Period
                          </p>
                          <p className="font-medium">
                            {fmtShort(qStart)} – {fmtShort(qEnd)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Client & Project */}
                    <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Client & Project
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Client
                          </p>
                          <p className="font-medium">
                            {doneAmc?.client?.name || "—"}
                          </p>
                          {doneAmc?.client?.phone && (
                            <p className="text-xs text-teal-600">
                              {doneAmc.client.phone}
                            </p>
                          )}
                        </div>
                        {(doneAmc as any)?.project && (
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Project
                            </p>
                            <p className="font-medium">
                              {(doneAmc as any).project.name}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* AC Machines */}
                    {machines.length > 0 && (
                      <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                          AC Machines ({machines.length})
                        </p>
                        <div className="space-y-1.5">
                          {machines.map((m: any) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-2 text-sm"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-teal-400 shrink-0" />
                              <span className="font-medium">
                                {m.inventoryItem.name}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {[
                                  m.inventoryItem.brand,
                                  m.inventoryItem.model,
                                  m.inventoryItem.capacity
                                    ? `${m.inventoryItem.capacity} ${m.inventoryItem.unit || "TR"}`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                              {m.serialNumber && (
                                <span className="text-xs text-muted-foreground ml-auto">
                                  S/N: {m.serialNumber}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Site Address / Location */}
                    {(doneAmc as any)?.siteAddress && (
                      <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Location
                        </p>
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                          <p className="text-sm leading-snug">
                            {(doneAmc as any).siteAddress}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Assigned Technician */}
                    <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Assigned To
                      </p>
                      {assignedUser ? (
                        <div className="flex items-center gap-2 text-sm">
                          <div className="h-7 w-7 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold text-xs shrink-0">
                            {assignedUser.firstName[0]}
                            {assignedUser.lastName[0]}
                          </div>
                          <div>
                            <p className="font-medium">
                              {assignedUser.firstName} {assignedUser.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {assignedUser.email}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground italic">
                          Not assigned
                        </p>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="shrink-0 pt-2 border-t">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setConfirmDone(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                      onClick={() => setShowCompletionStep(true)}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1.5" /> Mark as Done
                    </Button>
                  </DialogFooter>
                </>
              ) : (
                <>
                  {/* ── Step 2: Completion Form ── */}
                  <DialogHeader className="shrink-0">
                    <DialogTitle className="flex items-center gap-2 text-teal-700">
                      <CheckCircle2 className="h-5 w-5" />
                      Complete This Service
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 py-1">
                    <div className="bg-muted/40 rounded-lg px-3 py-2 text-sm text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {confirmDone?.label}
                      </span>{" "}
                      —{" "}
                      <span className="font-semibold text-foreground">
                        {confirmDone?.clientName}
                      </span>
                    </div>

                    {/* Time Taken */}
                    <div className="space-y-1.5">
                      <Label htmlFor="timeTaken">
                        Time Taken (minutes){" "}
                        <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="timeTaken"
                        type="number"
                        min="0"
                        step="1"
                        value={completionTimeTaken}
                        onChange={(e) => setCompletionTimeTaken(e.target.value)}
                        placeholder="e.g. 90"
                      />
                    </div>

                    {/* What was done */}
                    <div className="space-y-1.5">
                      <Label htmlFor="completionNotes">
                        What was done?{" "}
                        <span className="text-muted-foreground font-normal text-xs">
                          (optional)
                        </span>
                      </Label>
                      <Textarea
                        id="completionNotes"
                        value={completionNotes}
                        onChange={(e) => setCompletionNotes(e.target.value)}
                        placeholder="Describe the work done, any issues found, etc."
                        rows={3}
                      />
                    </div>

                    {/* Part Replacement Billing */}
                    <div className="border rounded-lg overflow-hidden">
                      <div
                        className="flex items-center px-3 py-2.5 bg-muted/40 cursor-pointer select-none gap-2"
                        onClick={() => {
                          if (!partsEnabled) {
                            const newId = `part_${Date.now()}`;
                            setParts([
                              {
                                id: newId,
                                inventoryId: "",
                                name: "",
                                qtyStr: "",
                                priceStr: "",
                              },
                            ]);
                            setPartsEnabled(true);
                            setTimeout(() => setOpenPartPopover(newId), 50);
                          } else {
                            setParts([]);
                            setPartsEnabled(false);
                          }
                        }}
                      >
                        <div
                          className={`h-4 w-4 rounded border-2 flex items-center justify-center transition-colors shrink-0 ${partsEnabled ? "bg-teal-600 border-teal-600" : "border-muted-foreground"}`}
                        >
                          {partsEnabled && (
                            <CheckCircle2 className="h-3 w-3 text-white" />
                          )}
                        </div>
                        <span className="text-sm font-medium">
                          Part Replacement / Billing
                        </span>
                      </div>

                      {partsEnabled && (
                        <div className="p-3 space-y-2">
                          <div className="grid grid-cols-[1fr_80px_110px_28px] gap-2 text-xs text-muted-foreground px-0.5">
                            <span>Part Name</span>
                            <span>Qty</span>
                            <span>
                              Price ({getCurrencySymbol(doneAmc?.currency)})
                            </span>
                            <span />
                          </div>

                          {parts.map((part, idx) => (
                            <div
                              key={part.id}
                              className="grid grid-cols-[1fr_80px_110px_28px] gap-2 items-center"
                            >
                              {/* Part name — Popover+Command combobox (works inside Dialog) */}
                              <Popover
                                open={openPartPopover === part.id}
                                onOpenChange={(open) =>
                                  setOpenPartPopover(open ? part.id : null)
                                }
                              >
                                <PopoverTrigger asChild>
                                  <button
                                    type="button"
                                    className={`h-8 w-full text-left text-xs px-2 border rounded bg-background flex items-center justify-between gap-1 ${!part.name ? "text-muted-foreground" : ""}`}
                                  >
                                    <span className="truncate flex-1">
                                      {part.name || "Select from inventory..."}
                                    </span>
                                    {part.name && (
                                      <span
                                        className="text-muted-foreground hover:text-foreground shrink-0"
                                        onMouseDown={(e) => {
                                          e.stopPropagation();
                                          setParts((prev) =>
                                            prev.map((p, i) =>
                                              i === idx
                                                ? {
                                                    ...p,
                                                    inventoryId: "",
                                                    name: "",
                                                  }
                                                : p,
                                            ),
                                          );
                                          setOpenPartPopover(part.id);
                                        }}
                                      >
                                        <X className="h-3 w-3" />
                                      </span>
                                    )}
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent
                                  className="p-0 w-64"
                                  align="start"
                                  side="bottom"
                                >
                                  <Command>
                                    <CommandInput
                                      placeholder="Search inventory..."
                                      className="text-xs h-8"
                                    />
                                    <CommandList className="max-h-40">
                                      <CommandEmpty className="text-xs py-2 text-center">
                                        No items found.
                                      </CommandEmpty>
                                      <CommandGroup>
                                        {inventoryItemsList.map((it) => (
                                          <CommandItem
                                            key={it.id}
                                            value={it.name}
                                            onSelect={() => {
                                              setParts((prev) =>
                                                prev.map((p, i) =>
                                                  i === idx
                                                    ? {
                                                        ...p,
                                                        inventoryId: it.id,
                                                        name: it.name,
                                                        priceStr:
                                                          it.unitPrice != null
                                                            ? String(
                                                                it.unitPrice,
                                                              )
                                                            : p.priceStr,
                                                      }
                                                    : p,
                                                ),
                                              );
                                              setOpenPartPopover(null);
                                            }}
                                            className="text-xs cursor-pointer"
                                          >
                                            <span className="flex-1">
                                              {it.name}
                                              {it.unit ? ` (${it.unit})` : ""}
                                            </span>
                                            {it.unitPrice != null && (
                                              <span className="text-muted-foreground ml-2 shrink-0">
                                                {getCurrencySymbol(
                                                  doneAmc?.currency,
                                                )}
                                                {it.unitPrice.toLocaleString(
                                                  "en-IN",
                                                )}
                                              </span>
                                            )}
                                          </CommandItem>
                                        ))}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                              </Popover>

                              {/* Qty */}
                              <Input
                                type="number"
                                min="1"
                                value={part.qtyStr}
                                onChange={(e) =>
                                  setParts((prev) =>
                                    prev.map((p, i) =>
                                      i === idx
                                        ? { ...p, qtyStr: e.target.value }
                                        : p,
                                    ),
                                  )
                                }
                                placeholder="Qty"
                                className="text-xs h-8"
                              />

                              {/* Price */}
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={part.priceStr}
                                onChange={(e) =>
                                  setParts((prev) =>
                                    prev.map((p, i) =>
                                      i === idx
                                        ? { ...p, priceStr: e.target.value }
                                        : p,
                                    ),
                                  )
                                }
                                placeholder="0.00"
                                className="text-xs h-8"
                              />

                              {/* Remove — hidden when only one row */}
                              {parts.length > 1 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setParts((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    );
                                    setPartSearches((p) => {
                                      const x = { ...p };
                                      delete x[part.id];
                                      return x;
                                    });
                                  }}
                                  className="h-8 w-7 flex items-center justify-center text-destructive hover:bg-destructive/10 rounded"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <div />
                              )}
                            </div>
                          ))}

                          <div className="flex items-center justify-between pt-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-xs h-7"
                              onClick={() => {
                                const newId = `part_${Date.now()}`;
                                setParts((prev) => [
                                  ...prev,
                                  {
                                    id: newId,
                                    inventoryId: "",
                                    name: "",
                                    qtyStr: "",
                                    priceStr: "",
                                  },
                                ]);
                                setPartSearches((p) => ({ ...p, [newId]: "" }));
                                setOpenPartPopover(newId);
                              }}
                            >
                              + Add Part
                            </Button>
                            {parts.filter((p) => p.name).length > 0 && (
                              <span className="text-xs font-medium">
                                Total: {getCurrencySymbol(doneAmc?.currency)}
                                {parts
                                  .filter((p) => p.name)
                                  .reduce(
                                    (s, p) =>
                                      s +
                                      (Number(p.qtyStr) || 0) *
                                        (Number(p.priceStr) || 0),
                                    0,
                                  )
                                  .toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Before Service Photos */}
                    <div className="border rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-blue-50 border-b border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/30">
                        <div className="flex items-center gap-2">
                          <Camera className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <span className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                            Before Service Photos{" "}
                            <span className="text-destructive">*</span>
                          </span>
                          {beforePhotos.length > 0 && (
                            <span className="text-xs text-blue-500 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/15 rounded-full px-2 py-0.5">
                              {beforePhotos.length}
                            </span>
                          )}
                        </div>
                        <label className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer bg-card border border-blue-200 dark:border-blue-500/30 rounded-md px-2 py-1 hover:bg-blue-50 dark:hover:bg-blue-500/15 transition-colors">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Add Photo
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            onChange={async (e) => {
                              const files = Array.from(e.target.files || []);
                              for (const file of files) {
                                const reader = new FileReader();
                                await new Promise<void>((res) => {
                                  reader.onload = async () => {
                                    const resized = await resizeImage(
                                      reader.result as string,
                                    );
                                    setBeforePhotos((prev) => [
                                      ...prev,
                                      resized,
                                    ]);
                                    res();
                                  };
                                  reader.readAsDataURL(file);
                                });
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      <div className="p-3">
                        {beforePhotos.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic text-center py-2">
                            No photos uploaded yet
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {beforePhotos.map((photo, i) => (
                              <div key={i} className="relative group">
                                <img
                                  src={photo}
                                  alt={`Before ${i + 1}`}
                                  className="h-16 w-16 object-cover rounded-md border"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBeforePhotos((p) =>
                                      p.filter((_, j) => j !== i),
                                    )
                                  }
                                  className="absolute -top-1.5 -right-1.5 h-4 w-4 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* After Service Photos */}
                    <div className="border rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-emerald-50 border-b border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30">
                        <div className="flex items-center gap-2">
                          <Camera className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                            After Service Photos{" "}
                            <span className="text-destructive">*</span>
                          </span>
                          {afterPhotos.length > 0 && (
                            <span className="text-xs text-emerald-500 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/15 rounded-full px-2 py-0.5">
                              {afterPhotos.length}
                            </span>
                          )}
                        </div>
                        <label className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer bg-card border border-emerald-200 dark:border-emerald-500/30 rounded-md px-2 py-1 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition-colors">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Add Photo
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            onChange={async (e) => {
                              const files = Array.from(e.target.files || []);
                              for (const file of files) {
                                const reader = new FileReader();
                                await new Promise<void>((res) => {
                                  reader.onload = async () => {
                                    const resized = await resizeImage(
                                      reader.result as string,
                                    );
                                    setAfterPhotos((prev) => [
                                      ...prev,
                                      resized,
                                    ]);
                                    res();
                                  };
                                  reader.readAsDataURL(file);
                                });
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      <div className="p-3">
                        {afterPhotos.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic text-center py-2">
                            No photos uploaded yet
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {afterPhotos.map((photo, i) => (
                              <div key={i} className="relative group">
                                <img
                                  src={photo}
                                  alt={`After ${i + 1}`}
                                  className="h-16 w-16 object-cover rounded-md border"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAfterPhotos((p) =>
                                      p.filter((_, j) => j !== i),
                                    )
                                  }
                                  className="absolute -top-1.5 -right-1.5 h-4 w-4 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-md px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                      Once marked done, this quarter cannot be reverted to
                      pending.
                    </div>
                  </div>
                  <DialogFooter className="shrink-0 pt-2 border-t">
                    <Button
                      variant="outline"
                      onClick={() => setShowCompletionStep(false)}
                    >
                      Back
                    </Button>
                    <Button
                      onClick={handleMarkDone}
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                      disabled={!!togglingQuarter}
                    >
                      {togglingQuarter ? (
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                      )}
                      Confirm Completion
                    </Button>
                  </DialogFooter>
                </>
              )}
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* Renew Dialog */}
      <Dialog
        open={!!renewId}
        onOpenChange={(open) => {
          if (!open) setRenewId(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-teal-600" /> Renew AMC
            </DialogTitle>
          </DialogHeader>
          {(() => {
            const renewAmc = amcs.find((a) => a.id === renewId);
            if (!renewAmc) return null;
            const qDatesPreview =
              renewForm.startDate &&
              renewForm.endDate &&
              new Date(renewForm.endDate) > new Date(renewForm.startDate)
                ? computeQuarterDates(renewForm.startDate, renewForm.endDate)
                : null;
            return (
              <div className="space-y-4 py-2">
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-sm font-semibold">
                    {renewAmc.client?.name || renewAmc.contractNo}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {renewAmc.contractNo} · Previous period:{" "}
                    {fmt(renewAmc.startDate)} – {fmt(renewAmc.endDate)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>
                      New Start Date <span className="text-destructive">*</span>
                    </Label>
                    <DatePicker
                      value={strToDate(renewForm.startDate)}
                      onChange={(d) => {
                        const val = dateToStr(d);
                        setRenewForm((p) => ({
                          ...p,
                          startDate: val,
                        }));
                        setRenewErrors((p) => {
                          const x = { ...p };
                          delete x.startDate;
                          return x;
                        });
                      }}
                      disabled={(date) => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        return date < today;
                      }}
                      className={
                        renewErrors.startDate ? "border-destructive" : ""
                      }
                    />
                    {renewErrors.startDate && (
                      <p className="text-xs text-destructive">
                        {renewErrors.startDate}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label>
                      New End Date <span className="text-destructive">*</span>
                    </Label>
                    <DatePicker
                      value={strToDate(renewForm.endDate)}
                      onChange={(d) => {
                        const val = dateToStr(d);
                        setRenewForm((p) => ({
                          ...p,
                          endDate: val,
                        }));
                        setRenewErrors((p) => {
                          const x = { ...p };
                          delete x.endDate;
                          return x;
                        });
                      }}
                      disabled={(date) => {
                        const start = renewForm.startDate ? new Date(renewForm.startDate + "T00:00:00") : new Date();
                        start.setHours(0, 0, 0, 0);
                        return date < start;
                      }}
                      className={
                        renewErrors.endDate ? "border-destructive" : ""
                      }
                    />
                    {renewErrors.endDate && (
                      <p className="text-xs text-destructive">
                        {renewErrors.endDate}
                      </p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>
                    Amount ({getCurrencySymbol(renewForm.currency)})
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={renewForm.amount}
                    onChange={(e) =>
                      setRenewForm((p) => ({ ...p, amount: e.target.value }))
                    }
                    placeholder="0"
                  />
                  {renewForm.currency === "INR" &&
                    taxConfig?.taxRateDefault && (
                      <p className="text-[11px] text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 rounded px-2 py-1">
                        {taxConfig.taxType ? `${taxConfig.taxType}` : "Tax"}{" "}
                        {taxConfig.taxRateDefault}% will be included as per
                        settings.
                        {renewForm.amount
                          ? ` Tax: ₹${((Number(renewForm.amount) * taxConfig.taxRateDefault) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                          : ""}
                      </p>
                    )}
                </div>
                {qDatesPreview && (
                  <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-md px-3 py-2 space-y-1">
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      Auto-calculated quarterly servicing dates:
                    </p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                      <span>Q1: {fmt(qDatesPreview.q1ServicingDate)}</span>
                      <span>Q2: {fmt(qDatesPreview.q2ServicingDate)}</span>
                      <span>Q3: {fmt(qDatesPreview.q3ServicingDate)}</span>
                      <span>Q4: {fmt(qDatesPreview.q4ServicingDate)}</span>
                    </div>
                    <p className="text-xs text-amber-600 mt-1">
                      All quarter statuses will be reset to pending.
                    </p>
                  </div>
                )}
              </div>
            );
          })()}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRenewId(null)}
              disabled={renewSaving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRenew}
              disabled={renewSaving}
              className="bg-teal-600 hover:bg-teal-700 text-white"
            >
              {renewSaving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-1.5" />
              )}
              Renew AMC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Service Report Viewer Dialog */}
      <Dialog
        open={!!photoViewer}
        onOpenChange={(open) => {
          if (!open) setPhotoViewer(null);
        }}
      >
        <DialogContent
          className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-teal-600" />
              Service Report — {photoViewer?.label} · {photoViewer?.clientName}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-5 py-2">
            {/* Completion Summary */}
            <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                  Completed on {fmt(photoViewer?.completedAt)}
                </p>
              </div>
              {photoViewer?.timeTaken != null && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground pl-6">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {photoViewer.timeTaken >= 60
                      ? `${Math.floor(photoViewer.timeTaken / 60)}h ${photoViewer.timeTaken % 60}m taken`
                      : `${photoViewer.timeTaken} min taken`}
                  </span>
                </div>
              )}
              {photoViewer?.notes && (
                <p className="text-sm text-muted-foreground italic pl-6">
                  {photoViewer.notes}
                </p>
              )}
            </div>

            {/* Parts / Items Used */}
            {(photoViewer?.parts?.length ?? 0) > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 border-b pb-2">
                  <div className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                    Parts / Items Used
                  </p>
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/40 border-b">
                        <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">
                          Item
                        </th>
                        <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground w-16">
                          Qty
                        </th>
                        <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">
                          Price
                        </th>
                        <th className="text-right px-3 py-2 text-xs font-semibold text-muted-foreground w-24">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {photoViewer!.parts!.map((p: any, i: number) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="px-3 py-2 font-medium">{p.name}</td>
                          <td className="px-3 py-2 text-center text-muted-foreground">
                            {p.qty}
                          </td>
                          <td className="px-3 py-2 text-right text-muted-foreground">
                            {getCurrencySymbol(photoViewer?.currency)}
                            {Number(p.price).toLocaleString("en-IN")}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {getCurrencySymbol(photoViewer?.currency)}
                            {(p.qty * Number(p.price)).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30">
                        <td
                          colSpan={3}
                          className="px-3 py-2 text-sm font-semibold text-right"
                        >
                          Grand Total
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-base">
                          {getCurrencySymbol(photoViewer?.currency)}
                          {photoViewer!
                            .parts!.reduce(
                              (s: number, p: any) =>
                                s + p.qty * Number(p.price),
                              0,
                            )
                            .toLocaleString("en-IN")}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* Before Photos */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b pb-2">
                <div className="h-2.5 w-2.5 rounded-full bg-blue-500 dark:bg-blue-400" />
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  Before Service Photos
                </p>
                <span className="text-xs text-blue-400 dark:text-blue-500">
                  ({photoViewer?.before.length || 0})
                </span>
              </div>
              {!photoViewer?.before.length ? (
                <p className="text-sm text-muted-foreground italic py-2 text-center">
                  No before photos uploaded
                </p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {photoViewer!.before.map((src, i) => (
                    <div key={i} className="w-28 h-28 rounded-lg overflow-hidden border shrink-0">
                      <img
                        src={src}
                        alt={`Before ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* After Photos */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b pb-2">
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  After Service Photos
                </p>
                <span className="text-xs text-emerald-400 dark:text-emerald-500">
                  ({photoViewer?.after.length || 0})
                </span>
              </div>
              {!photoViewer?.after.length ? (
                <p className="text-sm text-muted-foreground italic py-2 text-center">
                  No after photos uploaded
                </p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {photoViewer!.after.map((src, i) => (
                    <div key={i} className="w-28 h-28 rounded-lg overflow-hidden border shrink-0">
                      <img
                        src={src}
                        alt={`After ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="shrink-0 pt-2 border-t">
            <Button variant="outline" onClick={() => setPhotoViewer(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete AMC?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this AMC record and all quarterly
              data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Users,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { WorkerMap } from "@/components/dashboard/worker-map";
import { formatStatusText } from "@/lib/utils";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DatePicker } from "@/components/ui/date-picker";

interface ProjectHistory {
  project: {
    id: string;
    name: string;
    clientName: string;
    clientPhone?: string;
    clientEmail?: string;
    status: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    radius: number;
  };
  stats: {
    workers: number;
    sessions: number;
    activeSessions: number;
    totalMinutes: number;
    locationLogs: number;
    activities: number;
    maintenanceRecords: number;
    amcAssignments: number;
    serviceCallAssignments: number;
  };
  workers: Array<{
    workerId: string;
    workerName: string;
    workerEmail: string;
    workerPhone: string;
    role: string;
    sessions: number;
    totalMinutes: number;
    locationLogs: number;
    firstSeen: string | null;
    lastSeen: string | null;
  }>;
  workSessions: Array<{
    id: string;
    workerId: string;
    workerName: string;
    workerEmail: string;
    workerPhone: string;
    workType: string;
    status: string;
    checkInTime: string;
    checkOutTime: string | null;
    duration: number | null;
    notes: string | null;
    workCompleted: string | null;
    checkInLocation: any;
    checkOutLocation: any;
    recentLocations: Array<{
      id: string;
      latitude: number;
      longitude: number;
      accuracy?: number;
      timestamp: string;
    }>;
  }>;
  activityLogs: Array<{
    id: string;
    action: string;
    description: string;
    timestamp: string;
    userId: string;
    userName: string;
    userEmail: string;
    metadata: Record<string, any>;
  }>;
  locationLogs: Array<{
    id: string;
    workerId: string;
    workerName: string;
    workerEmail: string;
    workSessionId: string | null;
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number;
    speed?: number;
    heading?: number;
    timestamp: string;
    createdAt?: string;
  }>;
  maintenanceRecords: Array<{
    id: string;
    title: string;
    equipmentName: string;
    equipmentLocation?: string;
    type: string;
    status: string;
    priority: string;
    scheduledDate: string | null;
    completedDate: string | null;
    checkInTime: string | null;
    assignedTo?: string;
    assignedWorkerName: string;
    completionNotes?: string;
  }>;
  amcAssignments: Array<{
    id: string;
    contractNo: string;
    quarter: string;
    workerId: string;
    workerName: string;
    workerEmail: string;
    status: string;
    scheduledDate: string | null;
    completedAt: string | null;
    notes: string;
  }>;
  serviceCallAssignments: Array<{
    id: string;
    machineContractId: string;
    machineName: string;
    machineNo: string;
    clientName: string;
    technicianId: string;
    technicianName: string;
    technicianEmail: string;
    scheduledDate: string | null;
    visitDate: string | null;
    checkInTime: string | null;
    completedAt: string | null;
    status: string;
    purpose: string | null;
    notes: string | null;
    actualDuration: number | null;
    breakMinutes: number | null;
    priority: string;
  }>;
}


const formatDuration = (minutes?: number | null) => {
  if (minutes === null || minutes === undefined) return "-";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours <= 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
};

const formatTimeAgo = (timestamp: string) => {
  const diffMs = Date.now() - new Date(timestamp).getTime();
  const h = Math.floor(diffMs / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  const s = Math.floor((diffMs % 60000) / 1000);
  if (h > 0) return `${h}h ${m}m ago`;
  if (m > 0) return `${m}m ago`;
  return `${s}s ago`;
};

const getEventIcon = (type: string) => {
  if (type.includes("check_in") || type.includes("arrived"))
    return <LogIn className="h-5 w-5 text-green-600 dark:text-green-400" />;
  if (type.includes("check_out") || type.includes("left"))
    return <LogOut className="h-5 w-5 text-red-600 dark:text-red-400" />;
  if (type.includes("task"))
    return <CheckCircle className="h-5 w-5 text-blue-600 dark:text-blue-400" />;
  if (type === "maintenance_start")
    return <Wrench className="h-5 w-5 text-orange-500 dark:text-orange-400" />;
  if (type === "maintenance_done")
    return <Wrench className="h-5 w-5 text-green-600 dark:text-green-400" />;
  if (type === "service_start" || type === "service_done")
    return (
      <FileText className="h-5 w-5 text-purple-600 dark:text-purple-400" />
    );
  if (type === "amc")
    return <CheckCircle className="h-5 w-5 text-teal-600 dark:text-teal-400" />;
  return (
    <Activity className="h-5 w-5 text-gray-600 dark:text-muted-foreground" />
  );
};

const getEventBadge = (type: string) => {
  if (type.includes("check_in") || type.includes("arrived"))
    return (
      <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400">
        Check In
      </Badge>
    );
  if (type.includes("check_out") || type.includes("left"))
    return (
      <Badge className="bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400">
        Check Out
      </Badge>
    );
  if (type.includes("task"))
    return (
      <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-400">
        Task Update
      </Badge>
    );
  if (type === "maintenance_start")
    return (
      <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-400">
        Maintenance Started
      </Badge>
    );
  if (type === "maintenance_done")
    return (
      <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400">
        Maintenance Done
      </Badge>
    );
  if (type === "service_start")
    return (
      <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-400">
        Service Call Started
      </Badge>
    );
  if (type === "service_done")
    return (
      <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-400">
        Service Call Done
      </Badge>
    );
  if (type === "amc")
    return (
      <Badge className="bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-400">
        AMC Completed
      </Badge>
    );
  return (
    <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">
      {formatStatusText(type)}
    </Badge>
  );
};

export default function WorkerSiteHistoryPage() {
  const { formatDateTime } = usePreferences()
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [history, setHistory] = useState<ProjectHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("activity");
  const [feedFilter, setFeedFilter] = useState<string>("all");
  const [workerActivity, setWorkerActivity] = useState<{
    activityLogs: ProjectHistory["activityLogs"];
    maintenanceRecords: ProjectHistory["maintenanceRecords"];
    serviceCallAssignments: ProjectHistory["serviceCallAssignments"];
    amcAssignments: ProjectHistory["amcAssignments"];
  } | null>(null);
  const [workerActivityLoading, setWorkerActivityLoading] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const todayDate = new Date();
  const today = todayDate.toISOString().split("T")[0];
  const [dateFrom, setDateFrom] = useState<Date | undefined>(todayDate);
  const [dateTo, setDateTo] = useState<Date | undefined>(todayDate);

  const toDateStr = (d: Date | undefined) =>
    d
      ? d.getFullYear() +
        "-" +
        String(d.getMonth() + 1).padStart(2, "0") +
        "-" +
        String(d.getDate()).padStart(2, "0")
      : "";

  const fetchHistory = useCallback(
    async (filters?: { from?: string; to?: string }) => {
      if (!params.id) return;
      setLoading(true);
      setError("");
      try {
        const fromValue = filters?.from ?? "";
        const toValue = filters?.to ?? "";
        const query = new URLSearchParams();
        if (fromValue) query.set("from", fromValue);
        if (toValue) query.set("to", toValue);
        const queryString = query.toString();
        const res = await api.get(
          `/api/admin/worker-sites/${params.id}/history${queryString ? `?${queryString}` : ""}`,
        );
        setHistory(res.data.data);
      } catch (err: any) {
        const message =
          err.response?.data?.error || "Failed to load worker history";
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    },
    [params.id],
  );

  const loadHistory = useCallback(() => {
    fetchHistory({ from: toDateStr(dateFrom), to: toDateStr(dateTo) });
  }, [fetchHistory, dateFrom, dateTo]);

  const clearFilters = () => {
    setSearch("");
    setDateFrom(todayDate);
    setDateTo(todayDate);
    fetchHistory({ from: today, to: today });
  };

  useEffect(() => {
    fetchHistory({ from: today, to: today });
  }, [fetchHistory]);

  useEffect(() => {
    if (!history || !selectedWorkerId) return;
    if (
      !history.workers.some((worker) => worker.workerId === selectedWorkerId)
    ) {
      setSelectedWorkerId(null);
    }
  }, [history, selectedWorkerId]);

  useEffect(() => {
    if (!selectedWorkerId) {
      setWorkerActivity(null);
      return;
    }
    setWorkerActivityLoading(true);
    api
      .get(`/api/admin/workers/${selectedWorkerId}/activity`, {
        suppressErrorToast: true,
      } as any)
      .then((res) => {
        if (res.data.success) setWorkerActivity(res.data.data);
      })
      .catch(() => {})
      .finally(() => setWorkerActivityLoading(false));
  }, [selectedWorkerId]);

  const selectedWorker = useMemo(() => {
    if (!history || !selectedWorkerId) return null;
    return (
      history.workers.find((worker) => worker.workerId === selectedWorkerId) ||
      null
    );
  }, [history, selectedWorkerId]);

  const filteredSessions = useMemo(() => {
    if (!history) return [];
    const term = search.toLowerCase();
    return history.workSessions.filter(
      (session) =>
        (!selectedWorkerId || session.workerId === selectedWorkerId) &&
        (!term ||
          session.workerName.toLowerCase().includes(term) ||
          session.workType.toLowerCase().includes(term) ||
          (session.workCompleted || "").toLowerCase().includes(term) ||
          (session.notes || "").toLowerCase().includes(term)),
    );
  }, [history, search, selectedWorkerId]);

  const filteredLocations = useMemo(() => {
    if (!history) return [];
    const term = search.toLowerCase();
    return history.locationLogs.filter(
      (log) =>
        (!selectedWorkerId || log.workerId === selectedWorkerId) &&
        (!term || log.workerName.toLowerCase().includes(term)),
    );
  }, [history, search, selectedWorkerId]);

  const workerRows = useMemo(() => {
    if (!history) return [];
    const term = search.toLowerCase();
    return history.workers
      .filter(
        (worker) =>
          !term ||
          worker.workerName.toLowerCase().includes(term) ||
          worker.workerEmail.toLowerCase().includes(term) ||
          worker.workerPhone.toLowerCase().includes(term),
      )
      .map((worker) => {
        const sessions = history.workSessions
          .filter((session) => session.workerId === worker.workerId)
          .sort(
            (a, b) =>
              new Date(b.checkInTime).getTime() -
              new Date(a.checkInTime).getTime(),
          );
        const latestSession = sessions[0];
        const isActive =
          latestSession &&
          (!latestSession.checkOutTime || latestSession.status === "active");

        return {
          ...worker,
          startTime: latestSession?.checkInTime || worker.firstSeen,
          endTime: latestSession?.checkOutTime || null,
          duration: latestSession?.duration ?? worker.totalMinutes,
          status: isActive
            ? "present"
            : latestSession
              ? latestSession.status
              : "no_session",
          isActive,
        };
      });
  }, [history, search]);

  const unifiedFeed = useMemo(() => {
    if (!selectedWorkerId || !workerActivity) return [];
    type FeedItem = {
      id: string;
      type: string;
      timestamp: string;
      workerName: string;
      description: string;
      subText: string;
    };
    const events: FeedItem[] = [];

    workerActivity.activityLogs.forEach((log) => {
      events.push({
        id: log.id,
        type: log.action,
        timestamp: String(log.timestamp),
        workerName: log.userName,
        description: log.description || log.action,
        subText: "",
      });
    });
    workerActivity.maintenanceRecords
      .filter((r) => r.checkInTime)
      .forEach((r) => {
        events.push({
          id: `ms-${r.id}`,
          type: "maintenance_start",
          timestamp: String(r.checkInTime!),
          workerName: r.assignedWorkerName,
          description: `Started maintenance: ${r.title}`,
          subText: r.equipmentName,
        });
      });
    workerActivity.maintenanceRecords
      .filter((r) => r.completedDate)
      .forEach((r) => {
        events.push({
          id: `md-${r.id}`,
          type: "maintenance_done",
          timestamp: String(r.completedDate!),
          workerName: r.assignedWorkerName,
          description: `Completed maintenance: ${r.title}`,
          subText: r.completionNotes || r.equipmentName,
        });
      });
    workerActivity.serviceCallAssignments
      .filter((a) => a.checkInTime)
      .forEach((a) => {
        events.push({
          id: `ss-${a.id}`,
          type: "service_start",
          timestamp: String(a.checkInTime!),
          workerName: a.technicianName,
          description: `Started service: ${a.machineName}${a.purpose ? ` — ${a.purpose}` : ""}`,
          subText: a.clientName,
        });
      });
    workerActivity.serviceCallAssignments
      .filter((a) => a.completedAt)
      .forEach((a) => {
        events.push({
          id: `sd-${a.id}`,
          type: "service_done",
          timestamp: String(a.completedAt!),
          workerName: a.technicianName,
          description: `Completed service: ${a.machineName}`,
          subText: a.notes || a.clientName,
        });
      });
    workerActivity.amcAssignments
      .filter((a) => a.completedAt)
      .forEach((a) => {
        events.push({
          id: `amc-${a.id}`,
          type: "amc",
          timestamp: String(a.completedAt!),
          workerName: selectedWorker?.workerName || "",
          description: `AMC Completed: Contract ${a.contractNo} — ${a.quarter}`,
          subText: a.notes || "",
        });
      });

    return events.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }, [workerActivity, selectedWorkerId, selectedWorker]);

  const filteredFeed = useMemo(() => {
    const term = search.toLowerCase();
    return unifiedFeed.filter((e) => {
      const matchesFilter =
        feedFilter === "all" ||
        (feedFilter === "check_in" &&
          (e.type.includes("check_in") || e.type.includes("arrived"))) ||
        (feedFilter === "check_out" &&
          (e.type.includes("check_out") || e.type.includes("left"))) ||
        (feedFilter === "task" && e.type.includes("task")) ||
        (feedFilter === "maintenance" && e.type.startsWith("maintenance")) ||
        (feedFilter === "service" && e.type.startsWith("service")) ||
        (feedFilter === "amc" && e.type === "amc");
      const matchesSearch =
        !term ||
        e.workerName.toLowerCase().includes(term) ||
        e.description.toLowerCase().includes(term) ||
        e.subText.toLowerCase().includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [unifiedFeed, feedFilter, search]);

  const mapData = useMemo(() => {
    if (!history || !selectedWorkerId || !selectedWorker) return null;

    const latestLocation = [...filteredLocations].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )[0];
    const activeSession = history.workSessions.find(
      (session) =>
        session.workerId === selectedWorkerId &&
        (!session.checkOutTime || session.status === "active"),
    );
    const projectCoordinates =
      history.project.latitude !== null && history.project.longitude !== null
        ? { lat: history.project.latitude, lng: history.project.longitude }
        : null;
    const workerCoordinates = latestLocation
      ? { lat: latestLocation.latitude, lng: latestLocation.longitude }
      : activeSession?.recentLocations?.[0]
        ? {
            lat: activeSession.recentLocations[0].latitude,
            lng: activeSession.recentLocations[0].longitude,
          }
        : null;

    const worker = {
      id: selectedWorker.workerId,
      name: selectedWorker.workerName,
      status: activeSession ? ("on_site" as const) : ("offline" as const),
      currentProject: history.project.name,
      location: history.project.address,
      lastUpdate: latestLocation?.timestamp || selectedWorker.lastSeen,
      coordinates: workerCoordinates,
      checkInTime: activeSession?.checkInTime || null,
    };

    const project = {
      id: history.project.id,
      name: history.project.name,
      address: history.project.address,
      coordinates: projectCoordinates,
      activeWorkers: activeSession ? 1 : 0,
      geofence: {
        radius: history.project.radius,
      },
    };

    const projectWithWorkers = {
      ...project,
      activeWorkerCount: activeSession ? 1 : 0,
      activeWorkSessions: activeSession
        ? [
            {
              workerId: selectedWorker.workerId,
              workerName: selectedWorker.workerName,
              workerEmail: selectedWorker.workerEmail,
              status: activeSession.status,
              checkInTime: activeSession.checkInTime,
              checkOutTime: activeSession.checkOutTime,
              workType: activeSession.workType,
              lastLocation: latestLocation
                ? {
                    latitude: latestLocation.latitude,
                    longitude: latestLocation.longitude,
                    timestamp: latestLocation.timestamp,
                  }
                : null,
            },
          ]
        : [],
      status: history.project.status,
    };

    return {
      workers: [worker],
      projects: [project],
      projectsWithWorkers: [projectWithWorkers],
      locationLogs: filteredLocations.map((log) => ({
        ...log,
        projectId: history.project.id,
        projectName: history.project.name,
        workSessionId: log.workSessionId || "",
        accuracy: log.accuracy ?? null,
        altitude: log.altitude ?? null,
        speed: log.speed ?? null,
        heading: log.heading ?? null,
        createdAt: log.createdAt || log.timestamp,
      })),
      selectedProject: projectWithWorkers,
    };
  }, [filteredLocations, history, selectedWorker, selectedWorkerId]);

  const exportCsv = () => {
    if (!history) return;
    const rows = [
      [
        "Associate",
        "Work Type",
        "Status",
        "Check In",
        "Check Out",
        "Duration",
        "Work Completed",
        "Notes",
      ],
      ...filteredSessions.map((session) => [
        session.workerName,
        session.workType,
        session.status,
        session.checkInTime,
        session.checkOutTime || "",
        formatDuration(session.duration),
        session.workCompleted || "",
        session.notes || "",
      ]),
    ];
    const blob = new Blob(
      [
        rows
          .map((row) =>
            row
              .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
              .join(","),
          )
          .join("\n"),
      ],
      {
        type: "text/csv",
      },
    );
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${history.project.name}${selectedWorker ? `-${selectedWorker.workerName}` : ""}-worker-history.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.push("/worker-sites")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-foreground">
              {history?.project.name || "Associates History"}
            </h1>
            <p className="text-sm text-gray-500 dark:text-muted-foreground mt-0.5">
              {history
                ? `${history.project.clientName} - ${history.project.address}`
                : "Loading project work history"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={!history || history.workSessions.length === 0}
          >
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadHistory}
            disabled={loading}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && !history ? (
        <Card>
          <CardContent className="p-10 text-center text-gray-500">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3 text-blue-600" />
            Loading associate history...
          </CardContent>
        </Card>
      ) : history ? (
        <>
          {/* Loader shown while re-fetching (filter apply) */}
          {loading && (
            <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 text-sm text-blue-700 dark:text-blue-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Applying filter…
            </div>
          )}

          <div
            className={`grid grid-cols-2 lg:grid-cols-4 gap-4 transition-opacity ${loading ? "opacity-50 pointer-events-none" : "opacity-100"}`}
          >
            {[
              {
                label: "Associates",
                value: history.stats.workers,
                icon: Users,
                color: "text-blue-700 dark:text-blue-400",
                bg: "bg-blue-50 dark:bg-blue-500/15",
              },
              {
                label: "Work Sessions",
                value: history.stats.sessions,
                icon: Clock,
                color: "text-purple-700 dark:text-purple-400",
                bg: "bg-purple-50 dark:bg-purple-500/15",
              },
              {
                label: "Total Work",
                value: formatDuration(history.stats.totalMinutes),
                icon: CheckCircle,
                color: "text-green-700 dark:text-green-400",
                bg: "bg-green-50 dark:bg-green-500/15",
              },
              {
                label: "Location Logs",
                value: history.stats.locationLogs,
                icon: MapPin,
                color: "text-orange-700 dark:text-orange-400",
                bg: "bg-orange-50 dark:bg-orange-500/15",
              },
            ].map((item) => (
              <Card key={item.label} className="shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className={`text-2xl font-bold ${item.color}`}>
                        {item.value}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {item.label}
                      </div>
                    </div>
                    <div className={`p-2 rounded-lg ${item.bg}`}>
                      <item.icon className={`h-5 w-5 ${item.color}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card
            className={`shadow-lg border-0 bg-gradient-to-r from-white to-blue-50/40 dark:from-card dark:to-card transition-opacity ${loading ? "opacity-60 pointer-events-none" : ""}`}
          >
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search associates, work type, notes..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-gray-500" />
                  <DatePicker
                    value={dateFrom}
                    onChange={setDateFrom}
                    fullWidth={false}
                    buttonClassName="w-40 h-9 text-sm"
                  />
                  <span className="text-sm text-gray-500">to</span>
                  <DatePicker
                    value={dateTo}
                    onChange={setDateTo}
                    fullWidth={false}
                    buttonClassName="w-40 h-9 text-sm"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadHistory()}
                  disabled={loading}
                >
                  <Filter className="h-4 w-4 mr-2" />
                  Apply
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  disabled={loading || (!search && !dateFrom && !dateTo)}
                >
                  Clear
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-purple-50/30 dark:from-card dark:to-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-3 text-xl">
                  <div className="p-2 bg-purple-100 dark:bg-purple-500/20 rounded-lg">
                    <Users className="h-6 w-6 text-purple-600" />
                  </div>
                  Associates Summary
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollableTable>
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Associates Name</TableHead>
                      <TableHead>Start Time</TableHead>
                      <TableHead>End Time</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workerRows.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="text-center text-gray-500 py-8"
                        >
                          No associates found for this date range.
                        </TableCell>
                      </TableRow>
                    ) : (
                      workerRows.map((worker) => {
                        const query = new URLSearchParams();
                        const fromStr = toDateStr(dateFrom);
                        const toStr = toDateStr(dateTo);
                        if (fromStr) query.set("from", fromStr);
                        if (toStr) query.set("to", toStr);
                        return (
                          <TableRow key={worker.workerId}>
                            <TableCell>
                              <div className="font-medium text-gray-900 dark:text-foreground">
                                {worker.workerName}
                              </div>
                              <div className="text-sm text-gray-500 dark:text-muted-foreground">
                                {worker.workerEmail ||
                                  worker.workerPhone ||
                                  "No contact"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {worker.startTime
                                  ? formatDateTime(worker.startTime)
                                  : "-"}
                              </div>
                            </TableCell>
                            <TableCell>
                              {worker.endTime
                                ? formatDateTime(worker.endTime)
                                : "-"}
                            </TableCell>
                            <TableCell>
                              {worker.isActive
                                ? "In Progress..."
                                : formatDuration(worker.duration)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  worker.isActive
                                    ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
                                    : worker.status === "no_session"
                                      ? "bg-gray-100 text-gray-700 dark:bg-muted dark:text-muted-foreground"
                                      : "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
                                }
                              >
                                {worker.isActive
                                  ? "Present"
                                  : worker.status === "no_session"
                                    ? "No Session"
                                    : formatStatusText(worker.status)}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  const queryString = query.toString();
                                  router.push(
                                    `/worker-sites/${params.id}/history/${worker.workerId}${queryString ? `?${queryString}` : ""}`,
                                  );
                                }}
                                title="View worker details"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </ScrollableTable>
            </CardContent>
          </Card>

          {!selectedWorker ? null : (
            <div className="space-y-6">
              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="space-y-6"
              >
                <TabsList className="flex w-full overflow-x-auto gap-1 py-1 justify-start">
                  <TabsTrigger
                    value="activity"
                    className="flex whitespace-nowrap items-center gap-2 px-4 py-2"
                  >
                    <Activity className="h-4 w-4" /> Associate Activity Logs
                  </TabsTrigger>
                  <TabsTrigger
                    value="map"
                    className="flex whitespace-nowrap items-center gap-2 px-4 py-2"
                  >
                    <MapPin className="h-4 w-4" /> Live Location Map
                  </TabsTrigger>
                  <TabsTrigger
                    value="locations"
                    className="flex whitespace-nowrap items-center gap-2 px-4 py-2"
                  >
                    <Navigation className="h-4 w-4" /> Location Logs
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="activity">
                  <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-purple-50/30 dark:from-card dark:to-card">
                    <CardHeader className="pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <CardTitle className="flex items-center gap-3 text-xl">
                          <div className="p-2 bg-purple-100 dark:bg-purple-500/20 rounded-lg">
                            <Activity className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                          </div>
                          <div>
                            <span>Associate Activity Logs</span>
                            <div className="text-sm font-normal text-gray-500 dark:text-muted-foreground mt-0.5">
                              {selectedWorker?.workerName} — check-in,
                              check-out, tasks, maintenance, AMC, service calls
                            </div>
                          </div>
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {unifiedFeed.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
                          {[
                            {
                              label: "Total",
                              value: unifiedFeed.length,
                              bg: "from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15",
                              border:
                                "border-purple-200 dark:border-purple-500/30",
                              text: "text-purple-700 dark:text-purple-400",
                              sub: "text-purple-600 dark:text-purple-300",
                              icon: <Activity className="h-4 w-4 text-white" />,
                              iconBg: "bg-purple-500",
                            },
                            {
                              label: "Check In",
                              value: unifiedFeed.filter(
                                (e) =>
                                  e.type.includes("check_in") ||
                                  e.type.includes("arrived"),
                              ).length,
                              bg: "from-green-50 to-green-100 dark:from-green-500/10 dark:to-green-500/15",
                              border:
                                "border-green-200 dark:border-green-500/30",
                              text: "text-green-700 dark:text-green-400",
                              sub: "text-green-600 dark:text-green-300",
                              icon: <LogIn className="h-4 w-4 text-white" />,
                              iconBg: "bg-green-500",
                            },
                            {
                              label: "Check Out",
                              value: unifiedFeed.filter(
                                (e) =>
                                  e.type.includes("check_out") ||
                                  e.type.includes("left"),
                              ).length,
                              bg: "from-red-50 to-red-100 dark:from-red-500/10 dark:to-red-500/15",
                              border: "border-red-200 dark:border-red-500/30",
                              text: "text-red-700 dark:text-red-400",
                              sub: "text-red-600 dark:text-red-300",
                              icon: <LogOut className="h-4 w-4 text-white" />,
                              iconBg: "bg-red-500",
                            },
                            {
                              label: "Task Update",
                              value: unifiedFeed.filter((e) =>
                                e.type.includes("task"),
                              ).length,
                              bg: "from-blue-50 to-blue-100 dark:from-blue-500/10 dark:to-blue-500/15",
                              border: "border-blue-200 dark:border-blue-500/30",
                              text: "text-blue-700 dark:text-blue-400",
                              sub: "text-blue-600 dark:text-blue-300",
                              icon: (
                                <CheckCircle className="h-4 w-4 text-white" />
                              ),
                              iconBg: "bg-blue-500",
                            },
                            {
                              label: "Maintenance",
                              value: unifiedFeed.filter((e) =>
                                e.type.startsWith("maintenance"),
                              ).length,
                              bg: "from-orange-50 to-orange-100 dark:from-orange-500/10 dark:to-orange-500/15",
                              border:
                                "border-orange-200 dark:border-orange-500/30",
                              text: "text-orange-700 dark:text-orange-400",
                              sub: "text-orange-600 dark:text-orange-300",
                              icon: <Wrench className="h-4 w-4 text-white" />,
                              iconBg: "bg-orange-500",
                            },
                            {
                              label: "Service Call",
                              value: unifiedFeed.filter((e) =>
                                e.type.startsWith("service"),
                              ).length,
                              bg: "from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15",
                              border:
                                "border-purple-200 dark:border-purple-500/30",
                              text: "text-purple-700 dark:text-purple-400",
                              sub: "text-purple-600 dark:text-purple-300",
                              icon: <FileText className="h-4 w-4 text-white" />,
                              iconBg: "bg-purple-500",
                            },
                            {
                              label: "AMC",
                              value: unifiedFeed.filter((e) => e.type === "amc")
                                .length,
                              bg: "from-teal-50 to-teal-100 dark:from-teal-500/10 dark:to-teal-500/15",
                              border: "border-teal-200 dark:border-teal-500/30",
                              text: "text-teal-700 dark:text-teal-400",
                              sub: "text-teal-600 dark:text-teal-300",
                              icon: (
                                <CheckCircle className="h-4 w-4 text-white" />
                              ),
                              iconBg: "bg-teal-500",
                            },
                          ].map((s) => (
                            <button
                              key={s.label}
                              type="button"
                              onClick={() =>
                                setFeedFilter(
                                  feedFilter ===
                                    s.label.toLowerCase().replace(" ", "_")
                                    ? "all"
                                    : s.label
                                        .toLowerCase()
                                        .replace(" ", "_")
                                        .replace("task_update", "task")
                                        .replace("check_in", "check_in")
                                        .replace("check_out", "check_out")
                                        .replace("service_call", "service")
                                        .replace("total", "all"),
                                )
                              }
                              className={`text-center p-3 bg-gradient-to-br ${s.bg} rounded-xl border ${s.border} shadow-sm hover:shadow-md transition-shadow`}
                            >
                              <div className="flex items-center justify-center mb-1">
                                <div
                                  className={`p-1.5 ${s.iconBg} rounded-full`}
                                >
                                  {s.icon}
                                </div>
                              </div>
                              <div className={`text-2xl font-bold ${s.text}`}>
                                {s.value}
                              </div>
                              <div
                                className={`text-[11px] font-medium ${s.sub}`}
                              >
                                {s.label}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 mb-6 p-4 bg-gradient-to-r from-gray-50 to-purple-50 dark:from-card dark:to-card rounded-xl border border-gray-200 dark:border-border">
                        <div className="flex items-center gap-2">
                          <Filter className="h-4 w-4 text-gray-500" />
                          <Input
                            placeholder="Search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-48"
                          />
                        </div>
                        <select
                          value={feedFilter}
                          onChange={(e) => setFeedFilter(e.target.value)}
                          className="text-sm border border-gray-300 dark:border-border rounded-lg px-3 py-1.5 bg-white dark:bg-background dark:text-foreground focus:ring-2 focus:ring-purple-500 min-w-[160px]"
                        >
                          <option value="all">Total Activities</option>
                          <option value="check_in">Check In</option>
                          <option value="check_out">Check Out</option>
                          <option value="task">Task Update</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="service">Service Call</option>
                          <option value="amc">AMC</option>
                        </select>
                      </div>

                      <div className="space-y-4">
                        {workerActivityLoading ? (
                          <div className="text-center py-10">
                            <Loader2 className="h-8 w-8 animate-spin text-purple-500 mx-auto mb-3" />
                            <p className="text-sm font-medium text-gray-600 dark:text-muted-foreground">
                              Loading activity data...
                            </p>
                          </div>
                        ) : filteredFeed.length === 0 ? (
                          <div className="text-center py-10 text-gray-500 dark:text-muted-foreground">
                            <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-muted-foreground/40" />
                            <p className="text-lg font-medium">
                              No activity found
                            </p>
                            <p className="text-sm">
                              Activity data will appear here when available
                            </p>
                          </div>
                        ) : (
                          filteredFeed.map((event) => (
                            <div
                              key={event.id}
                              className="p-4 bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border shadow-sm hover:shadow-md transition-shadow"
                            >
                              <div className="flex items-start gap-4">
                                <div className="mt-1">
                                  {getEventIcon(event.type)}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
                                    <div>
                                      <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-medium text-gray-900 dark:text-foreground">
                                          {event.workerName}
                                        </h4>
                                        {getEventBadge(event.type)}
                                      </div>
                                      <p className="text-sm text-gray-700 dark:text-muted-foreground">
                                        {formatStatusText(event.description)}
                                      </p>
                                      {event.subText && (
                                        <p className="text-xs text-gray-500 dark:text-muted-foreground/70 mt-0.5">
                                          {event.subText}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                      <Badge className="bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground">
                                        <Clock className="h-3 w-3 mr-1" />
                                        {formatTimeAgo(event.timestamp)}
                                      </Badge>
                                      <span className="text-xs text-gray-500 dark:text-muted-foreground/70">
                                        {formatDateTime(event.timestamp)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="map">
                  {mapData ? (
                    <WorkerMap
                      workers={mapData.workers}
                      projects={mapData.projects}
                      projectsWithWorkers={mapData.projectsWithWorkers}
                      locationLogs={mapData.locationLogs}
                      selectedWorker={selectedWorkerId}
                      onWorkerSelect={setSelectedWorkerId}
                      selectedProject={mapData.selectedProject}
                      showTrails
                    />
                  ) : (
                    <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-blue-50/30 dark:from-card dark:to-card">
                      <CardContent className="p-10 text-center text-gray-500">
                        {selectedWorker
                          ? "No map data found for this associate."
                          : "Select an associate from the Associate Summary above to view their map."}
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="locations">
                  <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-blue-50/30 dark:from-card dark:to-card">
                    <CardHeader>
                      <CardTitle>
                        Location Logs
                        {selectedWorker
                          ? ` — ${selectedWorker.workerName}`
                          : ""}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="border rounded-lg overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Associate</TableHead>
                              <TableHead>Timestamp</TableHead>
                              <TableHead>Coordinates</TableHead>
                              <TableHead>Accuracy</TableHead>
                              <TableHead className="text-right">Map</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredLocations.length === 0 ? (
                              <TableRow>
                                <TableCell
                                  colSpan={5}
                                  className="text-center text-gray-500 py-8"
                                >
                                  No location logs found
                                </TableCell>
                              </TableRow>
                            ) : (
                              filteredLocations.map((log) => (
                                <TableRow key={log.id}>
                                  <TableCell>
                                    <div className="font-medium">
                                      {log.workerName}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {log.workerEmail}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    {formatDateTime(log.timestamp)}
                                  </TableCell>
                                  <TableCell className="font-mono text-sm">
                                    <div>{log.latitude.toFixed(6)}</div>
                                    <div>{log.longitude.toFixed(6)}</div>
                                  </TableCell>
                                  <TableCell>
                                    {log.accuracy
                                      ? `${log.accuracy.toFixed(0)}m`
                                      : "-"}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() =>
                                        window.open(
                                          `https://www.google.com/maps?q=${log.latitude},${log.longitude}`,
                                          "_blank",
                                        )
                                      }
                                    >
                                      <Navigation className="h-4 w-4 mr-2" />
                                      View
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

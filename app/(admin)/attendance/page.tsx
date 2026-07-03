"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollableTable } from "@/components/ui/scrollable-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Clock,
  Calendar,
  Users,
  Search,
  Filter,
  Loader2,
  CheckCircle,
  AlertCircle,
  Timer,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/axios";
import { useFormatting } from "@/lib/hooks/use-formatting";

interface AttendanceSession {
  id: string;
  workerId: string;
  workerName: string;
  workerEmail: string;
  workerPhone: string | null;
  clockInTime: string;
  clockOutTime: string | null;
  duration: number | null; // in minutes
  status: string;
  notes: string | null;
  location: any;
  createdAt: string;
  updatedAt: string;
}

interface AttendanceSummary {
  totalSessions: number;
  activeSessions: number;
  completedSessions: number;
  totalDuration: number;
  averageDuration: number;
  uniqueWorkers: number;
}

interface Worker {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export default function AttendancePage() {
  const router = useRouter();
  const { formatDate, formatTime } = useFormatting();
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [workersLoading, setWorkersLoading] = useState(false);

  // Filters
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [workerFilter, setWorkerFilter] = useState<string>("all");

  // Sorting
  const [sortField, setSortField] = useState<keyof AttendanceSession | null>(
    null,
  );
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    // Set default date to today
    const today = new Date();
    setSelectedDate(today);
    fetchWorkers();
  }, []);

  useEffect(() => {
    if (selectedDate) {
      fetchAttendance();
    }
  }, [selectedDate, statusFilter, workerFilter]);

  const fetchWorkers = async () => {
    try {
      setWorkersLoading(true);
      const response = await api.get("/api/users/all");
      if (response.data?.success) {
        const allUsers = response.data.data || [];
        const workerUsers = allUsers.filter((u: any) => u.role === "worker");
        setWorkers(workerUsers);
      }
    } catch (error) {
      console.error("Error fetching workers:", error);
    } finally {
      setWorkersLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedDate) {
        const dateStr = selectedDate.getFullYear() + "-" + String(selectedDate.getMonth() + 1).padStart(2, "0") + "-" + String(selectedDate.getDate()).padStart(2, "0");
        params.append("startDate", dateStr);
        params.append("endDate", dateStr); // Use same date for both start and end
      }
      if (statusFilter !== "all") params.append("status", statusFilter);
      if (workerFilter !== "all") params.append("workerId", workerFilter);

      const response = await api.get(
        `/api/dashboard/attendance?${params.toString()}`,
      );

      if (response.data?.success) {
        setSessions(response.data.data.sessions || []);
        setSummary(response.data.data.summary || null);
      } else {
        toast.error(response.data?.error || "Failed to fetch attendance data");
      }
    } catch (error: any) {
      console.error("Error fetching attendance:", error);
      toast.error(
        error.response?.data?.error || "Failed to fetch attendance data",
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (minutes: number | null) => {
    if (minutes === null || minutes === undefined) return "N/A";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const getStatusBadge = (status: string, clockOutTime: string | null) => {
    // If worker has clocked in (has a session), they are Present
    // If they have clocked out, they are Present (completed)
    // If they are still active (no clock out), they are Present (currently working)
    // Absent would be when there's no session at all, but we only show sessions here
    // So we'll show Present for all sessions, and differentiate by active/completed

    if (status === "active" || !clockOutTime) {
      // Worker is currently clocked in (Present - Active)
      return (
        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
          <Timer className="h-3 w-3 mr-1" />
          Present
        </Badge>
      );
    } else if (status === "completed" || clockOutTime) {
      // Worker has completed their session (Present - Completed)
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
          <CheckCircle className="h-3 w-3 mr-1" />
          Present
        </Badge>
      );
    } else {
      // Fallback
      return (
        <Badge variant="outline">
          <AlertCircle className="h-3 w-3 mr-1" />
          Present
        </Badge>
      );
    }
  };

  const handleSort = (field: keyof AttendanceSession) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const filteredSessions = sessions.filter((session) => {
    const matchesSearch =
      searchTerm === "" ||
      session.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      session.workerEmail.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const sortedSessions = [...filteredSessions].sort((a, b) => {
    if (!sortField) return 0;

    let aValue: any = a[sortField];
    let bValue: any = b[sortField];

    if (sortField === "clockInTime" || sortField === "clockOutTime") {
      aValue = aValue ? new Date(aValue).getTime() : 0;
      bValue = bValue ? new Date(bValue).getTime() : 0;
    }

    if (aValue === null || aValue === undefined) return 1;
    if (bValue === null || bValue === undefined) return -1;

    if (typeof aValue === "string") {
      return sortDirection === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }

    return sortDirection === "asc" ? aValue - bValue : bValue - aValue;
  });

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setWorkerFilter("all");
    setSelectedDate(new Date());
  };

  const hasActiveFilters =
    searchTerm !== "" || statusFilter !== "all" || workerFilter !== "all";

  return (
    <div className="space-y-6 p-6">
      <DashboardHeader
        title="Associates Attendance"
        description="Manage and track associates attendance based on clock in/out times"
      />

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Sessions
              </CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.totalSessions}</div>
              <p className="text-xs text-muted-foreground">
                {summary.uniqueWorkers} associates
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Active Sessions
              </CardTitle>
              <Timer className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">
                {summary.activeSessions}
              </div>
              <p className="text-xs text-muted-foreground">
                Currently clocked in
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatDuration(summary.totalDuration)}
              </div>
              <p className="text-xs text-muted-foreground">
                {formatDuration(summary.averageDuration)} avg/session
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {summary.completedSessions}
              </div>
              <p className="text-xs text-muted-foreground">
                Sessions completed
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>
            Filter attendance records by date, associate, and status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="selectedDate">Date</Label>
              <DatePicker
                value={selectedDate}
                onChange={setSelectedDate}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="workerFilter">Associates</Label>
              <Select value={workerFilter} onValueChange={setWorkerFilter}>
                <SelectTrigger id="workerFilter">
                  <SelectValue placeholder="All Associates" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Associates</SelectItem>
                  {workers.map((worker) => (
                    <SelectItem key={worker.id} value={worker.id}>
                      {worker.firstName} {worker.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="statusFilter">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="statusFilter">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Present (Active)</SelectItem>
                  <SelectItem value="completed">Present (Completed)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-4 flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4 mr-2" />
                Clear Filters
              </Button>
              <span className="text-sm text-muted-foreground">
                Showing {sortedSessions.length} of {sessions.length} sessions
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
          <CardDescription>
            All associates attendance sessions for {selectedDate ? formatDate(selectedDate.toISOString()) : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : sortedSessions.length === 0 ? (
            <div className="text-center py-12">
              <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                No attendance records found
              </h3>
              <p className="text-muted-foreground">
                {hasActiveFilters
                  ? "Try adjusting your filters"
                  : "No attendance data available for the selected date range"}
              </p>
            </div>
          ) : (
            <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("workerName")}
                    >
                      <div className="flex items-center gap-2">
                        Associate Name
                        {sortField === "workerName" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("clockInTime")}
                    >
                      <div className="flex items-center gap-2">
                        Start Time
                        {sortField === "clockInTime" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("clockOutTime")}
                    >
                      <div className="flex items-center gap-2">
                        End Time
                        {sortField === "clockOutTime" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("duration")}
                    >
                      <div className="flex items-center gap-2">
                        Duration
                        {sortField === "duration" ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowDown className="h-4 w-4" />
                          )
                        ) : (
                          <ArrowUpDown className="h-4 w-4 opacity-50" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedSessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {session.workerName}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {session.workerEmail}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">
                              {formatTime(session.clockInTime)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {formatDate(session.clockInTime)}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {session.clockOutTime ? (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-500" />
                            <div>
                              <div className="font-medium">
                                {formatTime(session.clockOutTime)}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {formatDate(session.clockOutTime)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {session.status === "active" && !session.clockOutTime
                            ? "In Progress..."
                            : formatDuration(session.duration)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              const dateParam = selectedDate
                                ? `&date=${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
                                : "";
                              router.push(
                                `/tracking?workerId=${session.workerId}${dateParam}`,
                              );
                            }}
                            title="View worker tracking"
                          >
                            <Eye className="h-4 w-4 text-muted-foreground hover:text-primary" />
                          </Button>
                          {getStatusBadge(session.status, session.clockOutTime)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

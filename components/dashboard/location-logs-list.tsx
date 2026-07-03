"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaginationControls } from "@/components/ui/pagination-controls";
import {
  MapPin,
  Clock,
  User,
  Navigation,
  RefreshCw,
  AlertCircle,
  Loader2,
  Calendar,
  Filter,
  Download,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { useFormatting } from "@/lib/hooks/use-formatting";
import api from "@/lib/axios";

interface LocationLog {
  id: string;
  workerId: string;
  workerName: string;
  workerEmail: string;
  workSessionId: string;
  projectId: string;
  projectName: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
  heading?: number;
  timestamp: string;
  createdAt: string;
}

interface LocationLogsListProps {
  workSessionId?: string;
  projectId?: string;
  workerId?: string;
  dateFrom?: string;
  dateTo?: string;
  className?: string;
}

export function LocationLogsList({
  workSessionId,
  projectId,
  workerId,
  dateFrom,
  dateTo,
  className = "",
}: LocationLogsListProps) {
  const { formatDate, formatDateTime } = useFormatting();
  const [locationLogs, setLocationLogs] = useState<LocationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [sortBy, setSortBy] = useState<"timestamp" | "workerName">("timestamp");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Pagination state
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState<{
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  } | null>(null);

  // Show a message when a specific worker is selected
  const isWorkerSpecific = !!workerId;

  // Fetch location logs
  const fetchLocationLogs = async (currentPage: number = page) => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (projectId) params.append("projectId", projectId);
      if (workerId) params.append("workerId", workerId);
      if (dateFrom) params.append("from", dateFrom);
      if (dateTo) params.append("to", dateTo);
      params.append("page", currentPage.toString());
      params.append("limit", itemsPerPage.toString());

      const response = await api.get(
        `/api/dashboard/tracking/location-logs?${params.toString()}`,
      );

      if (response.data.success) {
        setLocationLogs(response.data.data || []);
        setPagination(response.data.pagination || null);
        const logCount = response.data.data?.length || 0;
        // Only show toast on initial load or when filters change, not on pagination
        if (currentPage === 1) {
          if (isWorkerSpecific) {
            toast.success(
              `Loaded ${logCount} location logs for selected associate`,
            );
          } else {
            toast.success(`Loaded ${logCount} location logs`);
          }
        }
      } else {
        throw new Error(response.data.error || "Failed to fetch location logs");
      }
    } catch (err: any) {
      console.error("Error fetching location logs:", err);
      const errorMessage =
        err.response?.data?.error ||
        err.message ||
        "Failed to fetch location logs";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Reset to page 1 when filters change (but not when page changes)
  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, workerId, dateFrom, dateTo, itemsPerPage]);

  // Load logs when component mounts, filters change, or page changes
  useEffect(() => {
    fetchLocationLogs(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, projectId, workerId, dateFrom, dateTo, itemsPerPage]);

  // Filter and sort logs
  const filteredAndSortedLogs = locationLogs
    .filter((log) => {
      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();
      return (
        // log.workerName.toLowerCase().includes(searchLower) ||
        // log.workerEmail.toLowerCase().includes(searchLower) ||
        log.projectName.toLowerCase().includes(searchLower)
      );
    })
    .sort((a, b) => {
      if (sortBy === "timestamp") {
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return sortOrder === "asc" ? timeA - timeB : timeB - timeA;
      } else {
        const nameA = a.workerName.toLowerCase();
        const nameB = b.workerName.toLowerCase();
        return sortOrder === "asc"
          ? nameA.localeCompare(nameB)
          : nameB.localeCompare(nameA);
      }
    });

  // Get unique workers from logs (for stats - use pagination total if available)
  const uniqueWorkers = Array.from(
    new Set(locationLogs.map((log) => log.workerId)),
  ).map((workerId) => {
    const log = locationLogs.find((l) => l.workerId === workerId);
    return {
      id: workerId,
      name: log?.workerName || "Unknown",
      email: log?.workerEmail || "",
      logCount: locationLogs.filter((l) => l.workerId === workerId).length,
    };
  });

  // Total logs count from pagination or current logs length
  const totalLogsCount = pagination?.total || locationLogs.length;

  // Calculate total distance (approximate)
  const calculateTotalDistance = () => {
    if (locationLogs.length < 2) return 0;

    let totalDistance = 0;
    for (let i = 1; i < locationLogs.length; i++) {
      const prev = locationLogs[i - 1];
      const curr = locationLogs[i];

      // Haversine formula for distance calculation
      const R = 6371; // Earth's radius in kilometers
      const dLat = ((curr.latitude - prev.latitude) * Math.PI) / 180;
      const dLon = ((curr.longitude - prev.longitude) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((prev.latitude * Math.PI) / 180) *
          Math.cos((curr.latitude * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;

      totalDistance += distance;
    }

    return totalDistance;
  };

  const formatDuration = (timestamp: string) => {
    const now = new Date();
    const logTime = new Date(timestamp);
    const diffMs = now.getTime() - logTime.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (diffHours > 0) {
      return `${diffHours}h ${diffMinutes}m ago`;
    } else {
      return `${diffMinutes}m ago`;
    }
  };

  const exportLogs = () => {
    const csvContent = [
      [
        "Timestamp",
        "Associate Name",
        "Associate Email",
        "Project",
        "Latitude",
        "Longitude",
        "Accuracy",
        "Speed",
        "Heading",
      ],
      ...filteredAndSortedLogs.map((log) => [
        log.timestamp,
        log.workerName,
        log.workerEmail,
        log.projectName,
        log.latitude.toString(),
        log.longitude.toString(),
        log.accuracy?.toString() || "",
        log.speed?.toString() || "",
        log.heading?.toString() || "",
      ]),
    ]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `location-logs-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card
      className={`${className} shadow-lg border-0 bg-gradient-to-br from-white to-blue-50/30 dark:from-card dark:to-card`}
    >
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between">
          <div>
            <CardTitle className="flex items-start gap-3 text-xl">
              <div className="p-2 bg-blue-100 dark:bg-blue-500/20 rounded-lg">
                <MapPin className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <span className="text-gray-900 dark:text-foreground">
                  Location Logs
                </span>
                <div className="text-sm font-normal text-gray-600 dark:text-muted-foreground mt-1">
                  {isWorkerSpecific
                    ? `associate-specific tracking data`
                    : projectId
                      ? `Project tracking data`
                      : "All location logs"}
                </div>
                {isWorkerSpecific && (
                  <div className="text-xs text-blue-600 dark:text-blue-400 mt-1 font-medium">
                    Filtered by selected associate
                  </div>
                )}
              </div>
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={() => fetchLocationLogs()}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Refresh
            </Button>
            <Button
              className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={exportLogs}
              disabled={totalLogsCount === 0}
            >
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        {totalLogsCount > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-500/10 dark:to-blue-500/15 rounded-xl border border-blue-200 dark:border-blue-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-blue-500 rounded-full">
                  <MapPin className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-xl font-bold text-blue-700 dark:text-blue-400 mb-1">
                {totalLogsCount}
              </div>
              <div className="text-sm font-medium text-blue-600 dark:text-blue-300">
                Total Logs
              </div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 dark:from-green-500/10 dark:to-green-500/15 rounded-xl border border-green-200 dark:border-green-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-green-500 rounded-full">
                  <User className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-xl font-bold text-green-700 dark:text-green-400 mb-1">
                {uniqueWorkers.length}
              </div>
              <div className="text-sm font-medium text-green-600 dark:text-green-300">
                Active Workers
              </div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-500/10 dark:to-orange-500/15 rounded-xl border border-orange-200 dark:border-orange-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-orange-500 rounded-full">
                  <Navigation className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-xl font-bold text-orange-700 dark:text-orange-400 mb-1">
                {calculateTotalDistance().toFixed(2)} km
              </div>
              <div className="text-sm font-medium text-orange-600 dark:text-orange-300">
                Total Distance
              </div>
            </div>
            <div className="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/15 rounded-xl border border-purple-200 dark:border-purple-500/30 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center mb-2">
                <div className="p-2 bg-purple-500 rounded-full">
                  <Clock className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-xl font-bold text-purple-700 dark:text-purple-400 mb-1">
                {locationLogs.length > 0
                  ? formatDate(locationLogs[0].timestamp)
                  : "N/A"}
              </div>
              <div className="text-sm font-medium text-purple-600 dark:text-purple-300">
                Latest Date
              </div>
            </div>
          </div>
        )}

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center gap-4 mb-6 p-4 bg-gradient-to-r from-gray-50 to-blue-50 dark:from-card dark:to-card rounded-xl border border-gray-200 dark:border-border">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500 dark:text-muted-foreground" />
            <Input
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="md:w-64"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700 dark:text-muted-foreground whitespace-nowrap">
              Sort by:
            </span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "timestamp" | "workerName")
              }
              className="text-sm border border-gray-300 dark:border-border rounded-lg px-3 py-1.5 bg-white dark:bg-background dark:text-foreground focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-w-[100px] pr-8"
            >
              <option value="timestamp">Time</option>
              <option value="workerName">Associate</option>
            </select>
            <Button
              className="h-9 w-9 p-0 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground flex items-center justify-center"
              onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
              title={sortOrder === "asc" ? "Sort ascending" : "Sort descending"}
            >
              {sortOrder === "asc" ? "↑" : "↓"}
            </Button>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              className="h-9 px-3 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={() => setShowDetails(!showDetails)}
            >
              {showDetails ? (
                <EyeOff className="h-4 w-4 mr-2" />
              ) : (
                <Eye className="h-4 w-4 mr-2" />
              )}
              {showDetails ? "Hide" : "Show"} Details
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="border rounded-lg">
          {loading ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-700 dark:text-foreground">
                Loading location logs...
              </p>
            </div>
          ) : filteredAndSortedLogs.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-muted-foreground">
              <MapPin className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-muted-foreground/40" />
              <p className="text-lg font-medium">No location logs found</p>
              <p className="text-sm mb-4">
                Location tracking data will appear here when available
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {/* <TableHead>Worker</TableHead> */}
                    <TableHead>Project</TableHead>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Coordinates</TableHead>
                    {showDetails && (
                      <>
                        <TableHead>Accuracy</TableHead>
                        <TableHead>Speed</TableHead>
                        <TableHead>Heading</TableHead>
                        <TableHead>Altitude</TableHead>
                      </>
                    )}
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAndSortedLogs.map((log) => (
                    <TableRow key={log.id} className="hover:bg-muted/50">
                      {/* <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-blue-600 font-medium text-sm">
                              {log.workerName.split(' ').map(n => n[0]).join('')}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium">{log.workerName}</div>
                            <div className="text-sm text-muted-foreground">{log.workerEmail}</div>
                          </div>
                        </div>
                      </TableCell> */}
                      <TableCell>
                        <div className="font-medium">{log.projectName}</div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-400 text-xs">
                            {formatDuration(log.timestamp)}
                          </Badge>
                          <div className="text-sm text-muted-foreground">
                            {formatDateTime(log.timestamp)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-mono">
                          <div>{log.latitude.toFixed(6)}</div>
                          <div>{log.longitude.toFixed(6)}</div>
                        </div>
                      </TableCell>
                      {showDetails && (
                        <>
                          <TableCell>
                            {log.accuracy ? `${log.accuracy.toFixed(0)}m` : "-"}
                          </TableCell>
                          <TableCell>
                            {log.speed ? `${log.speed.toFixed(1)} km/h` : "-"}
                          </TableCell>
                          <TableCell>
                            {log.heading ? `${log.heading.toFixed(0)}°` : "-"}
                          </TableCell>
                          <TableCell>
                            {log.altitude ? `${log.altitude.toFixed(0)}m` : "-"}
                          </TableCell>
                        </>
                      )}
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const url = `https://www.google.com/maps?q=${log.latitude},${log.longitude}`;
                            window.open(url, "_blank");
                          }}
                        >
                          <Navigation className="h-4 w-4 mr-2" />
                          View on Map
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination Controls */}
              {pagination && pagination.totalPages > 1 && (
                <div className="border-t p-4">
                  <PaginationControls
                    currentPage={pagination.page}
                    totalPages={pagination.totalPages}
                    pageSize={itemsPerPage}
                    totalItems={pagination.total}
                    onPageChange={(newPage) => {
                      setPage(newPage);
                    }}
                    onPageSizeChange={(newSize) => {
                      setItemsPerPage(newSize);
                      setPage(1);
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* {filteredAndSortedLogs.length > 0 && (
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Showing {filteredAndSortedLogs.length} of {locationLogs.length} location logs in {Math.ceil(filteredAndSortedLogs.length / 3)} pages
            </p>
          </div>
        )} */}
      </CardContent>
    </Card>
  );
}

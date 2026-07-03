"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Plus, Pencil, Trash2, MapPin, Loader2, Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { GoogleMapPicker } from "@/components/ui/google-map-picker"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"

interface Office {
  id: string
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  radius: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const EMPTY_FORM = {
  name: "",
  address: "",
  latitude: "",
  longitude: "",
  radius: "100",
}

export default function OfficesPage() {
  const { user } = useAuth()
  const router = useRouter()
  const isAdmin =
    user && ["admin", "super_admin", "hr_admin"].includes(user.role)

  useEffect(() => {
    if (user && !isAdmin) router.replace("/access-denied")
  }, [user, isAdmin, router])

  const [offices, setOffices] = useState<Office[]>([])
  const [loading, setLoading] = useState(true)
  const [setupRequired, setSetupRequired] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [editing, setEditing] = useState<Office | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = useState<Office | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchOffices = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/hrms/offices")
      const data = await res.json()
      if (data.success) {
        setOffices(data.data)
        setSetupRequired(!!data.setupRequired)
      } else {
        if (data.setupRequired) setSetupRequired(true)
        toast.error(data.error || "Failed to load offices")
      }
    } catch {
      toast.error("Failed to load offices")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) fetchOffices()
  }, [isAdmin, fetchOffices])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setShowDialog(true)
  }

  const openEdit = (office: Office) => {
    setEditing(office)
    setForm({
      name: office.name,
      address: office.address ?? "",
      latitude: office.latitude != null ? String(office.latitude) : "",
      longitude: office.longitude != null ? String(office.longitude) : "",
      radius: String(office.radius),
    })
    setShowDialog(true)
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Office name is required")
      return
    }
    const latRaw = form.latitude.trim()
    const lngRaw = form.longitude.trim()
    const lat = latRaw === "" ? null : parseFloat(latRaw)
    const lng = lngRaw === "" ? null : parseFloat(lngRaw)
    const radius = parseInt(form.radius)
    if ((lat === null) !== (lng === null)) {
      toast.error("Provide both latitude and longitude, or leave both empty")
      return
    }
    if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
      toast.error("Latitude must be between -90 and 90")
      return
    }
    if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
      toast.error("Longitude must be between -180 and 180")
      return
    }
    if (!Number.isFinite(radius) || radius < 10 || radius > 100000) {
      toast.error("Radius must be between 10 and 100000 meters")
      return
    }

    try {
      setSaving(true)
      const url = editing
        ? `/api/hrms/offices/${editing.id}`
        : "/api/hrms/offices"
      const body = {
        name: form.name.trim(),
        address: form.address.trim() || null,
        latitude: lat,
        longitude: lng,
        radius,
      }
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(editing ? "Office updated" : "Office created")
        setShowDialog(false)
        fetchOffices()
      } else {
        toast.error(data.error || "Failed to save office")
      }
    } catch {
      toast.error("Something went wrong")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      const res = await fetch(`/api/hrms/offices/${deleteTarget.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success("Office deleted")
        setDeleteTarget(null)
        fetchOffices()
      } else {
        toast.error(data.error || "Failed to delete office")
      }
    } catch {
      toast.error("Something went wrong")
    } finally {
      setDeleting(false)
    }
  }

  if (!user) return null
  if (!isAdmin) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Offices / Branches</h1>
          <p className="text-muted-foreground">
            Manage office locations used to validate employee attendance check-ins.
          </p>
        </div>
        <Button onClick={openCreate} disabled={setupRequired}>
          <Plus className="h-4 w-4 mr-2" />
          Add Office
        </Button>
      </div>

      {setupRequired && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
          <div className="font-medium">One-time database setup required</div>
          <p>
            The <code className="font-mono text-xs">hrms_offices</code> table
            doesn't exist yet. Run this SQL once against your database, then
            reload the page:
          </p>
          <pre className="bg-white border rounded-md p-3 text-xs overflow-x-auto whitespace-pre">{`CREATE TABLE IF NOT EXISTS \`hrms_offices\` (
  \`id\`        VARCHAR(191) PRIMARY KEY,
  \`name\`      VARCHAR(191) NOT NULL,
  \`address\`   TEXT NULL,
  \`latitude\`  DECIMAL(10,8) NULL,
  \`longitude\` DECIMAL(11,8) NULL,
  \`radius\`    INT NOT NULL DEFAULT 100,
  \`companyId\` VARCHAR(191) NOT NULL,
  \`isActive\`  TINYINT(1) NOT NULL DEFAULT 1,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL,
  UNIQUE KEY \`hrms_offices_name_companyId\` (\`name\`, \`companyId\`),
  INDEX \`hrms_offices_companyId\` (\`companyId\`),
  CONSTRAINT \`hrms_offices_companyId_fkey\` FOREIGN KEY (\`companyId\`)
    REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE \`users\` ADD COLUMN \`officeId\` VARCHAR(191) NULL;
ALTER TABLE \`users\` ADD INDEX \`users_officeId_idx\` (\`officeId\`);`}</pre>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            All Offices
          </CardTitle>
          <CardDescription>
            Each office has a GPS location and an allowed radius. Employees clock in
            from within that radius.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : offices.length === 0 ? (
            <div className="text-center text-muted-foreground py-10">
              No offices yet. Click "Add Office" to create your first one.
            </div>
          ) : (
            <ScrollableTable>
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Coordinates</TableHead>
                  <TableHead className="text-right">Radius (m)</TableHead>
                  <TableHead className="text-right w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {offices.map((office) => (
                  <TableRow key={office.id}>
                    <TableCell className="font-medium">{office.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {office.address || "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {office.latitude != null && office.longitude != null ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          {office.latitude.toFixed(6)}, {office.longitude.toFixed(6)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{office.radius}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => openEdit(office)}
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="destructive"
                          onClick={() => setDeleteTarget(office)}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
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

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Office" : "Add Office"}</DialogTitle>
            <DialogDescription>
              Pick a location on the map or enter coordinates manually. Lat/long
              are optional — leave them blank if you don't need to validate
              attendance by GPS for this office. The radius defines how far from
              the office an employee can be when clocking in.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1">
              <Label>
                Office Name <span className="text-red-500">*</span>
              </Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Head Office, Mumbai Branch"
              />
            </div>

            <div className="space-y-1">
              <Label>Address (optional)</Label>
              <Textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="123 Main St, City"
              />
            </div>

            <div className="space-y-2">
              <Label>Pick on Map</Label>
              <p className="text-xs text-muted-foreground">
                Click on the map to drop a pin, drag the pin to fine-tune, or
                use the button to capture your current location. The lat/lng
                fields below stay editable for manual entry.
              </p>
              <GoogleMapPicker
                latitude={parseFloat(form.latitude) || 0}
                longitude={parseFloat(form.longitude) || 0}
                radius={parseInt(form.radius) || 100}
                onLocationChange={(lat, lng) =>
                  setForm((prev) => ({
                    ...prev,
                    latitude: String(lat),
                    longitude: String(lng),
                  }))
                }
                onAddressChange={(addr) =>
                  setForm((prev) =>
                    prev.address ? prev : { ...prev, address: addr },
                  )
                }
                onRadiusChange={(r) =>
                  setForm((prev) => ({ ...prev, radius: String(r) }))
                }
                height="h-72"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Latitude</Label>
                <Input
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="28.6139 (optional)"
                />
              </div>
              <div className="space-y-1">
                <Label>Longitude</Label>
                <Input
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={(e) =>
                    setForm({ ...form, longitude: e.target.value })
                  }
                  placeholder="77.2090 (optional)"
                />
              </div>
              <div className="space-y-1">
                <Label>
                  Radius (m) <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="number"
                  min={10}
                  max={100000}
                  value={form.radius}
                  onChange={(e) => setForm({ ...form, radius: e.target.value })}
                  placeholder="100"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDialog(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing ? "Update Office" : "Create Office"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Office</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong>{deleteTarget?.name}</strong>? Employees currently
              assigned to this office will be unassigned. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

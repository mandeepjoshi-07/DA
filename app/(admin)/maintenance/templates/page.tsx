"use client"

import React, { useState, useEffect, useCallback } from "react"
import { PageInfoTooltip } from "@/components/page-info-tooltip"
import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Shield,
  Package,
  Link2,
  Link2Off,
  ClipboardList,
  RefreshCw,
  Loader2,
  Clock,
  CheckSquare,
} from "lucide-react"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { maintenanceTemplateService } from "@/lib/services/maintenance-template.service"
import api from "@/lib/axios"
import { showSuccessToast, showErrorToast } from "@/lib/utils/toast"
import { useDebounce } from "@/hooks/use-debounce"
import { ScrollableTable } from "@/components/ui/scrollable-table"
import { usePreferences } from "@/lib/contexts/preferences-context"

// ─── Types ────────────────────────────────────────────────────────────────────

interface Template {
  id: string
  name: string
  description?: string | null
  frequency: string
  frequencyDays?: number | null
  visitsPerYear?: number | null
  tasks?: string | null
  estimatedDuration?: number | null
  priority: string
  type: string
  serviceType?: string | null
  servicePrice?: number | null
  category?: string | null
  companyId: string | null
  createdAt: string
  _count?: { inventoryItems: number }
}

interface InventoryItem {
  id: string
  name: string
  category: string
  brand?: string | null
  model?: string | null
  unit?: string | null
  maintenanceTemplateId?: string | null
  maintenanceTemplate?: { id: string; name: string; frequency: string } | null
  additionalTemplateIds?: string | null
}

const FREQUENCY_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Every 3 months",
  yearly: "Yearly",
  custom: "Custom",
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
  medium: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  high: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  critical: "bg-red-500/15 text-red-600 dark:text-red-400",
}

const TYPE_LABELS: Record<string, string> = {
  preventive: "Preventive",
  corrective: "Corrective",
  inspection: "Inspection",
}

const emptyForm = {
  name: "",
  description: "",
  frequency: "monthly",
  frequencyDays: "",
  visitsPerYear: "",
  tasks: "",
  estimatedDuration: "",
  priority: "medium",
  type: "preventive",
  serviceType: "free",
  servicePrice: "",
  category: "",
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MaintenanceTemplatesPage() {
  const { formatDate } = usePreferences()
  const searchParams = useSearchParams()
  // const isLaunched = searchParams.get("launched") === "true" || searchParams.get("lounched") === "true"
  const isLaunched = true
  const [showComingSoon, setShowComingSoon] = useState(false)

  useEffect(() => {
    if (!isLaunched) setShowComingSoon(true)
  }, [isLaunched])

  // ── Template tab state ─────────────────────────────────────────────────────
  const [templates, setTemplates] = useState<Template[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [templateSearch, setTemplateSearch] = useState("")
  const debouncedTemplateSearch = useDebounce(templateSearch, 300)
  const [templatePage, setTemplatePage] = useState(1)
  const [templateTotal, setTemplateTotal] = useState(0)
  const [templateTotalPages, setTemplatesTotalPages] = useState(1)
  const TEMPLATE_LIMIT = 15

  // ── Template dialog state ──────────────────────────────────────────────────
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [formData, setFormData] = useState({ ...emptyForm })
  const [saving, setSaving] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // ── Items tab state ────────────────────────────────────────────────────────
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [itemSearch, setItemSearch] = useState("")
  const debouncedItemSearch = useDebounce(itemSearch, 300)
  const [itemPage, setItemPage] = useState(1)
  const [itemTotal, setItemTotal] = useState(0)
  const [itemTotalPages, setItemTotalPages] = useState(1)
  const ITEM_LIMIT = 15

  // ── Health stats state ─────────────────────────────────────────────────────
  const [itemStats, setItemStats] = useState<Record<string, {
    healthScore: number
    healthLabel: string
    lastServiceDate: string | null
    nextDueDate: string | null
    overdueCount: number
    totalRecords: number
  }>>({})

  // ── Assign dialog state ────────────────────────────────────────────────────
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [assigningItem, setAssigningItem] = useState<InventoryItem | null>(null)
  const [assignTemplateIds, setAssignTemplateIds] = useState<Set<string>>(new Set())
  const [allTemplates, setAllTemplates] = useState<Template[]>([])
  const [assigningSaving, setAssigningSaving] = useState(false)

  // ─── Fetch Templates ───────────────────────────────────────────────────────

  const fetchTemplates = useCallback(async () => {
    setLoadingTemplates(true)
    try {
      const res = await maintenanceTemplateService.getMaintenanceTemplates({
        page: templatePage,
        limit: TEMPLATE_LIMIT,
        search: debouncedTemplateSearch || undefined,
      })
      if (res.data.success) {
        setTemplates(res.data.data.templates || [])
        setTemplateTotal(res.data.data.pagination?.totalCount || 0)
        setTemplatesTotalPages(res.data.data.pagination?.totalPages || 1)
      }
    } catch {
      showErrorToast("Failed to load templates")
    } finally {
      setLoadingTemplates(false)
    }
  }, [templatePage, debouncedTemplateSearch])

  useEffect(() => { fetchTemplates() }, [fetchTemplates])

  // ─── Fetch Inventory Items ─────────────────────────────────────────────────

  const fetchItems = useCallback(async () => {
    setLoadingItems(true)
    try {
      const res = await api.get("/api/inventory-items", {
        params: {
          page: itemPage,
          limit: ITEM_LIMIT,
          search: debouncedItemSearch || undefined,
        },
      })
      if (res.data.success) {
        setItems(res.data.data.items || [])
        setItemTotal(res.data.data.pagination?.totalCount || 0)
        setItemTotalPages(res.data.data.pagination?.totalPages || 1)
      }
    } catch {
      showErrorToast("Failed to load items")
    } finally {
      setLoadingItems(false)
    }
  }, [itemPage, debouncedItemSearch])

  useEffect(() => { fetchItems() }, [fetchItems])

  // ─── Fetch all templates for assign dropdown ───────────────────────────────

  const fetchAllTemplates = useCallback(async () => {
    try {
      const res = await maintenanceTemplateService.getMaintenanceTemplates({ all: true })
      if (res.data.success) setAllTemplates(res.data.data.templates || [])
    } catch { /* silent */ }
  }, [])

  useEffect(() => { fetchAllTemplates() }, [fetchAllTemplates])

  // ─── Fetch item health stats ───────────────────────────────────────────────

  const fetchItemStats = useCallback(async () => {
    try {
      const res = await api.get("/api/maintenance/item-stats")
      if (res.data.success) setItemStats(res.data.data || {})
    } catch { /* silent — health score is non-critical */ }
  }, [])

  useEffect(() => { fetchItemStats() }, [fetchItemStats])

  // ─── Template CRUD ─────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingTemplate(null)
    setFormData({ ...emptyForm })
    setDialogOpen(true)
  }

  const openEdit = (t: Template) => {
    setEditingTemplate(t)
    let tasksDisplay = ""
    if (t.tasks) {
      try {
        const parsed = JSON.parse(t.tasks)
        tasksDisplay = Array.isArray(parsed) ? parsed.join("\n") : String(parsed)
      } catch {
        tasksDisplay = t.tasks
      }
    }
    setFormData({
      name: t.name,
      description: t.description || "",
      frequency: t.frequency,
      frequencyDays: t.frequencyDays ? String(t.frequencyDays) : "",
      visitsPerYear: t.visitsPerYear ? String(t.visitsPerYear) : "",
      tasks: tasksDisplay,
      estimatedDuration: t.estimatedDuration ? String(t.estimatedDuration) : "",
      priority: t.priority,
      type: t.type,
      serviceType: t.serviceType || "free",
      servicePrice: t.servicePrice ? String(t.servicePrice) : "",
      category: t.category || "",
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      showErrorToast("Template name is required")
      return
    }
    setSaving(true)
    try {
      // Parse tasks: one per line → JSON array
      const tasksArray = formData.tasks
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
      const tasksJson = tasksArray.length > 0 ? JSON.stringify(tasksArray) : undefined

      const payload: any = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        frequency: formData.frequency,
        frequencyDays:
          formData.frequency === "custom" && formData.frequencyDays
            ? parseInt(formData.frequencyDays)
            : undefined,
        tasks: tasksJson,
        estimatedDuration: formData.estimatedDuration ? parseInt(formData.estimatedDuration) : undefined,
        priority: formData.priority,
        type: formData.type,
        serviceType: formData.serviceType,
        servicePrice:
          formData.serviceType !== "free" && formData.servicePrice
            ? parseFloat(formData.servicePrice)
            : undefined,
        category: formData.category.trim() || undefined,
        visitsPerYear: formData.visitsPerYear ? parseInt(formData.visitsPerYear) : undefined,
      }

      if (editingTemplate) {
        await maintenanceTemplateService.updateMaintenanceTemplate(editingTemplate.id, payload)
        showSuccessToast("Template updated")
      } else {
        await maintenanceTemplateService.createMaintenanceTemplate(payload)
        showSuccessToast("Template created")
      }
      setDialogOpen(false)
      fetchTemplates()
      fetchAllTemplates()
    } catch (e: any) {
      showErrorToast(e?.response?.data?.error || "Failed to save template")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setDeleting(true)
    try {
      await maintenanceTemplateService.deleteMaintenanceTemplate(id)
      showSuccessToast("Template deleted")
      setDeleteConfirmId(null)
      fetchTemplates()
      fetchAllTemplates()
    } catch (e: any) {
      showErrorToast(e?.response?.data?.error || "Failed to delete template")
    } finally {
      setDeleting(false)
    }
  }

  // ─── Assign / Remove template from item ───────────────────────────────────

  const openAssign = (item: InventoryItem) => {
    setAssigningItem(item)
    const ids = new Set<string>()
    if (item.maintenanceTemplateId) ids.add(item.maintenanceTemplateId)
    if (item.additionalTemplateIds) {
      try { JSON.parse(item.additionalTemplateIds).forEach((id: string) => ids.add(id)) } catch { /* ignore */ }
    }
    setAssignTemplateIds(ids)
    setAssignDialogOpen(true)
  }

  const handleAssign = async () => {
    if (!assigningItem) return
    setAssigningSaving(true)
    const ids = Array.from(assignTemplateIds)
    const primaryId = ids[0] || null
    const additional = ids.slice(1)
    try {
      await api.post(`/api/inventory-items/${assigningItem.id}/update`, {
        maintenanceTemplateId: primaryId,
        additionalTemplateIds: additional.length > 0 ? JSON.stringify(additional) : null,
      })
      showSuccessToast(ids.length > 0 ? `${ids.length} template${ids.length > 1 ? "s" : ""} assigned` : "Templates removed")
      setAssignDialogOpen(false)
      fetchItems()
    } catch (e: any) {
      showErrorToast(e?.response?.data?.error || "Failed to update item")
    } finally {
      setAssigningSaving(false)
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const formatDuration = (minutes?: number | null) => {
    if (!minutes) return "—"
    if (minutes < 60) return `${minutes} min`
    return `${Math.floor(minutes / 60)}h ${minutes % 60 > 0 ? `${minutes % 60}m` : ""}`.trim()
  }

  const getTaskCount = (tasks?: string | null) => {
    if (!tasks) return 0
    try {
      const parsed = JSON.parse(tasks)
      return Array.isArray(parsed) ? parsed.length : 1
    } catch {
      return tasks.split("\n").filter(Boolean).length
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="relative p-4 md:p-6 space-y-4">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-foreground">Maintenance Templates</h1>
          <PageInfoTooltip pageKey="maintenance-templates" />
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage service checklists and link them to equipment items
        </p>
      </div>

      <Tabs defaultValue="templates">
        <TabsList className="mb-2">
          <TabsTrigger value="templates" className="flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4" />
            Templates
            {templateTotal > 0 && (
              <span className="ml-1 text-xs bg-background/60 text-foreground rounded-full px-1.5">{templateTotal}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="items" className="flex items-center gap-1.5">
            <Package className="h-4 w-4" />
            Items &amp; Templates
            {itemTotal > 0 && (
              <span className="ml-1 text-xs bg-background/60 text-foreground rounded-full px-1.5">{itemTotal}</span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Templates Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="templates">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <CardTitle className="text-base">Service Templates</CardTitle>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      placeholder="Search templates…"
                      value={templateSearch}
                      onChange={(e) => { setTemplateSearch(e.target.value); setTemplatePage(1) }}
                      className="pl-8 h-9 w-56"
                    />
                  </div>
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="h-4 w-4 mr-1" />
                    New Template
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loadingTemplates ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : templates.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <ClipboardList className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No templates found</p>
                  <p className="text-sm mt-1">Create your first maintenance template to get started</p>
                  <Button size="sm" className="mt-4" onClick={openCreate}>
                    <Plus className="h-4 w-4 mr-1" />
                    Create Template
                  </Button>
                </div>
              ) : (
                <>
                  <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader>
                      <TableRow className="text-xs uppercase text-muted-foreground">
                        <TableHead>Name</TableHead>
                        <TableHead>Frequency</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-center">Tasks</TableHead>
                        <TableHead className="text-center">Items</TableHead>
                        <TableHead className="text-center">Duration</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {templates.map((t) => {
                        const isMaster = !t.companyId
                        return (
                          <TableRow key={t.id} className="hover:bg-muted/50">
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div>
                                  <p className="font-medium text-sm">{t.name}</p>
                                  {t.description && (
                                    <p className="text-xs text-muted-foreground truncate max-w-[200px]">{t.description}</p>
                                  )}
                                </div>
                                {isMaster && (
                                  <Badge variant="secondary" className="text-xs shrink-0 flex items-center gap-1">
                                    <Shield className="h-3 w-3" />
                                    System
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">
                              {FREQUENCY_LABELS[t.frequency] || t.frequency}
                              {t.frequency === "custom" && t.frequencyDays && (
                                <span className="text-xs text-muted-foreground ml-1">({t.frequencyDays}d)</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm">{TYPE_LABELS[t.type] || t.type}</TableCell>
                            <TableCell>
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_COLORS[t.priority] || ""}`}>
                                {t.priority}
                              </span>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {t.category || "—"}
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="inline-flex items-center gap-1 text-sm">
                                <CheckSquare className="h-3.5 w-3.5 text-muted-foreground" />
                                {getTaskCount(t.tasks)}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="text-sm font-medium">{t._count?.inventoryItems ?? 0}</span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                {formatDuration(t.estimatedDuration)}
                              </span>
                            </TableCell>
                            <TableCell>
                              {!isMaster && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => openEdit(t)}>
                                      <Edit className="h-4 w-4 mr-2" />
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-destructive"
                                      onClick={() => setDeleteConfirmId(t.id)}
                                    >
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                  </ScrollableTable>

                  {/* Pagination */}
                  {templateTotalPages > 1 && (
                    <div className="border-t p-4">
                      <PaginationControls
                        currentPage={templatePage}
                        totalPages={templateTotalPages}
                        pageSize={TEMPLATE_LIMIT}
                        totalItems={templateTotal}
                        onPageChange={setTemplatePage}
                        onPageSizeChange={() => {}}
                        showPageSizeSelector={false}
                      />
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Items & Templates Tab ──────────────────────────────────────────── */}
        <TabsContent value="items">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <CardTitle className="text-base">Equipment Items &amp; Assigned Templates</CardTitle>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder="Search items…"
                    value={itemSearch}
                    onChange={(e) => { setItemSearch(e.target.value); setItemPage(1) }}
                    className="pl-8 h-9 w-56"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loadingItems ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : items.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <Package className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No items found</p>
                </div>
              ) : (
                <>
                  <ScrollableTable>
                  <Table className="min-w-[900px]">
                    <TableHeader>
                      <TableRow className="text-xs uppercase text-muted-foreground">
                        <TableHead>Item</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Linked Template</TableHead>
                        <TableHead>Frequency</TableHead>
                        <TableHead>Health</TableHead>
                        <TableHead>Last Service</TableHead>
                        <TableHead>Next Due</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.filter(item => ["AC Systems", "Controls", "Equipment", "Ductwork"].includes(item.category || "")).map((item) => {
                        const stat = itemStats[item.id]
                        const healthColors: Record<string, string> = {
                          good: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30",
                          fair: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30",
                          poor: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
                          critical: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
                        }
                        const formatStat = (d: string | null | undefined) => !d ? "—" : formatDate(d)
                        const isNextOverdue = stat?.nextDueDate && new Date(stat.nextDueDate) < new Date()
                        return (
                        <TableRow key={item.id} className="hover:bg-muted/50">
                          <TableCell>
                            <p className="font-medium text-sm">{item.name}</p>
                            {item.unit && <p className="text-xs text-muted-foreground">{item.unit}</p>}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground capitalize">
                            {item.category || "—"}
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const additionalIds: string[] = (() => { try { return item.additionalTemplateIds ? JSON.parse(item.additionalTemplateIds) : [] } catch { return [] } })()
                              const additionalTemplates = additionalIds.map(id => allTemplates.find(t => t.id === id)).filter(Boolean) as Template[]
                              const all = [item.maintenanceTemplate, ...additionalTemplates].filter(Boolean)
                              if (all.length === 0) return <span className="text-xs text-muted-foreground italic">No template</span>
                              return (
                                <div className="flex flex-col gap-0.5">
                                  {all.map((t, i) => (
                                    <div key={t!.id} className="flex items-center gap-1.5">
                                      <Link2 className="h-3 w-3 text-primary shrink-0" />
                                      <span className="text-sm font-medium text-primary truncate max-w-[160px]">{t!.name}</span>
                                      {i === 0 && all.length > 1 && <span className="text-[10px] text-muted-foreground">(primary)</span>}
                                    </div>
                                  ))}
                                </div>
                              )
                            })()}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {item.maintenanceTemplate
                              ? FREQUENCY_LABELS[item.maintenanceTemplate.frequency] || item.maintenanceTemplate.frequency
                              : "—"}
                          </TableCell>
                          <TableCell>
                            {stat ? (
                              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${healthColors[stat.healthLabel] || ""}`}>
                                <span className={`h-1.5 w-1.5 rounded-full inline-block ${stat.healthLabel === "good" ? "bg-green-500" : stat.healthLabel === "fair" ? "bg-yellow-500" : stat.healthLabel === "poor" ? "bg-orange-500" : "bg-red-500"}`} />
                                {stat.healthLabel} · {stat.healthScore}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No data</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatStat(stat?.lastServiceDate)}
                          </TableCell>
                          <TableCell className={`text-sm font-medium ${isNextOverdue ? "text-red-600" : "text-muted-foreground"}`}>
                            {formatStat(stat?.nextDueDate)}
                            {stat?.overdueCount && stat.overdueCount > 0 ? (
                              <span className="ml-1 text-xs text-red-500">({stat.overdueCount} overdue)</span>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => openAssign(item)}
                            >
                              {item.maintenanceTemplate ? (
                                <>
                                  <RefreshCw className="h-3 w-3 mr-1" />
                                  Change
                                </>
                              ) : (
                                <>
                                  <Link2 className="h-3 w-3 mr-1" />
                                  Assign
                                </>
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                  </ScrollableTable>

                  {/* Pagination */}
                  {itemTotalPages > 1 && (
                    <div className="border-t p-4">
                      <PaginationControls
                        currentPage={itemPage}
                        totalPages={itemTotalPages}
                        pageSize={ITEM_LIMIT}
                        totalItems={itemTotal}
                        onPageChange={setItemPage}
                        onPageSizeChange={() => {}}
                        showPageSizeSelector={false}
                      />
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Create / Edit Template Dialog ────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "New Maintenance Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Template Name <span className="text-destructive">*</span></Label>
              <Input
                placeholder="e.g. AC Filter Replacement"
                value={formData.name}
                onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                placeholder="Brief description of this maintenance template"
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Frequency</Label>
                <Select
                  value={formData.frequency}
                  onValueChange={(v) => setFormData((f) => ({ ...f, frequency: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly (3 months)</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                    <SelectItem value="custom">Custom (days)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Visits</Label>
                <Input
                  type="number"
                  min={1}
                  placeholder="e.g. 4"
                  value={formData.visitsPerYear}
                  onChange={(e) => setFormData((f) => ({ ...f, visitsPerYear: e.target.value }))}
                />
              </div>
            </div>

            {formData.frequency === "custom" && (
              <div className="space-y-1.5">
                <Label>Every N days</Label>
                <Input
                  type="number"
                  min={1}
                  placeholder="e.g. 45"
                  value={formData.frequencyDays}
                  onChange={(e) => setFormData((f) => ({ ...f, frequencyDays: e.target.value }))}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={formData.type} onValueChange={(v) => setFormData((f) => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="preventive">Preventive</SelectItem>
                    <SelectItem value="corrective">Corrective</SelectItem>
                    <SelectItem value="inspection">Inspection</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Estimated Duration (minutes)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="e.g. 60"
                  value={formData.estimatedDuration}
                  onChange={(e) => setFormData((f) => ({ ...f, estimatedDuration: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input
                placeholder="e.g. HVAC, Electrical"
                value={formData.category}
                onChange={(e) => setFormData((f) => ({ ...f, category: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">Links this template to items of this category</p>
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingTemplate ? "Save Changes" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ─────────────────────────────────────────────── */}
      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Template?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently delete the template. You cannot delete a template that is currently linked to items.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}
              disabled={deleting}
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Assign Template Dialog ────────────────────────────────────────────── */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Templates</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-sm text-muted-foreground">
              Item: <span className="font-medium text-foreground">{assigningItem?.name}</span>
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Maintenance Templates</Label>
                {assignTemplateIds.size > 0 && (
                  <span className="text-xs text-primary font-medium">{assignTemplateIds.size} selected</span>
                )}
              </div>
              <div className="border rounded-md divide-y max-h-60 overflow-y-auto">
                {allTemplates.map((t, i) => {
                  const checked = assignTemplateIds.has(t.id)
                  const isPrimary = checked && Array.from(assignTemplateIds)[0] === t.id
                  return (
                    <label
                      key={t.id}
                      className={`flex items-start gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors ${checked ? "bg-primary/5" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 accent-primary shrink-0"
                        checked={checked}
                        onChange={() => {
                          setAssignTemplateIds(prev => {
                            const next = new Set(prev)
                            if (next.has(t.id)) next.delete(t.id)
                            else next.add(t.id)
                            return next
                          })
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium truncate">{t.name}</span>
                          {!t.companyId && <span className="text-[10px] text-muted-foreground">(System)</span>}
                          {isPrimary && assignTemplateIds.size > 1 && (
                            <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">primary</span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {FREQUENCY_LABELS[t.frequency] || t.frequency} · {TYPE_LABELS[t.type] || t.type} · <span className="capitalize">{t.priority}</span>
                        </p>
                      </div>
                    </label>
                  )
                })}
              </div>
              {assignTemplateIds.size > 1 && (
                <p className="text-xs text-muted-foreground">First selected template is the primary one.</p>
              )}
            </div>
            {assignTemplateIds.size > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="w-full text-destructive border-destructive/30 hover:bg-destructive/5"
                onClick={() => setAssignTemplateIds(new Set())}
              >
                <Link2Off className="h-3.5 w-3.5 mr-1.5" />
                Remove all templates
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAssign} disabled={assigningSaving}>
              {assigningSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showComingSoon && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full mx-4 sm:max-w-[425px]">
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">Coming Soon</h2>
              <p className="text-sm text-gray-600">
                The Maintenance Templates feature is currently under development and will be available soon. We&apos;re working hard to bring you this powerful tool. Stay tuned for updates!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

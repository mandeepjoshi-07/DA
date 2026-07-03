"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { toast } from "sonner"
import { Loader2, Check, ChevronsUpDown, Trash2, Search, Plus, ExternalLink, Hash, AlertCircle } from "lucide-react"
import { useFormatting } from "@/lib/hooks/use-formatting"
import api from "@/lib/axios"
import { ReceiptUpload } from "./receipt-upload"
import { useDebounce } from "@/hooks/use-debounce"

interface Amc {
  id: string
  contractNo: string
  startDate: string
  endDate: string
  client?: { id: string; name: string } | null
}

interface InvoiceItem {
  inventoryItemId: string | null
  quantity: number
  description: string
  inventoryItem: { id: string; name: string; sku: string | null } | null
}

interface InvoiceOption {
  id: string
  invoiceNumber: string
  clientName: string | null
  status: string
  total: number
  items: InvoiceItem[]
}

interface UserOption { id: string; firstName: string; lastName: string }

interface ItemRow {
  inventoryItemId: string
  inventoryId: string
  itemName: string
  itemCategory: string
  unit: string
  requiredQty: number
  blockQty: number
  availableQty: number
  quantity: number
  serialNumber: string
  serialNumbers: string[]
  availableSerials: Array<{ inventoryId: string; serialNumber: string }>
  supplierId: string | null
  supplierName: string | null
  remarks: string
}

interface InventorySearchResult {
  inventoryItemId: string
  inventoryId: string
  name: string
  category: string
  unit: string
  totalAvailable: number
  totalBlockQty: number
  supplierId: string | null
  supplierName: string | null
  availableSerials: Array<{ inventoryId: string; serialNumber: string }>
}

interface UnavailableItemRow {
  itemName: string
  itemCategory: string
  unit: string
  invoiceQty: number
  blockQty: number
  availableQty: number
  supplierName: string | null
  reason: "out_of_stock" | "not_in_inventory"
}

interface AddServiceStockOutModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function AddServiceStockOutModal({ open, onOpenChange, onSuccess }: AddServiceStockOutModalProps) {
  const router = useRouter()
  const { formatDate } = useFormatting()
  const [amcs, setAmcs] = useState<Amc[]>([])
  const [users, setUsers] = useState<UserOption[]>([])
  const [invoices, setInvoices] = useState<InvoiceOption[]>([])
  const [selectedAmc, setSelectedAmc] = useState<Amc | null>(null)
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceOption | null>(null)
  const [selectedAssignee, setSelectedAssignee] = useState<UserOption | null>(null)
  const [amcOpen, setAmcOpen] = useState(false)
  const [invoiceOpen, setInvoiceOpen] = useState(false)
  const [invoiceSearch, setInvoiceSearch] = useState("")
  const debouncedInvoiceSearch = useDebounce(invoiceSearch, 400)
  const [loadingInvoices, setLoadingInvoices] = useState(false)
  const [loadingItemsForInvoice, setLoadingItemsForInvoice] = useState(false)
  const [assigneeOpen, setAssigneeOpen] = useState(false)
  const [items, setItems] = useState<ItemRow[]>([])
  const [unavailableItems, setUnavailableItems] = useState<UnavailableItemRow[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [selectedReceiptFiles, setSelectedReceiptFiles] = useState<File[]>([])


  // Item search
  const [itemSearchOpen, setItemSearchOpen] = useState(false)
  const [itemSearchTerm, setItemSearchTerm] = useState("")
  const debouncedSearch = useDebounce(itemSearchTerm, 400)
  const [searchResults, setSearchResults] = useState<InventorySearchResult[]>([])
  const [searching, setSearching] = useState(false)

  // Serial number modal state
  const [serialModalIdx, setSerialModalIdx] = useState<number | null>(null)
  const [serialDropdownOpen, setSerialDropdownOpen] = useState<Record<number, boolean>>({})
  const [serialSearchValues, setSerialSearchValues] = useState<Record<number, string>>({})

  useEffect(() => {
    if (open) {
      fetchAmcs()
      fetchUsers()
      fetchInvoices("")
      reset()
    }
  }, [open])

  useEffect(() => {
    if (debouncedSearch.length >= 1) searchInventory(debouncedSearch)
    else setSearchResults([])
  }, [debouncedSearch])

  useEffect(() => {
    fetchInvoices(debouncedInvoiceSearch)
  }, [debouncedInvoiceSearch])

  const reset = () => {
    setSelectedAmc(null)
    setSelectedInvoice(null)
    setSelectedAssignee(null)
    setItems([])
    setUnavailableItems([])
    setSelectedReceiptFiles([])
    setItemSearchTerm("")
    setSearchResults([])
    setInvoiceSearch("")
  }

  const fetchInvoices = async (search: string) => {
    try {
      setLoadingInvoices(true)
      const params = new URLSearchParams({ limit: "100" })
      if (search) params.set("search", search)
      const res = await api.get(`/api/invoices?${params}`, { suppressErrorToast: true } as any)
      if (res.data?.success) {
        const raw = res.data.data?.invoices || res.data.data?.items || res.data.data || []
        setInvoices(
          raw.map((inv: any) => ({
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
            clientName: inv.clientName || inv.project?.clientName || null,
            status: inv.status,
            total: Number(inv.total) || 0,
            items: inv.items || [],
          }))
        )
      }
    } catch {} finally {
      setLoadingInvoices(false)
    }
  }

  const groupInventoryByItemId = (raw: any[]): Map<string, InventorySearchResult> => {
    const grouped = new Map<string, InventorySearchResult>()
    for (const inv of raw) {
      const itemId = inv.inventoryItem?.id || inv.inventoryItemId
      if (!itemId) continue
      if (!grouped.has(itemId)) {
        grouped.set(itemId, {
          inventoryItemId: itemId,
          inventoryId: inv.id,
          name: inv.inventoryItem?.name || inv.name,
          category: inv.inventoryItem?.category || inv.category || "",
          unit: inv.inventoryItem?.unit || inv.unit || "pieces",
          totalAvailable: 0,
          totalBlockQty: 0,
          supplierId: inv.supplier?.id || null,
          supplierName: inv.supplier?.name || null,
          availableSerials: [],
        })
      }
      const qty = inv.quantity || 0
      if (qty > 0) grouped.get(itemId)!.totalAvailable += qty
      grouped.get(itemId)!.totalBlockQty += inv.blockQty || 0
      const serialNum = inv.serialNumber || null
      if (serialNum && !inv.isSoldOut) {
        grouped.get(itemId)!.availableSerials.push({ inventoryId: inv.id, serialNumber: serialNum })
      }
    }
    return grouped
  }

  const handleInvoiceSelect = async (invoice: InvoiceOption) => {
    setSelectedInvoice(invoice)
    setInvoiceOpen(false)

    if (invoice.items.length === 0) return

    try {
      setLoadingItemsForInvoice(true)
      const res = await api.get("/api/inventory?tab=all&limit=500", { suppressErrorToast: true } as any)
      if (!res.data?.success) return

      const allInventory: any[] = res.data.data?.items || []
      const grouped = groupInventoryByItemId(allInventory)
      const newItems: ItemRow[] = []
      const newUnavailable: UnavailableItemRow[] = []

      for (const invoiceItem of invoice.items) {
        let matched: InventorySearchResult | undefined

        if (invoiceItem.inventoryItemId) {
          matched = grouped.get(invoiceItem.inventoryItemId)
        }

        if (!matched && invoiceItem.description) {
          const desc = invoiceItem.description.toLowerCase().trim()
          for (const group of grouped.values()) {
            const gName = group.name.toLowerCase().trim()
            if (gName === desc || gName.includes(desc) || desc.includes(gName)) {
              matched = group
              break
            }
          }
        }

        if (!matched) {
          newUnavailable.push({
            itemName: invoiceItem.description || "Unknown item",
            itemCategory: "",
            unit: "",
            invoiceQty: invoiceItem.quantity,
            blockQty: 0,
            availableQty: 0,
            supplierName: null,
            reason: "not_in_inventory",
          })
          continue
        }

        if (matched.totalAvailable <= 0) {
          newUnavailable.push({
            itemName: matched.name,
            itemCategory: matched.category,
            unit: matched.unit,
            invoiceQty: invoiceItem.quantity,
            blockQty: matched.totalBlockQty,
            availableQty: 0,
            supplierName: matched.supplierName,
            reason: "out_of_stock",
          })
          continue
        }

        if (newItems.find((i) => i.inventoryItemId === matched!.inventoryItemId)) continue

        newItems.push({
          inventoryItemId: matched.inventoryItemId,
          inventoryId: matched.inventoryId,
          itemName: matched.name,
          itemCategory: matched.category,
          unit: matched.unit,
          requiredQty: invoiceItem.quantity,
          blockQty: matched.totalBlockQty,
          availableQty: matched.totalAvailable,
          quantity: Math.min(invoiceItem.quantity, matched.totalAvailable),
          serialNumber: "",
          serialNumbers: [],
          availableSerials: matched.availableSerials,
          supplierId: matched.supplierId,
          supplierName: matched.supplierName,
          remarks: "",
        })
      }

      setItems(newItems)
      setUnavailableItems(newUnavailable)

      if (newItems.length > 0) {
        toast.success(`${newItems.length} item(s) pre-loaded from invoice${newUnavailable.length > 0 ? `, ${newUnavailable.length} out of stock` : ""}`)
      } else if (newUnavailable.length > 0) {
        toast.warning("Invoice items found but none are available in stock")
      } else {
        toast.info("No matching inventory items found for this invoice")
      }
    } catch {} finally {
      setLoadingItemsForInvoice(false)
    }
  }

  const fetchAmcs = async () => {
    try {
      const res = await api.get("/api/amc", { suppressErrorToast: true } as any)
      if (res.data?.success) setAmcs(res.data.data || [])
    } catch {}
  }

  const fetchUsers = async () => {
    try {
      const res = await api.get("/api/users?role=worker,technician&limit=200", { suppressErrorToast: true } as any)
      if (res.data?.success) setUsers(res.data.data?.users || res.data.data || [])
    } catch {}
  }

  const searchInventory = async (query: string) => {
    try {
      setSearching(true)
      const res = await api.get(`/api/inventory?search=${encodeURIComponent(query)}&limit=200&tab=all`, { suppressErrorToast: true } as any)
      if (res.data?.success) {
        const raw: any[] = res.data.data?.items || res.data.data || []
        const grouped = groupInventoryByItemId(raw)
        setSearchResults(Array.from(grouped.values()).filter((g) => g.totalAvailable > 0))
      }
    } catch {} finally {
      setSearching(false)
    }
  }

  const addItem = (result: InventorySearchResult) => {
    if (items.find((i) => i.inventoryItemId === result.inventoryItemId)) {
      toast.error("Item already added")
      return
    }
    setItems((prev) => [
      ...prev,
      {
        inventoryItemId: result.inventoryItemId,
        inventoryId: result.inventoryId,
        itemName: result.name,
        itemCategory: result.category,
        unit: result.unit,
        requiredQty: result.totalAvailable,
        blockQty: result.totalBlockQty,
        availableQty: result.totalAvailable,
        quantity: 1,
        serialNumber: "",
        serialNumbers: [],
        availableSerials: result.availableSerials,
        supplierId: result.supplierId,
        supplierName: result.supplierName,
        remarks: "",
      },
    ])
    setItemSearchTerm("")
    setSearchResults([])
    setItemSearchOpen(false)
  }

  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx))

  const updateItem = (idx: number, field: keyof ItemRow, value: any) => {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)))
  }

  const uploadReceipts = async (stockOutId: string) => {
    if (selectedReceiptFiles.length === 0) return
    const formData = new FormData()
    selectedReceiptFiles.forEach((f) => formData.append("files", f))
    await api.post(`/api/stock-out/${stockOutId}/receipts`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
  }

  const handleSubmit = async () => {
    if (!selectedAmc) { toast.error("Select an AMC contract"); return }
    if (!selectedInvoice) { toast.error("Please select an invoice"); return }
    if (items.length === 0) { toast.error("Add at least one item"); return }
    for (const item of items) {
      if (item.quantity < 1) { toast.error(`Quantity must be ≥ 1 for ${item.itemName}`); return }
      if (item.quantity > item.availableQty) {
        toast.error(`${item.itemName}: requested ${item.quantity}, available ${item.availableQty}`)
        return
      }
      if (item.availableSerials.length > 0) {
        const selected = item.serialNumbers.filter(s => s?.trim())
        if (selected.length < item.quantity) {
          toast.error(`${item.itemName}: please select ${item.quantity} serial number(s) (${selected.length} selected)`)
          setSerialModalIdx(items.indexOf(item))
          return
        }
      }
    }

    try {
      setSubmitting(true)
      const payload = {
        stockOutType: "SERVICE",
        amcId: selectedAmc.id,
        invoiceId: selectedInvoice?.id || null,
        assignedToId: selectedAssignee?.id || null,
        items: items.map((item) => ({
          inventoryId: item.inventoryId,
          quantity: item.quantity,
          serialNumber: item.serialNumbers.filter(s => s?.trim()).join(", ") || item.serialNumber || "",
          supplierId: item.supplierId || null,
          remarks: item.remarks || null,
        })),
      }

      const res = await api.post("/api/stock-out", payload)
      if (res.data?.success) {
        const stockOutId = res.data.data?.id
        if (stockOutId && selectedReceiptFiles.length > 0) {
          try {
            await uploadReceipts(stockOutId)
            toast.success("Stock out created and receipts uploaded")
          } catch {
            toast.success("Stock out created, but receipt upload failed")
          }
        } else {
          toast.success("Stock out created successfully")
        }
        onSuccess()
        onOpenChange(false)
      } else {
        toast.error(res.data?.error || "Failed to create stock out")
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Failed to create stock out")
    } finally {
      setSubmitting(false)
    }
  }

  const isAmcExpired = (amc: Amc) => new Date(amc.endDate) < new Date()

  const statusColor: Record<string, string> = {
    paid: "bg-green-100 text-green-700",
    sent: "bg-blue-100 text-blue-700",
    draft: "bg-gray-100 text-gray-600",
    overdue: "bg-red-100 text-red-700",
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Stock Out — Service (AMC)</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            {/* AMC Selection */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>AMC Contract <span className="text-red-500">*</span></Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => { onOpenChange(false); router.push("/amc/register?action=create") }}
                  type="button"
                >
                  <ExternalLink className="h-3 w-3" /> New AMC
                </Button>
              </div>
              <Popover open={amcOpen} onOpenChange={setAmcOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                    {selectedAmc ? (
                      <span>
                        {selectedAmc.contractNo}
                        {selectedAmc.client && ` · ${selectedAmc.client.name}`}
                        {isAmcExpired(selectedAmc) && (
                          <Badge variant="destructive" className="ml-2 text-xs">Expired</Badge>
                        )}
                      </span>
                    ) : (
                      "Select AMC..."
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[420px] p-0">
                  <Command>
                    <CommandInput placeholder="Search AMC contract..." />
                    <CommandList>
                      <CommandEmpty>No AMC found. Create one with "New AMC" above.</CommandEmpty>
                      <CommandGroup>
                        {amcs.map((a) => (
                          <CommandItem
                            key={a.id}
                            value={`${a.contractNo} ${a.client?.name || ""}`}
                            onSelect={() => { setSelectedAmc(a); setAmcOpen(false) }}
                          >
                            <Check className={`mr-2 h-4 w-4 ${selectedAmc?.id === a.id ? "opacity-100" : "opacity-0"}`} />
                            <div className="flex flex-col">
                              <span className="font-medium">{a.contractNo}</span>
                              <span className="text-xs text-muted-foreground">
                                {a.client?.name && `${a.client.name} · `}
                                {formatDate(new Date(a.startDate))} – {formatDate(new Date(a.endDate))}
                                {isAmcExpired(a) && " · Expired"}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Invoice Dropdown — Required */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>
                  Invoice <span className="text-red-500">*</span>
                </Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => { onOpenChange(false); router.push("/invoices/new?type=service") }}
                  type="button"
                >
                  <ExternalLink className="h-3 w-3" />
                  Create New Invoice
                </Button>
              </div>
              <Popover open={invoiceOpen} onOpenChange={setInvoiceOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className={`w-full justify-between font-normal ${!selectedInvoice ? "text-muted-foreground" : ""}`}
                  >
                    {selectedInvoice ? (
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{selectedInvoice.invoiceNumber}</span>
                        {selectedInvoice.clientName && (
                          <span className="text-muted-foreground text-xs">· {selectedInvoice.clientName}</span>
                        )}
                      </span>
                    ) : (
                      "Select invoice..."
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[480px] p-0">
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search by invoice no or client..."
                      value={invoiceSearch}
                      onValueChange={setInvoiceSearch}
                    />
                    <CommandList>
                      {loadingInvoices ? (
                        <div className="flex items-center justify-center py-4">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      ) : (
                        <>
                          <CommandEmpty>No invoices found.</CommandEmpty>
                          <CommandGroup>
                            {invoices.map((inv) => (
                              <CommandItem
                                key={inv.id}
                                value={`${inv.invoiceNumber} ${inv.clientName || ""}`}
                                onSelect={() => handleInvoiceSelect(inv)}
                              >
                                <Check className={`mr-2 h-4 w-4 ${selectedInvoice?.id === inv.id ? "opacity-100" : "opacity-0"}`} />
                                <div className="flex flex-col flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{inv.invoiceNumber}</span>
                                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${statusColor[inv.status] || "bg-gray-100 text-gray-600"}`}>
                                      {inv.status}
                                    </span>
                                  </div>
                                  {inv.clientName && (
                                    <span className="text-xs text-muted-foreground">{inv.clientName}</span>
                                  )}
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {/* Client auto-fill from invoice */}
              {selectedInvoice?.clientName && (
                <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-md text-sm">
                  <span className="text-muted-foreground">Client:</span>
                  <span className="font-medium">{selectedInvoice.clientName}</span>
                </div>
              )}

              {loadingItemsForInvoice && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Loading inventory for invoice items...
                </div>
              )}
            </div>

            {/* Assign To */}
            <div className="space-y-1.5">
              <Label>Assign To (optional)</Label>
                <Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                      {selectedAssignee ? `${selectedAssignee.firstName} ${selectedAssignee.lastName}` : "Select technician / associate..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
                      <CommandInput placeholder="Search user..." />
                      <CommandList>
                        <CommandEmpty>No user found.</CommandEmpty>
                        <CommandGroup>
                          <CommandItem onSelect={() => { setSelectedAssignee(null); setAssigneeOpen(false) }}>
                            <span className="text-muted-foreground">None</span>
                          </CommandItem>
                          {users.map((u) => (
                            <CommandItem
                              key={u.id}
                              value={`${u.firstName} ${u.lastName}`}
                              onSelect={() => { setSelectedAssignee(u); setAssigneeOpen(false) }}
                            >
                              <Check className={`mr-2 h-4 w-4 ${selectedAssignee?.id === u.id ? "opacity-100" : "opacity-0"}`} />
                              {u.firstName} {u.lastName}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
            </div>

            {/* Item search */}
            <div className="space-y-1.5">
              <Label>
                Items <span className="text-red-500">*</span>
                <span className="text-xs font-normal text-muted-foreground ml-2">
                  (pre-loaded from invoice — you can add or remove items)
                </span>
              </Label>
              <Popover open={itemSearchOpen} onOpenChange={setItemSearchOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start font-normal text-muted-foreground">
                    <Search className="mr-2 h-4 w-4" />
                    Search inventory items to add...
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[480px] p-0" align="start">
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Type item name..."
                      value={itemSearchTerm}
                      onValueChange={setItemSearchTerm}
                    />
                    <CommandList>
                      {searching && (
                        <div className="flex items-center justify-center py-4">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      )}
                      {!searching && itemSearchTerm.length > 0 && searchResults.length === 0 && (
                        <CommandEmpty>No items with available stock found.</CommandEmpty>
                      )}
                      {!searching && searchResults.length > 0 && (
                        <CommandGroup>
                          {searchResults.map((r) => (
                            <CommandItem key={r.inventoryItemId} onSelect={() => addItem(r)}>
                              <div className="flex flex-col">
                                <span className="font-medium">{r.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  {r.category} · Available: {r.totalAvailable} {r.unit}
                                  {r.supplierName && ` · ${r.supplierName}`}
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Available items table */}
            {items.length > 0 && (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-28">Item Category</TableHead>
                      <TableHead>Item Name</TableHead>
                      <TableHead className="w-28 text-center">Required Qty</TableHead>
                      <TableHead className="w-24 text-center">Block Qty</TableHead>
                      <TableHead className="w-28 text-center">Available Qty</TableHead>
                      <TableHead className="w-36">Qty to Issue</TableHead>
                      {items.some(i => i.availableSerials.length > 0) && (
                        <TableHead className="w-44 whitespace-nowrap">Serial Numbers</TableHead>
                      )}
                      <TableHead className="w-32">Supplier</TableHead>
                      <TableHead className="w-36">Remarks</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, idx) => (
                      <TableRow key={item.inventoryItemId}>
                        <TableCell className="text-sm text-muted-foreground">{item.itemCategory || "—"}</TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">{item.itemName}</div>
                        </TableCell>
                        <TableCell className="text-center text-sm">{item.requiredQty} {item.unit}</TableCell>
                        <TableCell className="text-center text-sm">{item.blockQty} {item.unit}</TableCell>
                        <TableCell className="text-center text-sm font-medium text-green-700">{item.availableQty} {item.unit}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min={1}
                            max={item.availableSerials.length > 0 ? item.availableSerials.length : item.availableQty}
                            value={item.quantity}
                            onChange={(e) => {
                              const newQty = Math.max(1, Math.min(Number(e.target.value), item.availableSerials.length > 0 ? item.availableSerials.length : item.availableQty))
                              updateItem(idx, "quantity", newQty)
                              if (item.serialNumbers.length > newQty) {
                                updateItem(idx, "serialNumbers", item.serialNumbers.slice(0, newQty))
                              }
                            }}
                            className="h-8 w-20"
                          />
                        </TableCell>
                        {items.some(i => i.availableSerials.length > 0) && (
                          <TableCell>
                            {item.availableSerials.length > 0 ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() => setSerialModalIdx(idx)}
                              >
                                <Hash className="h-3 w-3" />
                                {item.serialNumbers.filter(s => s?.trim()).length > 0
                                  ? <Badge variant="secondary" className="text-xs px-1.5">{item.serialNumbers.filter(s => s?.trim()).length}/{item.quantity}</Badge>
                                  : "Select Serials"}
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        )}
                        <TableCell className="text-sm text-muted-foreground">{item.supplierName || "—"}</TableCell>
                        <TableCell>
                          <Input
                            placeholder="Optional"
                            value={item.remarks}
                            onChange={(e) => updateItem(idx, "remarks", e.target.value)}
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeItem(idx)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Unavailable items (out of stock) */}
            {unavailableItems.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Label className="text-muted-foreground text-sm">Unavailable Items (Out of Stock)</Label>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{unavailableItems.length}</span>
                </div>
                <div className="rounded-md border border-dashed overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="w-28">Item Category</TableHead>
                        <TableHead>Item Name</TableHead>
                        <TableHead className="w-28 text-center">Required Qty</TableHead>
                        <TableHead className="w-24 text-center">Block Qty</TableHead>
                        <TableHead className="w-28 text-center">Available Qty</TableHead>
                        <TableHead className="w-36">Qty to Issue</TableHead>
                        <TableHead className="w-32">Supplier</TableHead>
                        <TableHead className="w-36">Remarks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unavailableItems.map((item, idx) => (
                        <TableRow key={idx} className="opacity-55">
                          <TableCell className="text-sm text-muted-foreground">{item.itemCategory || "—"}</TableCell>
                          <TableCell>
                            <div className="font-medium text-sm text-muted-foreground">{item.itemName}</div>
                          </TableCell>
                          <TableCell className="text-center text-sm text-muted-foreground">{item.invoiceQty}{item.unit ? ` ${item.unit}` : ""}</TableCell>
                          <TableCell className="text-center text-sm text-muted-foreground">{item.blockQty}{item.unit ? ` ${item.unit}` : ""}</TableCell>
                          <TableCell className="text-center text-sm text-muted-foreground">0{item.unit ? ` ${item.unit}` : ""}</TableCell>
                          <TableCell>
                            <div className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-200 px-2 py-1 rounded text-center">
                              {item.reason === "out_of_stock" ? "Out of stock" : "Not in inventory"}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{item.supplierName || "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">—</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Receipt upload */}
            <div className="space-y-1.5 border-t pt-3">
              <Label>Attach Invoice / Receipt (optional)</Label>
              <ReceiptUpload
                onFilesSelected={(files) => setSelectedReceiptFiles((p) => [...p, ...files])}
                onFileRemoved={(idx) => setSelectedReceiptFiles((p) => p.filter((_, i) => i !== idx))}
                disabled={submitting}
              />
              {selectedReceiptFiles.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {selectedReceiptFiles.length} file(s) selected — will upload after save
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={submitting || !selectedAmc || !selectedInvoice || items.length === 0}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Stock Out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Serial Number Picker Modal */}
      <Dialog open={serialModalIdx !== null} onOpenChange={(open) => {
        if (!open) {
          setSerialModalIdx(null)
          setSerialDropdownOpen({})
          setSerialSearchValues({})
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Select Serial Numbers</DialogTitle>
            {serialModalIdx !== null && items[serialModalIdx] && (
              <p className="text-sm text-muted-foreground">
                {items[serialModalIdx].itemName} — Qty to issue: {items[serialModalIdx].quantity}
              </p>
            )}
          </DialogHeader>

          <div className="overflow-y-auto flex-1 min-h-0">
            {serialModalIdx !== null && items[serialModalIdx] && (() => {
              const item = items[serialModalIdx]
              const available = item.availableSerials
              const qty = item.quantity
              const maxSlots = Math.min(qty, available.length)

              const selectedElsewhere = new Set<string>()
              items.forEach((r, i) => {
                if (i !== serialModalIdx) r.serialNumbers.forEach(s => s?.trim() && selectedElsewhere.add(s.trim()))
              })
              const selectedInThisItem = new Set(item.serialNumbers.filter(s => s?.trim()))

              return (
                <div className="space-y-4 p-1">
                  {available.length > 0 && qty > available.length && (
                    <div className="text-sm text-amber-600 bg-amber-50 p-3 rounded-md border border-amber-200 flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                      Only {available.length} serial number(s) in stock. You can select at most {available.length}.
                    </div>
                  )}
                  <div className="grid gap-3">
                    {Array.from({ length: maxSlots }).map((_, slotIdx) => {
                      const current = item.serialNumbers[slotIdx]?.trim() || ""
                      const currentObj = available.find(a => a.serialNumber.trim() === current)
                      const searchTerm = (serialSearchValues[slotIdx] || "").toLowerCase()

                      const options = available.filter(a => {
                        const v = a.serialNumber.trim()
                        if (v === current) return true
                        if (selectedElsewhere.has(v)) return false
                        if (selectedInThisItem.has(v) && v !== current) return false
                        if (searchTerm && !v.toLowerCase().includes(searchTerm)) return false
                        return true
                      })

                      const isDupe = current && (
                        selectedElsewhere.has(current) ||
                        (selectedInThisItem.has(current) && item.serialNumbers.findIndex(s => s?.trim() === current) !== slotIdx)
                      )

                      return (
                        <div key={slotIdx} className="flex items-center gap-3">
                          <span className="w-8 text-sm font-medium text-muted-foreground shrink-0">#{slotIdx + 1}</span>
                          <div className="flex-1">
                            <Popover
                              open={serialDropdownOpen[slotIdx] || false}
                              onOpenChange={(open) => setSerialDropdownOpen(p => ({ ...p, [slotIdx]: open }))}
                            >
                              <PopoverTrigger asChild>
                                <Button
                                  variant="outline"
                                  role="combobox"
                                  className={`w-full justify-between ${isDupe ? "border-destructive" : ""}`}
                                >
                                  <span className="truncate">{current || "Select serial number"}</span>
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                                <Command shouldFilter={false}>
                                  <CommandInput
                                    placeholder="Search serial numbers..."
                                    value={serialSearchValues[slotIdx] || ""}
                                    onValueChange={v => setSerialSearchValues(p => ({ ...p, [slotIdx]: v }))}
                                  />
                                  <CommandList>
                                    <CommandEmpty>No serial number found.</CommandEmpty>
                                    <CommandGroup>
                                      {currentObj && (
                                        <CommandItem
                                          key={`cur-${currentObj.inventoryId}`}
                                          value={currentObj.serialNumber}
                                          onSelect={() => setSerialDropdownOpen(p => ({ ...p, [slotIdx]: false }))}
                                          className="bg-accent"
                                        >
                                          <Check className="mr-2 h-4 w-4 opacity-100" />
                                          {currentObj.serialNumber}
                                        </CommandItem>
                                      )}
                                      {options
                                        .filter(a => !currentObj || a.inventoryId !== currentObj.inventoryId)
                                        .map(a => (
                                          <CommandItem
                                            key={a.inventoryId}
                                            value={a.serialNumber}
                                            onSelect={() => {
                                              const v = a.serialNumber.trim()
                                              if (selectedElsewhere.has(v) || (selectedInThisItem.has(v) && item.serialNumbers.findIndex(s => s?.trim() === v) !== slotIdx)) {
                                                toast.error(`Serial number "${v}" is already selected`)
                                                return
                                              }
                                              const updated = [...item.serialNumbers]
                                              while (updated.length <= slotIdx) updated.push("")
                                              updated[slotIdx] = a.serialNumber
                                              updateItem(serialModalIdx, "serialNumbers", updated)
                                              setSerialDropdownOpen(p => ({ ...p, [slotIdx]: false }))
                                              setSerialSearchValues(p => ({ ...p, [slotIdx]: "" }))
                                            }}
                                            className={current === a.serialNumber.trim() ? "bg-accent" : ""}
                                          >
                                            <Check className={`mr-2 h-4 w-4 ${current === a.serialNumber.trim() ? "opacity-100" : "opacity-0"}`} />
                                            {a.serialNumber}
                                          </CommandItem>
                                        ))}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            {isDupe && <p className="text-xs text-destructive mt-1">Already selected</p>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">{available.length} serial number(s) available in stock</p>
                </div>
              )
            })()}
          </div>

          <DialogFooter>
            <Button onClick={() => { setSerialModalIdx(null); setSerialDropdownOpen({}); setSerialSearchValues({}) }}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </>
  )
}

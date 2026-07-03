"use client";

import React, { useState, useEffect } from "react";
import { z } from "zod";
import { createReceiptSchema } from "@/lib/validations/receiving.validation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageInfoTooltip } from "@/components/page-info-tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/use-debounce";
import { useFormatting } from "@/lib/hooks/use-formatting";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { DatePicker } from "@/components/ui/date-picker";
import { CURRENCIES } from "@/lib/constants/preferences";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import { useSubscription } from "@/hooks/use-subscription";
import { PlanWarningDialog } from "@/components/plan-warning-dialog";
import { isSubscriptionActive } from "@/lib/utils/subscription-utils";
import {
  Search,
  MoreHorizontal,
  Eye,
  Package,
  CheckCircle,
  AlertCircle,
  Calendar,
  Truck,
  ClipboardCheck,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  X,
  FileText,
  Hash,
  Plus,
  Trash2,
  Building2,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  Tag,
  CreditCard,
  StickyNote,
  Download,
} from "lucide-react";
import api from "@/lib/axios";
import Link from "next/link";
import { ScrollableTable } from "@/components/ui/scrollable-table";

// Types
interface PurchaseOrderItem {
  id: string;
  itemId: string;
  itemName: string;
  supplierId: string;
  supplierName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  receivedQuantity: number;
  remainingQuantity: number;
  serialNumber?: string;
  itemType?: string; // category from inventory item
  specifications?: string;
  capacity?: number; // unit value (e.g. 50 feet per piece)
}

interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status:
    | "draft"
    | "sent"
    | "approved"
    | "received"
    | "partially_received"
    | "cancelled"
    | "pending_receipt";
  poStatus: "draft" | "sent" | "partially_received";
  orderDate: string;
  expectedDelivery: string;
  items: PurchaseOrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  notes?: string;
  currency?: string;
  createdBy: string;
  createdAt: string;
  lastUpdated: string;
}

interface ReceiptItem {
  id: string;
  itemId: string;
  itemName: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unit: string;
  unitPrice: number;
  notes?: string;
  serialNumber?: string;
  serialNumbers?: string[]; // Array of serial numbers for this item
  itemType?: string; // category from inventory item
  specifications?: string;
  capacity?: number; // unit value (e.g. 50 feet per piece)
}

interface Receipt {
  id: string;
  receiptNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  receiptDate: string;
  items: ReceiptItem[];
  notes?: string;
  receivedBy: string;
  createdAt: string;
  invoiceUrl?: string;
}

interface InventoryTransaction {
  id: string;
  type: "IN" | "OUT";
  itemId: string;
  itemName: string;
  quantity: number;
  unit: string;
  referenceType: "PO_RECEIPT" | "MANUAL" | "ADJUSTMENT";
  referenceId: string;
  referenceNumber: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export default function ReceivingPage() {
  const { formatCurrency, formatDate } = useFormatting();
  const { preferences } = usePreferences();

  const formatAmountWithCurrency = (
    amount: number,
    currencyCode?: string | null,
  ) => {
    const code = currencyCode || preferences?.currency || "USD";
    const curr = CURRENCIES.find((c) => c.value === code);
    const symbol = curr?.symbol || "$";
    const locale = code === "INR" ? "en-IN" : "en-US";
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const isInitialLoadRef = React.useRef(true);
  const pendingFilterRef = React.useRef(false);
  const receiptsFilterRef = React.useRef(false);
  const [activeTab, setActiveTab] = useState<"pending" | "receipts">("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 500);
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination states
  const [pendingPage, setPendingPage] = useState(1);
  const [receiptsPage, setReceiptsPage] = useState(1);
  const [pendingPagination, setPendingPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [receiptsPagination, setReceiptsPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const pageSize = 20;

  // Sorting states
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Dialog states
  const [isReceiveDialogOpen, setIsReceiveDialogOpen] = useState(false);
  const [isViewReceiptDialogOpen, setIsViewReceiptDialogOpen] = useState(false);
  const [isViewPODialogOpen, setIsViewPODialogOpen] = useState(false);
  const [supplierDetail, setSupplierDetail] = useState<{
    open: boolean;
    loading: boolean;
    error: string | null;
    data: any | null;
  }>({ open: false, loading: false, error: null, data: null });
  const [isSerialNumberDialogOpen, setIsSerialNumberDialogOpen] =
    useState(false);
  const [selectedItemForSerialNumbers, setSelectedItemForSerialNumbers] =
    useState<ReceiptItem | null>(null);
  const [selectedItemRemainingQty, setSelectedItemRemainingQty] =
    useState<number>(0);
  const [serialNumberInputs, setSerialNumberInputs] = useState<string[]>([]);
  const [serialNumberErrors, setSerialNumberErrors] = useState<
    Record<number, string>
  >({});

  // View serial numbers dialog state
  const [isViewSerialNumbersDialogOpen, setIsViewSerialNumbersDialogOpen] =
    useState(false);
  const [viewSerialNumbers, setViewSerialNumbers] = useState<string[]>([]);
  const [viewSerialNumbersItemName, setViewSerialNumbersItemName] =
    useState<string>("");

  // Selected items
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  // Receiving state
  const [receivingItems, setReceivingItems] = useState<ReceiptItem[]>([]);
  const [receiptDate, setReceiptDate] = useState<Date | undefined>(new Date());
  const [receiptNotes, setReceiptNotes] = useState("");
  // Supplier invoice upload state
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  // Zod validation state
  const [validationErrors, setValidationErrors] = useState<z.ZodError | null>(
    null,
  );

  // Loading state
  const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);

  // Feature limits
  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    showUpgradeModal,
    loading: limitsLoading,
  } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);

  const { subscription } = useSubscription();
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false);

  const fetchPendingReceipts = async (
    page = pendingPage,
    limit = pageSize,
    search?: string,
    isInitial = false,
  ) => {
    try {
      // Use full page loading only for initial load
      if (isInitial || isInitialLoadRef.current) {
        setLoading(true);
        setTableLoading(false);
        isInitialLoadRef.current = false;
      } else {
        // Use table loading for filtering and pagination
        setTableLoading(true);
        setLoading(false);
      }

      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("limit", limit.toString());
      if (search) {
        params.append("search", search);
      }
      if (statusFilter !== "all") {
        params.append("status", statusFilter);
      }
      const queryString = params.toString();
      const url = `/api/receiving?${queryString}`;
      const response = await api.get(url);
      const data = response.data;
      if (response.status === 200 && data?.success) {
        const transformedPOs = data.data.pendingReceipts.map((po: any) => ({
          id: po.id,
          poNumber: po.orderNumber,
          supplierId: po.supplierId,
          supplierName: po.supplier.name,
          status: po.receivingStatus,
          poStatus: po.poStatus || "draft",
          orderDate: new Date(po.orderDate).toISOString().split("T")[0],
          expectedDelivery: po.expectedDeliveryDate
            ? new Date(po.expectedDeliveryDate).toISOString().split("T")[0]
            : "",
          items: po.items.map((item: any) => ({
            id: item.id,
            itemId: item.itemId,
            itemName: item.item.name,
            supplierId: po.supplierId,
            supplierName: po.supplier.name,
            quantity: item.quantity,
            unit: item.item.unit || "units",
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            receivedQuantity: item.receivedQty || 0,
            remainingQuantity: item.quantity - (item.receivedQty || 0),
            serialNumber: item.item.serialNumber || undefined,
            itemType: item.item.category || undefined,
            specifications:
              item.specifications || item.item.specifications || undefined,
            capacity: item.item.capacity || undefined,
          })),
          subtotal: po.totalAmount * 0.85,
          tax: po.totalAmount * 0.15,
          total: po.totalAmount,
          notes: po.notes || "",
          currency: po.currency || undefined,
          createdBy: "System",
          createdAt: new Date(po.createdAt).toISOString().split("T")[0],
          lastUpdated: new Date(po.updatedAt).toISOString().split("T")[0],
          // Store first receiving ID so we don't need to re-fetch later
          existingReceivingId: po.receivings?.[0]?.id || null,
        }));
        setPurchaseOrders(transformedPOs);
        setPendingPagination(data.data.pagination);
      } else {
        toast.error(
          data?.message || data?.error || "Failed to fetch pending receipts",
        );
      }
    } catch (error) {
      console.error("Error fetching pending receipts:", error);
      toast.error("Failed to fetch pending receipts");
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };

  const fetchReceipts = async (
    page = receiptsPage,
    limit = pageSize,
    search?: string,
    isInitial = false,
  ) => {
    try {
      // Use full page loading only for initial load
      if (isInitial || isInitialLoadRef.current) {
        setLoading(true);
        setTableLoading(false);
        isInitialLoadRef.current = false;
      } else {
        // Use table loading for filtering and pagination
        setTableLoading(true);
        setLoading(false);
      }

      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("limit", limit.toString());
      if (search) {
        params.append("search", search);
      }
      const queryString = params.toString();
      const url = `/api/receipts?${queryString}`;
      const response = await api.get(url);
      const data = response.data;
      if (response.status === 200 && data?.success) {
        const transformedReceipts = data.data.receipts.map((receipt: any) => ({
          id: receipt.id,
          receiptNumber: receipt.receivingNumber,
          poId: receipt.purchaseOrder.id,
          poNumber: receipt.purchaseOrder.orderNumber,
          supplierId: receipt.purchaseOrder.supplierId,
          supplierName: receipt.purchaseOrder.supplier.name,
          receiptDate: new Date(receipt.receivedDate)
            .toISOString()
            .split("T")[0],
          receivedBy: "System User",
          invoiceUrl: receipt.invoiceUrl || undefined,
          items: receipt.items.map((item: any) => {
            // Find the corresponding purchase order item to get the ordered quantity
            const poItem = receipt.purchaseOrder.items.find(
              (poItem: any) => poItem.itemId === item.inventoryItemId,
            );
            return {
              id: item.id,
              itemId: item.inventoryItemId,
              itemName: item.inventoryItem.name,
              orderedQuantity: poItem ? poItem.quantity : 0,
              receivedQuantity: item.quantityReceived,
              unit: poItem?.item?.unit || item.inventoryItem.unit || "units",
              unitPrice: Number(poItem?.unitPrice) || 0,
              notes: item.notes || "",
              serialNumber: item.inventoryItem.serialNumber || undefined,
              serialNumbers: item.serialNumbers || [],
              itemType: item.inventoryItem.category || undefined,
              specifications:
                poItem?.specifications ||
                item.inventoryItem.specifications ||
                undefined,
            };
          }),
          notes: receipt.notes || "",
          createdAt: new Date(receipt.createdAt).toISOString().split("T")[0],
          poTaxRate: receipt.purchaseOrder.taxRate ? Number(receipt.purchaseOrder.taxRate) : null,
          poTaxAmount: receipt.purchaseOrder.taxAmount ? Number(receipt.purchaseOrder.taxAmount) : null,
        }));
        // Exclude receipts where all item quantities are zero
        const nonZeroReceipts = transformedReceipts.filter(
          (r: any) =>
            r.items.some((it: any) => (it.receivedQuantity || 0) > 0) as any,
        );
        setReceipts(nonZeroReceipts);
        setReceiptsPagination(data.data.pagination);
      } else {
        toast.error(data?.message || data?.error || "Failed to fetch receipts");
      }
    } catch (error) {
      console.error("Error fetching receipts:", error);
      toast.error("Failed to fetch receipts");
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchPendingReceipts(1, pageSize, undefined, true),
        fetchReceipts(1, pageSize, undefined, true),
      ]);
    };
    loadData();
  }, []);

  // Load pending receipts when filters change (reset to page 1)
  useEffect(() => {
    if (activeTab === "pending") {
      if (isInitialLoadRef.current) return;
      pendingFilterRef.current = true;
      setPendingPage(1);
      fetchPendingReceipts(1, pageSize, debouncedSearch, false);
      // If already on page 1, setPendingPage(1) won't trigger the pagination useEffect,
      // so the ref would never reset — reset it here directly
      if (pendingPage === 1) pendingFilterRef.current = false;
    }
  }, [debouncedSearch, statusFilter, activeTab]);

  // Load receipts when filters change (reset to page 1)
  useEffect(() => {
    if (activeTab === "receipts") {
      if (isInitialLoadRef.current) return;
      receiptsFilterRef.current = true;
      setReceiptsPage(1);
      fetchReceipts(1, pageSize, debouncedSearch, false);
      // If already on page 1, setReceiptsPage(1) won't trigger the pagination useEffect,
      // so the ref would never reset — reset it here directly
      if (receiptsPage === 1) receiptsFilterRef.current = false;
    }
  }, [debouncedSearch, activeTab]);

  // Handle pending pagination changes separately
  useEffect(() => {
    if (
      activeTab === "pending" &&
      !isInitialLoadRef.current &&
      pendingPage > 0 &&
      !pendingFilterRef.current
    ) {
      fetchPendingReceipts(pendingPage, pageSize, debouncedSearch, false);
    }
    pendingFilterRef.current = false;
  }, [pendingPage]);

  // Handle receipts pagination changes separately
  useEffect(() => {
    if (
      activeTab === "receipts" &&
      !isInitialLoadRef.current &&
      receiptsPage > 0 &&
      !receiptsFilterRef.current
    ) {
      fetchReceipts(receiptsPage, pageSize, debouncedSearch, false);
    }
    receiptsFilterRef.current = false;
  }, [receiptsPage]);

  // Update selectedPO when purchaseOrders data changes
  useEffect(() => {
    if (selectedPO) {
      const updatedPO = purchaseOrders.find((p) => p.id === selectedPO.id);
      if (updatedPO) {
        setSelectedPO(updatedPO);
      }
    }
  }, [purchaseOrders, selectedPO]);

  // Sorting functions
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Filter and sort receipts
  const filteredAndSortedReceipts = React.useMemo(() => {
    // Search is now handled by the API, so we just use receipts directly
    const filtered = receipts;

    // Then apply sorting if sortField is set
    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let aValue: any = a[sortField as keyof typeof a];
      let bValue: any = b[sortField as keyof typeof b];

      // Handle different data types
      if (sortField === "receiptDate" || sortField === "createdAt") {
        aValue = aValue ? new Date(aValue).getTime() : 0;
        bValue = bValue ? new Date(bValue).getTime() : 0;
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase();
        bValue = (bValue || "").toString().toLowerCase();
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [receipts, sortField, sortDirection]);

  const filteredPendingPOs = React.useMemo(() => {
    const filtered = purchaseOrders.filter((po) => {
      // API already returns only POs eligible for receiving (sent/partially_received)
      // Client-side status filter matches against actual PO status
      const matchesStatus =
        statusFilter === "all" || po.poStatus === statusFilter;
      return matchesStatus;
    });

    // Apply sorting if sortField is set
    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let aValue: any = a[sortField as keyof typeof a];
      let bValue: any = b[sortField as keyof typeof b];

      // Handle different data types
      if (
        sortField === "orderDate" ||
        sortField === "expectedDelivery" ||
        sortField === "createdAt"
      ) {
        aValue = aValue ? new Date(aValue).getTime() : 0;
        bValue = bValue ? new Date(bValue).getTime() : 0;
      } else if (sortField === "supplier") {
        aValue = a.supplierName || "";
        bValue = b.supplierName || "";
      } else {
        // String fields
        aValue = (aValue || "").toString().toLowerCase();
        bValue = (bValue || "").toString().toLowerCase();
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [purchaseOrders, statusFilter, debouncedSearch, sortField, sortDirection]);

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      draft: "bg-gray-100 text-gray-800",
      sent: "bg-blue-100 text-blue-800",
      partially_received: "bg-orange-100 text-orange-800",
      pending_receipt: "bg-yellow-100 text-yellow-800",
      received: "bg-green-100 text-green-800",
      delivered: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    };

    const labels: Record<string, string> = {
      draft: "Draft",
      sent: "Sent",
      partially_received: "Partially Delivered",
      pending_receipt: "Pending",
      received: "Fully Delivered",
      delivered: "Delivered",
      cancelled: "Cancelled",
    };

    return (
      <Badge
        variant="outline"
        className={colors[status] || "bg-gray-100 text-gray-800"}
      >
        {labels[status] || status}
      </Badge>
    );
  };

  const handleReceiveItems = async (po: PurchaseOrder) => {
    // Check for subscription expiry first
    if (!subscription?.isActive) {
      setIsPlanWarningOpen(true);
      return;
    }

    if (!(await canCreate(FeatureModule.RECEIVING))) {
      setShowUpgradeModalState(true);
      return;
    }

    // Find the most up-to-date PO data from the current purchaseOrders array
    const updatedPO = purchaseOrders.find((p) => p.id === po.id) || po;
    setSelectedPO(updatedPO);

    const items: ReceiptItem[] = updatedPO.items
      .filter((item) => item.remainingQuantity > 0)
      .map((item) => ({
        id: item.id,
        itemId: item.itemId,
        itemName: item.itemName,
        orderedQuantity: item.quantity,
        receivedQuantity: 0,
        unit: item.unit,
        unitPrice: item.unitPrice,
        notes: "",
        serialNumber: item.serialNumber,
        serialNumbers: [],
        itemType: item.itemType,
        capacity: item.capacity,
      }));

    setReceivingItems(items);
    setReceiptDate(new Date());
    setReceiptNotes("");
    setInvoiceFile(null);
    setInvoiceError(null);
    setValidationErrors(null); // Clear validation errors
    setIsReceiveDialogOpen(true);
  };

  // Zod validation functions
  const validateForm = () => {
    if (!selectedPO) return false;

    try {
      const receiptDateStr = receiptDate
        ? receiptDate.getFullYear()+"-"+String(receiptDate.getMonth()+1).padStart(2,"0")+"-"+String(receiptDate.getDate()).padStart(2,"0")
        : "";
      const formData = {
        poId: selectedPO.id,
        receiptDate: receiptDateStr,
        notes: receiptNotes,
        items: receivingItems.map((item) => ({
          itemId: item.id,
          receivedQuantity: item.receivedQuantity,
          notes: item.notes || "",
        })),
      };

      console.log("Validating form data:", formData);
      console.log("Receipt date:", receiptDateStr);
      console.log("Receipt date as Date:", receiptDate);
      console.log("Today:", new Date());
      console.log(
        "Is receipt date <= today?",
        receiptDate ? receiptDate <= new Date() : false,
      );

      // First validate with Zod schema
      createReceiptSchema.parse(formData);

      // Additional validation: Check if receivedQuantity exceeds remainingQuantity
      const validationIssues: z.ZodIssue[] = [];

      receivingItems.forEach((item, index) => {
        if (item.receivedQuantity > 0) {
          const poItem = selectedPO.items.find(
            (poItem) => poItem.id === item.id,
          );
          if (poItem) {
            const previouslyReceived = poItem.receivedQuantity || 0;
            const currentlyReceiving = item.receivedQuantity || 0;
            const totalAfterReceiving = previouslyReceived + currentlyReceiving;
            const remainingQuantity =
              poItem.remainingQuantity ||
              item.orderedQuantity - previouslyReceived;

            // Check if receiving quantity exceeds remaining
            if (item.receivedQuantity > remainingQuantity) {
              validationIssues.push({
                code: z.ZodIssueCode.custom,
                path: ["items", index, "receivedQuantity"],
                message: `Receiving quantity (${item.receivedQuantity}) cannot exceed remaining quantity (${remainingQuantity})`,
              });
            }
          }
        }
      });

      // If there are custom validation errors, create a ZodError
      if (validationIssues.length > 0) {
        const customError = new z.ZodError(validationIssues);
        setValidationErrors(customError);
        console.log("Validation errors:", validationIssues);
        return false;
      }

      setValidationErrors(null);
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        setValidationErrors(error);
        console.log("Validation errors:", error.issues);
      }
      return false;
    }
  };

  // Helper function to get field error from Zod errors
  const getFieldError = (fieldPath: string) => {
    if (!validationErrors) return undefined;
    return validationErrors.issues.find(
      (issue) => issue.path.join(".") === fieldPath,
    )?.message;
  };

  // Helper function to get item error by item ID
  const getItemError = (itemId: string, field: string) => {
    if (!validationErrors) return undefined;
    const itemIndex = receivingItems.findIndex((item) => item.id === itemId);
    return validationErrors.issues.find(
      (issue) =>
        issue.path.length === 3 &&
        issue.path[0] === "items" &&
        issue.path[1] === itemIndex &&
        issue.path[2] === field,
    )?.message;
  };

  const handleUpdateReceivedQuantity = (
    itemId: string,
    value: string | number,
  ) => {
    // Handle empty string - set to 0 (will display as empty due to value prop logic)
    if (value === "" || value === null || value === undefined) {
      setReceivingItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, receivedQuantity: 0 } : item,
        ),
      );
      return;
    }
    // Convert to number and ensure non-negative
    const numValue = typeof value === "string" ? parseFloat(value) : value;
    if (isNaN(numValue)) {
      return; // Don't update if invalid number, keep current value
    }
    setReceivingItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, receivedQuantity: Math.max(0, numValue) }
          : item,
      ),
    );
  };

  const handleUpdateItemNotes = (itemId: string, notes: string) => {
    setReceivingItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, notes } : item)),
    );
  };

  const handleOpenSerialNumberModal = (item: ReceiptItem) => {
    if (item.receivedQuantity <= 0) {
      toast.error("Please enter a received quantity first");
      return;
    }

    // Calculate remaining quantity for this item
    const poItem = selectedPO?.items.find((poItem) => poItem.id === item.id);
    const previouslyReceived = poItem?.receivedQuantity || 0;
    const originalRemaining =
      poItem?.remainingQuantity || item.orderedQuantity - previouslyReceived;
    const remainingQty = Math.max(0, originalRemaining);

    // Use the minimum of receivedQuantity and remaining quantity
    const maxSerialNumbers = Math.min(item.receivedQuantity, remainingQty);

    if (maxSerialNumbers <= 0) {
      toast.error("Cannot add serial numbers: no remaining quantity available");
      return;
    }

    // Warn if receiving quantity exceeds remaining
    if (item.receivedQuantity > remainingQty) {
      toast.warning(
        `Receiving quantity (${item.receivedQuantity}) exceeds remaining (${remainingQty}). Serial numbers will be limited to remaining quantity.`,
      );
    }

    setSelectedItemForSerialNumbers(item);
    setSelectedItemRemainingQty(remainingQty);

    // Initialize with existing serial numbers or empty array based on maxSerialNumbers
    const existingSerialNumbers = item.serialNumbers || [];
    // Fill array to match maxSerialNumbers, using existing values or empty strings
    const initialInputs = Array.from(
      { length: maxSerialNumbers },
      (_, i) => existingSerialNumbers[i] || "",
    );
    setSerialNumberInputs(initialInputs);
    setSerialNumberErrors({});
    setIsSerialNumberDialogOpen(true);
  };

  const handleCloseSerialNumberModal = () => {
    setIsSerialNumberDialogOpen(false);
    setSelectedItemForSerialNumbers(null);
    setSelectedItemRemainingQty(0);
    setSerialNumberInputs([]);
    setSerialNumberErrors({});
  };

  const handleSerialNumberChange = (index: number, value: string) => {
    const newInputs = [...serialNumberInputs];
    newInputs[index] = value.trim();
    setSerialNumberInputs(newInputs);

    // Clear error for this field when user types
    const newErrors = { ...serialNumberErrors };
    delete newErrors[index];
    setSerialNumberErrors(newErrors);

    // Validate uniqueness in real-time
    validateSerialNumberUniqueness(newInputs, index);
  };

  const validateSerialNumberUniqueness = (
    inputs: string[],
    currentIndex: number,
  ) => {
    const errors: Record<number, string> = {};
    const currentValue = inputs[currentIndex].trim();
    const currentValueLower = currentValue.toLowerCase();

    if (!currentValue) {
      return; // Empty is allowed, will be validated on save
    }

    // Check for duplicates within this item's serial numbers (case-insensitive)
    inputs.forEach((value, index) => {
      const trimmedValue = value.trim();
      if (
        trimmedValue &&
        index !== currentIndex &&
        trimmedValue.toLowerCase() === currentValueLower
      ) {
        errors[index] = "Duplicate serial number";
        if (!errors[currentIndex]) {
          errors[currentIndex] = "Duplicate serial number";
        }
      }
    });

    // Check for duplicates across all items in receivingItems (case-insensitive)
    receivingItems.forEach((item) => {
      if (item.id === selectedItemForSerialNumbers?.id) return; // Skip current item

      const itemSerialNumbers = item.serialNumbers || [];
      const isDuplicate = itemSerialNumbers.some(
        (sn) => sn.toLowerCase() === currentValueLower,
      );
      if (isDuplicate) {
        errors[currentIndex] = "Serial number already exists in another item";
      }
    });

    setSerialNumberErrors(errors);
  };

  const handleAddSerialNumberField = () => {
    setSerialNumberInputs([...serialNumberInputs, ""]);
  };

  const handleRemoveSerialNumberField = (index: number) => {
    if (serialNumberInputs.length > 1) {
      const newInputs = serialNumberInputs.filter((_, i) => i !== index);
      setSerialNumberInputs(newInputs);

      // Clear errors for removed field
      const newErrors = { ...serialNumberErrors };
      delete newErrors[index];
      // Adjust error indices
      const adjustedErrors: Record<number, string> = {};
      Object.keys(newErrors).forEach((key) => {
        const keyNum = Number(key);
        if (keyNum > index) {
          adjustedErrors[keyNum - 1] = newErrors[keyNum];
        } else if (keyNum < index) {
          adjustedErrors[keyNum] = newErrors[keyNum];
        }
      });
      setSerialNumberErrors(adjustedErrors);
    }
  };

  const handleSaveSerialNumbers = () => {
    if (!selectedItemForSerialNumbers) return;

    // Calculate the maximum allowed serial numbers based on remaining quantity
    const maxSerialNumbers = Math.min(
      selectedItemForSerialNumbers.receivedQuantity,
      selectedItemRemainingQty,
    );

    // Validate that number of serial numbers matches the allowed quantity (min of received and remaining)
    if (serialNumberInputs.length !== maxSerialNumbers) {
      toast.error(
        `Number of serial numbers must match the allowed quantity (${maxSerialNumbers}) based on remaining quantity`,
      );
      return;
    }

    // Validate all serial numbers are filled and unique
    const errors: Record<number, string> = {};
    const filledSerialNumbers: string[] = [];
    const filledSerialNumbersLower: string[] = []; // For case-insensitive comparison

    serialNumberInputs.forEach((value, index) => {
      const trimmedValue = value.trim();
      const trimmedValueLower = trimmedValue.toLowerCase();

      if (!trimmedValue) {
        errors[index] = "Serial number is required";
        return;
      }

      // Check for duplicates within this item (case-insensitive)
      if (filledSerialNumbersLower.includes(trimmedValueLower)) {
        errors[index] = "Duplicate serial number";
        return;
      }

      // Check for duplicates across all items (case-insensitive)
      const isDuplicate = receivingItems.some((item) => {
        if (item.id === selectedItemForSerialNumbers.id) return false;
        const itemSerialNumbers = item.serialNumbers || [];
        return itemSerialNumbers.some(
          (sn) => sn.toLowerCase() === trimmedValueLower,
        );
      });

      if (isDuplicate) {
        errors[index] = "Serial number already exists in another item";
        return;
      }

      filledSerialNumbers.push(trimmedValue);
      filledSerialNumbersLower.push(trimmedValueLower);
    });

    if (Object.keys(errors).length > 0) {
      setSerialNumberErrors(errors);
      toast.error("Please fix validation errors");
      return;
    }

    // Save serial numbers to the item
    setReceivingItems((prev) =>
      prev.map((item) =>
        item.id === selectedItemForSerialNumbers.id
          ? { ...item, serialNumbers: filledSerialNumbers }
          : item,
      ),
    );

    toast.success("Serial numbers saved successfully");
    handleCloseSerialNumberModal();
  };

  const handleProcessReceipt = async () => {
    if (!selectedPO) return;

    // Validate form before processing
    if (!validateForm()) {
      // Show error message - specific errors will be displayed in the UI
      toast.error(
        "Please fix validation errors before submitting. Check that receiving quantities do not exceed remaining quantities.",
      );
      return;
    }

    setIsProcessingReceipt(true);
    const itemsToReceive = receivingItems.filter(
      (item) => item.receivedQuantity > 0,
    );

    try {
      const existingReceivingId = (selectedPO as any).existingReceivingId as
        | string
        | null;

      if (existingReceivingId) {
        // PO already has a receiving record — update it via multipart (supports invoice upload)
        const formData = new FormData();
        // Include ALL PO items (not just ones receiving now) so previously received
        // quantities are preserved when the update route deletes+recreates receivingItems.
        const itemsPayload = selectedPO.items.map((poItem) => {
          const receivingItem = receivingItems.find((ri) => ri.id === poItem.id);
          const previouslyReceived = poItem.receivedQuantity || 0;
          const currentlyReceiving = receivingItem?.receivedQuantity || 0;
          const totalCumulativeQuantity = previouslyReceived + currentlyReceiving;
          return {
            inventoryItemId: poItem.itemId,
            quantityReceived: totalCumulativeQuantity,
            condition: "good",
            notes: receivingItem?.notes || "",
            serialNumbers: receivingItem?.serialNumbers || [],
            unitPrice: poItem.unitPrice ? Number(poItem.unitPrice) : undefined,
          };
        });
        formData.append("items", JSON.stringify(itemsPayload));
        formData.append("notes", receiptNotes || "");
        if (invoiceFile) formData.append("invoice", invoiceFile);

        const updateResponse = await api.post(
          `/api/receiving/${existingReceivingId}/update`,
          formData,
        );
        if (updateResponse.status !== 200 || !updateResponse.data?.success) {
          throw new Error(
            updateResponse.data?.error || "Failed to update receiving record",
          );
        }
      } else {
        // New PO — create a fresh receiving record
        const now = new Date();
        const rand = () =>
          String(Math.floor(Math.random() * 999999)).padStart(6, "0");
        const receivingNumber = `REC-${now.getFullYear()}-${rand()}-${String(now.getMilliseconds()).padStart(3, "0")}`;

        const payload = {
          purchaseOrderId: selectedPO.id,
          receivingNumber,
          receivedDate: receiptDate ? receiptDate.getFullYear()+"-"+String(receiptDate.getMonth()+1).padStart(2,"0")+"-"+String(receiptDate.getDate()).padStart(2,"0") : new Date().toISOString().split("T")[0],
          notes: receiptNotes || undefined,
          items: itemsToReceive.map((item) => {
            const poItem = selectedPO?.items.find(
              (poItem) => poItem.id === item.id,
            );
            return {
              inventoryItemId: item.itemId,
              quantityReceived: item.receivedQuantity,
              condition: "good" as const,
              notes: item.notes || undefined,
              serialNumbers: (item.serialNumbers || []).filter((s: string) =>
                s.trim(),
              ),
              unitPrice: poItem?.unitPrice
                ? Number(poItem.unitPrice)
                : undefined,
            };
          }),
        };

        const createResponse = await api.post("/api/receiving", payload);
        if (createResponse.status !== 200 || !createResponse.data?.success) {
          throw new Error(
            createResponse.data?.error || "Failed to create receiving record",
          );
        }
      }

      toast.success("Items received successfully");
      await fetchPendingReceipts(pendingPage, pageSize, debouncedSearch, false);
      await fetchReceipts(receiptsPage, pageSize, debouncedSearch, false);
      setIsReceiveDialogOpen(false);
      setSelectedPO(null);
      setReceivingItems([]);
      setReceiptNotes("");
      setInvoiceFile(null);
      setInvoiceError(null);
    } catch (error: any) {
      console.error("Error processing receipt:", error);
      const errorMessage =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.userMessage ||
        error?.message ||
        "Failed to process receipt";
      toast.error(errorMessage);
    } finally {
      setIsProcessingReceipt(false);
    }
  };

  const handleViewReceipt = (receipt: Receipt) => {
    setSelectedReceipt(receipt);
    setIsViewReceiptDialogOpen(true);
  };

  const handleDownloadReceipt = async (receipt: Receipt) => {
    setDownloadingReceiptId(receipt.id);
    try {
      // Fetch company info for letterhead
      let company: any = null;
      try {
        const res = await api.get("/api/company", { suppressErrorToast: true } as any);
        if (res.data?.success) company = res.data.company;
      } catch {}

      const { default: jsPDF } = await import("jspdf");

      // ── colour palette — colorful theme ──────────────────────────────────────
      const PRIMARY   = [30,  90, 160]  as const;  // deep blue  (header bg, accents)
      const PRIMARY_L = [235, 244, 255] as const;  // light blue (alt rows, sub-header)
      const ACCENT    = [0,  148, 133]  as const;  // teal       (summary row bg text)
      const ACCENT_BG = [220, 247, 244] as const;  // light teal (summary row bg)
      const BLACK     = [20,  20,  20]  as const;
      const DGRAY     = [55,  55,  55]  as const;
      const MGRAY     = [120, 120, 120] as const;
      const LGRAY     = [200, 210, 220] as const;
      const WHITE     = [255, 255, 255] as const;

      // Currency helpers
      const currCode  = company?.currency || preferences?.currency || "INR";
      const currSymbols: Record<string, string> = {
        INR: "Rs.", USD: "$", EUR: "EUR ", GBP: "GBP ", AED: "AED ", SGD: "S$", AUD: "A$",
      };
      const sym = currSymbols[currCode] || currCode + " ";
      const fmtAmt = (n: number) =>
        sym + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      const PW = 210, PH = 297, M = 14, CW = PW - 2 * M;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });


      // Load logo
      let logoBase64: string | null = null;
      if (company?.logoUrl) {
        try {
          const abs = company.logoUrl.startsWith("http")
            ? company.logoUrl
            : `${window.location.origin}${company.logoUrl.startsWith("/") ? "" : "/"}${company.logoUrl}`;
          const r = await fetch(abs);
          if (r.ok) {
            const blob = await r.blob();
            logoBase64 = await new Promise<string>((resolve) => {
              const fr = new FileReader();
              fr.onloadend = () => resolve(fr.result as string);
              fr.readAsDataURL(blob);
            });
          }
        } catch {}
      }
      const imgFmt = (b: string) =>
        b.includes("data:image/jpeg") || b.includes("data:image/jpg") ? "JPEG" : "PNG";

      let y = M;

      // ── LETTERHEAD ────────────────────────────────────────────────────────────
      const LOGO_BOX_W = 22, LOGO_BOX_H = 22;
      const textX = M;

      // Company name in PRIMARY blue (left side)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...PRIMARY);
      doc.text(company?.name || "Your Company", textX, y + 7);

      doc.setFontSize(8);
      let detY = y + 13;

      const addrParts = [company?.address, company?.city, company?.state, company?.zipCode].filter(Boolean);
      if (addrParts.length) {
        doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY);
        doc.text("HO :", textX, detY);
        doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY);
        doc.text(addrParts.join(", "), textX + 10, detY);
        detY += 4.5;
      }
      if (company?.phone || company?.email) {
        let cx = textX;
        if (company?.phone) {
          doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY);
          doc.text("P :", cx, detY);
          doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY);
          doc.text(company.phone, cx + 7, detY);
          cx += 7 + doc.getTextWidth(company.phone) + 6;
        }
        if (company?.email) {
          doc.setFont("helvetica", "bold"); doc.setTextColor(...DGRAY);
          doc.text("E :", cx, detY);
          doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY);
          doc.text(company.email, cx + 7, detY);
        }
        detY += 4.5;
      }
      if (company?.website) {
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MGRAY);
        doc.text(company.website, textX, detY);
        detY += 4.5;
      }

      // Logo on the right side
      if (logoBase64) {
        try {
          const dims = await new Promise<{ w: number; h: number }>((resolve) => {
            const img = new Image();
            img.onload  = () => resolve({ w: img.naturalWidth || 100, h: img.naturalHeight || 100 });
            img.onerror = () => resolve({ w: 100, h: 100 });
            img.src = logoBase64!;
          });
          const ratio = dims.w / dims.h;
          let lw = LOGO_BOX_W, lh = lw / ratio;
          if (lh > LOGO_BOX_H) { lh = LOGO_BOX_H; lw = lh * ratio; }
          doc.addImage(logoBase64, imgFmt(logoBase64), PW - M - lw, y, lw, lh);
        } catch { /* logo failed, skip */ }
      }

      y = Math.max(y + LOGO_BOX_H, detY) + 2;

      // Colored accent divider line (PRIMARY blue)
      doc.setDrawColor(...PRIMARY);
      doc.setLineWidth(0.8);
      doc.line(M, y, PW - M, y);
      y += 7;

      // ── REF / DATE ROW ────────────────────────────────────────────────────────
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...DGRAY);
      doc.text(`Ref: ${receipt.receiptNumber}`, M, y);
      doc.text(formatDate(receipt.receiptDate), PW - M, y, { align: "right" });
      y += 8;

      // ── TO / SUB ─────────────────────────────────────────────────────────────
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...BLACK);
      doc.text("To,", M, y);
      y += 5;
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BLACK);
      doc.text(receipt.supplierName, M, y);
      y += 5;
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...DGRAY);
      doc.text(`PO Reference: ${receipt.poNumber}`, M, y);
      y += 8;

      // Subject line
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...BLACK);
      const totalReceived = receipt.items.reduce((s, i) => s + i.receivedQuantity, 0);
      doc.text(
        `Sub: Goods Receipt Note for ${totalReceived} unit(s) received against ${receipt.poNumber} from ${receipt.supplierName}.`,
        M, y, { maxWidth: CW },
      );
      y += 10;

      // ── ITEMS TABLE ───────────────────────────────────────────────────────────
      // Columns: S.No | Particulars | Unit | Rate | Ord.Qty | Rec.Qty | Amount | Notes
      const RH = 8;
      const cW = [9, 48, 12, 22, 16, 16, 24, CW - 9 - 48 - 12 - 22 - 16 - 16 - 24];
      const cX: number[] = [];
      cW.forEach((w, i) => cX.push(i === 0 ? M : cX[i - 1] + cW[i - 1]));
      const heads = ["S.No", "Particulars", "Unit", "Rate", "Ord.Qty", "Rec.Qty", "Amount", "Notes"];
      // right-align numeric column indices
      const rightCols = new Set([3, 4, 5, 6]);

      // Table header — PRIMARY blue background
      doc.setFillColor(...PRIMARY);
      doc.rect(M, y, CW, RH, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...WHITE);
      heads.forEach((h, i) => {
        if (rightCols.has(i)) {
          doc.text(h, cX[i] + cW[i] - 2, y + 5.2, { align: "right" });
        } else {
          doc.text(h, cX[i] + 2, y + 5.2);
        }
      });
      y += RH;

      // Table rows
      receipt.items.forEach((item, idx) => {
        if (y > PH - 55) { doc.addPage(); y = M; }

        const serialInfo =
          item.serialNumbers && item.serialNumbers.length > 0
            ? item.serialNumbers.join(", ")
            : item.serialNumber || "";
        const particulars = item.itemName + (serialInfo ? `\nS/N: ${serialInfo}` : "");
        const nameLines  = doc.splitTextToSize(particulars, cW[1] - 4);
        const notesLines = doc.splitTextToSize(item.notes || "-", cW[7] - 3);
        const rowH = Math.max(nameLines.length, notesLines.length) * 4.5 + 4;

        // Alternating row: PRIMARY_L (light blue)
        if (idx % 2 !== 0) {
          doc.setFillColor(...PRIMARY_L);
          doc.rect(M, y, CW, rowH, "F");
        }

        doc.setDrawColor(...LGRAY); doc.setLineWidth(0.2);
        doc.line(M, y + rowH, M + CW, y + rowH);

        const ty = y + 4.5;
        const amount = item.unitPrice * item.receivedQuantity;

        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...BLACK);
        doc.text(String(idx + 1),          cX[0] + 2,          ty);
        doc.text(nameLines,                cX[1] + 2,          ty);
        doc.text(item.unit || "-",         cX[2] + 2,          ty);

        // Rate in PRIMARY blue
        doc.setTextColor(...PRIMARY);
        doc.text(
          item.unitPrice > 0 ? fmtAmt(item.unitPrice) : "-",
          cX[3] + cW[3] - 2, ty, { align: "right" },
        );

        doc.setTextColor(...DGRAY);
        doc.text(String(item.orderedQuantity),  cX[4] + cW[4] - 2, ty, { align: "right" });

        // Received qty bold in ACCENT teal
        doc.setFont("helvetica", "bold"); doc.setTextColor(...ACCENT);
        doc.text(String(item.receivedQuantity), cX[5] + cW[5] - 2, ty, { align: "right" });

        // Amount bold in BLACK
        doc.setTextColor(...BLACK);
        doc.text(
          amount > 0 ? fmtAmt(amount) : "-",
          cX[6] + cW[6] - 2, ty, { align: "right" },
        );

        doc.setFont("helvetica", "normal"); doc.setTextColor(...MGRAY);
        doc.text(notesLines, cX[7] + 2, ty);

        y += rowH;
      });

      // Bottom border of table (PRIMARY blue)
      doc.setDrawColor(...PRIMARY); doc.setLineWidth(0.5);
      doc.line(M, y, M + CW, y);
      y += 5;

      // ── TOTALS SUMMARY ────────────────────────────────────────────────────────
      const totalReceivedUnits = receipt.items.reduce((s, i) => s + i.receivedQuantity, 0);
      const totalOrderedUnits  = receipt.items.reduce((s, i) => s + i.orderedQuantity, 0);
      const subtotal           = receipt.items.reduce((s, i) => s + i.unitPrice * i.receivedQuantity, 0);
      const hasAnyPrice        = receipt.items.some((i) => i.unitPrice > 0);
      const poTaxRate          = (receipt as any).poTaxRate || 0;
      const poTaxAmount        = (receipt as any).poTaxAmount || 0;
      const grandTotal         = subtotal + poTaxAmount;

      // Summary box with ACCENT_BG
      doc.setFillColor(...ACCENT_BG);
      doc.rect(M, y, CW, 10, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9);

      doc.setTextColor(...ACCENT);
      doc.text("Total Items Received", M + 4, y + 7);

      doc.setTextColor(...BLACK);
      doc.text(`${totalReceivedUnits} / ${totalOrderedUnits} units`, PW - M - (hasAnyPrice ? 52 : 4), y + 7, { align: "right" });

      if (hasAnyPrice) {
        doc.setTextColor(...PRIMARY);
        doc.text(`Net Total: ${fmtAmt(grandTotal)}`, PW - M - 4, y + 7, { align: "right" });
      }
      y += 15;

      // GST breakdown (only when GST applies)
      if (hasAnyPrice && poTaxAmount > 0) {
        const rightEdge = PW - M;
        const labelX = rightEdge - 60;

        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...DGRAY);
        doc.text("Subtotal", labelX, y + 5, { align: "left" });
        doc.text(fmtAmt(subtotal), rightEdge - 4, y + 5, { align: "right" });
        y += 7;

        doc.text(`GST (${poTaxRate}%)`, labelX, y + 5, { align: "left" });
        doc.text(fmtAmt(poTaxAmount), rightEdge - 4, y + 5, { align: "right" });
        y += 7;

        doc.setDrawColor(...PRIMARY); doc.setLineWidth(0.3);
        doc.line(labelX, y + 1, rightEdge - 4, y + 1);
        y += 3;

        doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...PRIMARY);
        doc.text("Grand Total", labelX, y + 5, { align: "left" });
        doc.text(fmtAmt(grandTotal), rightEdge - 4, y + 5, { align: "right" });
        y += 12;
      }

      // ── NOTES ─────────────────────────────────────────────────────────────────
      const cleanedNotes = receipt.notes?.replace(/\s*-?\s*Status:\s*Pending Receipt/gi, "").trim() || ""
      if (cleanedNotes) {
        // Light blue bg for notes block
        const noteLines = doc.splitTextToSize(cleanedNotes, CW - 8);
        const noteBoxH = noteLines.length * 4.5 + 10;
        doc.setFillColor(...PRIMARY_L);
        doc.rect(M, y, CW, noteBoxH, "F");
        doc.setDrawColor(...PRIMARY); doc.setLineWidth(0.4);
        doc.line(M, y, M, y + noteBoxH);           // left accent bar
        doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...PRIMARY);
        doc.text("Notes:", M + 4, y + 6);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DGRAY);
        doc.text(noteLines, M + 4, y + 11);
        y += noteBoxH + 6;
      }

      // ── FOOTER ────────────────────────────────────────────────────────────────
      // Full-width PRIMARY blue footer bar
      doc.setFillColor(...PRIMARY);
      doc.rect(0, PH - 18, PW, 18, "F");

      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...WHITE);
      const footerAddr = [company?.address, company?.city, company?.state, company?.zipCode]
        .filter(Boolean).join(", ");
      if (footerAddr) {
        const label = "Reg. Office : ";
        const lw2 = doc.getTextWidth(label);
        const cx2 = PW / 2 - (lw2 + doc.getTextWidth(footerAddr)) / 2;
        doc.setFont("helvetica", "bold");
        doc.text(label, cx2, PH - 10);
        doc.setFont("helvetica", "normal");
        doc.text(footerAddr, cx2 + lw2, PH - 10);
      } else {
        doc.text(`Generated: ${formatDate(new Date().toISOString())}`, PW / 2, PH - 10, { align: "center" });
      }

      doc.save(`${receipt.receiptNumber}.pdf`);
      toast.success("Receipt downloaded");
    } catch {
      toast.error("Failed to generate receipt PDF");
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  const handleViewPO = (po: PurchaseOrder) => {
    setSelectedPO(po);
    setIsViewPODialogOpen(true);
  };

  const openSupplierDetail = async (supplierId: string) => {
    if (!supplierId) return;
    setSupplierDetail({ open: true, loading: true, error: null, data: null });
    try {
      const res: any = await api.get(`/api/suppliers/${supplierId}`);
      const data = res?.data;
      if (data?.success && data?.data) {
        setSupplierDetail({ open: true, loading: false, error: null, data: data.data });
      } else {
        setSupplierDetail({
          open: true,
          loading: false,
          error: data?.error || "Failed to load supplier",
          data: null,
        });
      }
    } catch (error: any) {
      setSupplierDetail({
        open: true,
        loading: false,
        error: error?.response?.data?.error || "Failed to load supplier",
        data: null,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Delivery</h1>
            <PageInfoTooltip pageKey="receiving" />
          </div>
          <p className="text-muted-foreground">
            Receive items against purchase orders and track inventory
            transactions.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 mb-6">
        <Button
          variant={activeTab === "pending" ? "default" : "outline"}
          onClick={() => {
            (setSearchTerm(""), setActiveTab("pending"));
          }}
          className="flex items-center gap-2"
        >
          <Package className="h-4 w-4" />
          Pending Receipts ({filteredPendingPOs.length})
        </Button>
        <Button
          variant={activeTab === "receipts" ? "default" : "outline"}
          onClick={() => {
            (setSearchTerm(""), setActiveTab("receipts"));
          }}
          className="flex items-center gap-2"
        >
          <ClipboardCheck className="h-4 w-4" />
          Receipt History ({receipts.length})
        </Button>
      </div>

      {activeTab === "pending" && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Receipts</CardTitle>
            <CardDescription>
              Purchase orders ready for receiving or partially received
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by PO number or supplier..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-48 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="all">All Status</option>
                  <option value="sent">Sent</option>
                  <option value="partially_received">
                    Partially Delivered
                  </option>
                </select>
                {(searchTerm || statusFilter !== "all") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                      setPendingPage(1);
                    }}
                    className="flex items-center gap-2"
                  >
                    <X className="h-4 w-4" />
                    Clear Filter
                  </Button>
                )}
              </div>
            </div>

            <div className="rounded-md border relative">
              {(tableLoading || loading) && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    <p className="text-sm text-muted-foreground">Loading...</p>
                  </div>
                </div>
              )}
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("orderNumber")}
                    >
                      <div className="flex items-center gap-2">
                        PO Details
                        {sortField === "orderNumber" ? (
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
                      onClick={() => handleSort("supplier")}
                    >
                      <div className="flex items-center gap-2">
                        Supplier
                        {sortField === "supplier" ? (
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
                      onClick={() => handleSort("status")}
                    >
                      <div className="flex items-center gap-2">
                        Status
                        {sortField === "status" ? (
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
                      onClick={() => handleSort("expectedDeliveryDate")}
                    >
                      <div className="flex items-center gap-2">
                        Expected Delivery
                        {sortField === "expectedDeliveryDate" ? (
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
                    <TableHead>Progress</TableHead>
                    <TableHead className="w-[70px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tableLoading || loading)
                    ? // Show skeleton rows while loading
                      Array.from({ length: 5 }).map((_, index) => (
                        <TableRow key={`skeleton-${index}`}>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-32"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-40"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-20"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-24"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-32"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-8"></div>
                          </TableCell>
                        </TableRow>
                      ))
                    : filteredPendingPOs.map((po) => {
                        const totalItems = po.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        );
                        const receivedItems = po.items.reduce(
                          (sum, item) => sum + item.receivedQuantity,
                          0,
                        );
                        const progressPercentage =
                          totalItems > 0
                            ? (receivedItems / totalItems) * 100
                            : 0;

                        return (
                          <TableRow key={po.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{po.poNumber}</div>
                                <div className="text-sm text-muted-foreground">
                                  {po.items.length} items
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <button
                                type="button"
                                onClick={() => openSupplierDetail(po.supplierId)}
                                className="text-left group"
                                title={`View ${po.supplierName} details`}
                              >
                                <div className="font-medium text-blue-600 group-hover:text-blue-800 group-hover:underline inline-flex items-center gap-1">
                                  {po.supplierName}
                                  <ExternalLink className="h-3 w-3 opacity-60" />
                                </div>
                              </button>
                            </TableCell>
                            <TableCell>{getStatusBadge(po.poStatus)}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {formatDate(new Date(po.expectedDelivery))}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="text-sm font-medium">
                                  {receivedItems}/{totalItems} items
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 h-2 rounded-full"
                                    style={{ width: `${progressPercentage}%` }}
                                  ></div>
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {progressPercentage.toFixed(0)}%
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    className="h-8 w-8 p-0"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => handleReceiveItems(po)}
                                  >
                                    <Truck className="mr-2 h-4 w-4" />
                                    Delivery Items
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleViewPO(po)}
                                  >
                                    <Eye className="mr-2 h-4 w-4" />
                                    View PO Details
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                </TableBody>
              </Table>
              </ScrollableTable>
            </div>

            {!tableLoading && !loading && filteredPendingPOs.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Package className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">
                  No pending receipts
                </h3>
                <p>
                  All purchase orders have been fully received or there are no
                  approved orders.
                </p>
              </div>
            )}

            {pendingPagination.totalCount > 0 &&
              pendingPagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing{" "}
                    {(pendingPagination.page - 1) * pendingPagination.limit + 1}{" "}
                    to{" "}
                    {Math.min(
                      pendingPagination.page * pendingPagination.limit,
                      pendingPagination.totalCount,
                    )}{" "}
                    of {pendingPagination.totalCount} pending receipts
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingPage(pendingPagination.page - 1)}
                      disabled={!pendingPagination.hasPrev || tableLoading}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">
                      Page {pendingPagination.page} of{" "}
                      {pendingPagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingPage(pendingPagination.page + 1)}
                      disabled={!pendingPagination.hasNext || tableLoading}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
          </CardContent>
        </Card>
      )}

      {activeTab === "receipts" && (
        <Card>
          <CardHeader>
            <CardTitle>Receipt History</CardTitle>
            <CardDescription>
              All completed receipts and inventory transactions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by receipt number, PO number, or supplier..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>
                {searchTerm && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchTerm("");
                      setReceiptsPage(1);
                    }}
                    className="flex items-center gap-2"
                  >
                    <X className="h-4 w-4" />
                    Clear Filter
                  </Button>
                )}
              </div>
            </div>

            <div className="rounded-md border relative">
              {(tableLoading || loading) && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    <p className="text-sm text-muted-foreground">Loading...</p>
                  </div>
                </div>
              )}
              <ScrollableTable>
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleSort("receiptNumber")}
                    >
                      <div className="flex items-center gap-2">
                        Receipt Details
                        {sortField === "receiptNumber" ? (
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
                      onClick={() => handleSort("poNumber")}
                    >
                      <div className="flex items-center gap-2">
                        PO Reference
                        {sortField === "poNumber" ? (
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
                      onClick={() => handleSort("supplierName")}
                    >
                      <div className="flex items-center gap-2">
                        Supplier
                        {sortField === "supplierName" ? (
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
                      onClick={() => handleSort("receiptDate")}
                    >
                      <div className="flex items-center gap-2">
                        Receipt Date
                        {sortField === "receiptDate" ? (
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
                    <TableHead>Items Received</TableHead>
                    <TableHead>Received By</TableHead>
                    <TableHead className="w-[70px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tableLoading || loading)
                    ? // Show skeleton rows while loading
                      Array.from({ length: 5 }).map((_, index) => (
                        <TableRow key={`skeleton-receipt-${index}`}>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-32"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-32"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-40"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-24"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-20"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-24"></div>
                          </TableCell>
                          <TableCell>
                            <div className="h-4 bg-muted animate-pulse rounded w-8"></div>
                          </TableCell>
                        </TableRow>
                      ))
                    : filteredAndSortedReceipts.map((receipt) => (
                        <TableRow key={receipt.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {receipt.receiptNumber}
                              </div>
                              {/* <div className="text-xs text-muted-foreground">ID: {receipt.id}</div> */}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {receipt.poNumber}
                            </div>
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openSupplierDetail(receipt.supplierId)}
                              className="text-left group"
                              title={`View ${receipt.supplierName} details`}
                            >
                              <div className="font-medium text-blue-600 group-hover:text-blue-800 group-hover:underline inline-flex items-center gap-1">
                                {receipt.supplierName}
                                <ExternalLink className="h-3 w-3 opacity-60" />
                              </div>
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {formatDate(new Date(receipt.receiptDate))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {receipt.items.length} items
                              <div className="text-xs text-muted-foreground">
                                {receipt.items.reduce(
                                  (sum, item) => sum + item.receivedQuantity,
                                  0,
                                )}{" "}
                                total units
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{receipt.receivedBy}</div>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => handleViewReceipt(receipt)}
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View Receipt
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleDownloadReceipt(receipt)}
                                  disabled={downloadingReceiptId === receipt.id}
                                >
                                  {downloadingReceiptId === receipt.id ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  ) : (
                                    <Download className="mr-2 h-4 w-4" />
                                  )}
                                  Download Receipt
                                </DropdownMenuItem>
                                {receipt.invoiceUrl && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      window.open(
                                        receipt.invoiceUrl as string,
                                        "_blank",
                                      )
                                    }
                                  >
                                    <FileText className="mr-2 h-4 w-4" />
                                    View Invoice
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
              </ScrollableTable>
            </div>

            {!tableLoading && !loading && receipts.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <ClipboardCheck className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No receipts found</h3>
                <p>No receipts match your search criteria.</p>
              </div>
            )}

            {/* Pagination */}
            {receiptsPagination.totalPages > 1 && (
              <div className="flex items-center justify-between mt-6">
                <div className="text-sm text-muted-foreground">
                  Showing{" "}
                  {(receiptsPagination.page - 1) * receiptsPagination.limit + 1}{" "}
                  to{" "}
                  {Math.min(
                    receiptsPagination.page * receiptsPagination.limit,
                    receiptsPagination.totalCount,
                  )}{" "}
                  of {receiptsPagination.totalCount} receipts
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setReceiptsPage(receiptsPagination.page - 1)}
                    disabled={!receiptsPagination.hasPrev || tableLoading}
                  >
                    Previous
                  </Button>
                  <span className="text-sm">
                    Page {receiptsPagination.page} of{" "}
                    {receiptsPagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setReceiptsPage(receiptsPagination.page + 1)}
                    disabled={!receiptsPagination.hasNext || tableLoading}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={isReceiveDialogOpen}
        onOpenChange={(open: any) => {
          setIsReceiveDialogOpen(open);
          if (!open) {
            setIsProcessingReceipt(false);
          }
        }}
      >
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <DialogTitle>Delivery Items</DialogTitle>
            <DialogDescription>
              Record received quantities for {selectedPO?.poNumber} from{" "}
              {selectedPO?.supplierName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4 overflow-y-auto max-h-[50vh]">
            {/* General validation errors */}
            {validationErrors &&
              validationErrors.issues.some(
                (issue) => issue.path.length === 1,
              ) && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <div className="flex">
                    <AlertCircle className="h-5 w-5 text-red-400" />
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-red-800">
                        Please fix the following errors:
                      </h3>
                      <div className="mt-2 text-sm text-red-700">
                        <ul className="list-disc list-inside space-y-1">
                          {validationErrors.issues
                            .filter((issue) => issue.path.length === 1)
                            .map((issue, index) => (
                              <li key={index}>{issue.message}</li>
                            ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="receipt-date">
                  Receipt Date <span className="text-red-500">*</span>
                </Label>
                <DatePicker
                  value={receiptDate}
                  onChange={(d) => {
                    setReceiptDate(d);
                    // Clear validation error when user selects a date
                    if (getFieldError("receiptDate")) {
                      setValidationErrors(null);
                    }
                  }}
                  disabled={(d) => { const t = new Date(); t.setHours(0,0,0,0); return d > t; }}
                  buttonClassName={getFieldError("receiptDate") ? "border-red-500 w-[200px]" : "w-[200px]"}
                  fullWidth={false}
                />
                {getFieldError("receiptDate") && (
                  <p className="text-sm text-red-600">
                    {getFieldError("receiptDate")}
                  </p>
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <h3 className="text-lg font-medium">Items to Receive</h3>

              {/* Items validation errors */}
              {validationErrors &&
                validationErrors.issues.some(
                  (issue) =>
                    issue.path[0] === "items" && issue.path.length === 1,
                ) && (
                  <div className="bg-red-50 border border-red-200 rounded-md p-3">
                    <div className="flex">
                      <AlertCircle className="h-4 w-4 text-red-400 mt-0.5" />
                      <div className="ml-2">
                        <p className="text-sm text-red-700">
                          {validationErrors.issues
                            .filter(
                              (issue) =>
                                issue.path[0] === "items" &&
                                issue.path.length === 1,
                            )
                            .map((issue) => issue.message)
                            .join(", ")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Ordered</TableHead>
                      <TableHead>Total After Receiving</TableHead>
                      <TableHead>Remaining</TableHead>
                      <TableHead>
                        Receiving Now <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead>Serial Numbers</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receivingItems.map((item) => {
                      const poItem = selectedPO?.items.find(
                        (poItem) => poItem.id === item.id,
                      );
                      const previouslyReceived = poItem?.receivedQuantity || 0;
                      const currentlyReceiving = item.receivedQuantity || 0;
                      const totalAfterReceiving =
                        previouslyReceived + currentlyReceiving;
                      // Use original remaining quantity from PO, don't recalculate based on current input
                      const originalRemaining =
                        poItem?.remainingQuantity ||
                        item.orderedQuantity - previouslyReceived;
                      const remaining =
                        item.orderedQuantity - totalAfterReceiving;

                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.itemName}</div>
                              {/* <div className="text-xs text-muted-foreground">ID: {item.itemId}</div> */}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-muted-foreground">
                              {item.unit || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {item.orderedQuantity}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div className="font-medium text-blue-600">
                                {totalAfterReceiving}/{item.orderedQuantity}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                ({previouslyReceived} + {currentlyReceiving})
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">
                              {Math.max(0, originalRemaining)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                type="number"
                                min="0"
                                max={Math.max(0, originalRemaining)}
                                value={
                                  item.receivedQuantity === 0
                                    ? ""
                                    : item.receivedQuantity
                                }
                                onChange={(e) => {
                                  handleUpdateReceivedQuantity(
                                    item.id,
                                    e.target.value,
                                  );
                                  // Clear validation error when user starts typing
                                  if (
                                    getItemError(item.id, "receivedQuantity")
                                  ) {
                                    setValidationErrors(null);
                                  }
                                }}
                                onBlur={(e) => {
                                  // Ensure value is set to 0 if empty on blur (safety net)
                                  if (e.target.value === "") {
                                    handleUpdateReceivedQuantity(item.id, "");
                                  }
                                }}
                                className={`w-24 ${getItemError(item.id, "receivedQuantity") ? "border-red-500" : ""}`}
                                placeholder="0"
                              />
                              {item.capacity && item.unit !== "TR" && item.receivedQuantity > 0 && (
                                <div className="text-xs text-blue-600 mt-1 font-medium">
                                  = {item.receivedQuantity * item.capacity} {item.unit}
                                </div>
                              )}
                              {item.receivedQuantity > originalRemaining && (
                                <div className="text-xs text-red-600 mt-1">
                                  <AlertCircle className="h-3 w-3 inline mr-1" />
                                  Exceeds remaining quantity
                                </div>
                              )}
                              {getItemError(item.id, "receivedQuantity") && (
                                <div className="text-xs text-red-600 mt-1">
                                  <AlertCircle className="h-3 w-3 inline mr-1" />
                                  {getItemError(item.id, "receivedQuantity")}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenSerialNumberModal(item)}
                              disabled={item.receivedQuantity <= 0}
                              className="w-full"
                            >
                              <Hash className="h-4 w-4 mr-2" />
                              {item.serialNumbers &&
                              item.serialNumbers.length > 0
                                ? `${item.serialNumbers.length} Serial${item.serialNumbers.length > 1 ? "s" : ""}`
                                : "Add Serial"}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <Input
                              placeholder="Optional notes..."
                              value={item.notes || ""}
                              onChange={(e) =>
                                handleUpdateItemNotes(item.id, e.target.value)
                              }
                              className="w-32"
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="receipt-notes">Receipt Notes</Label>
              <Textarea
                id="receipt-notes"
                value={receiptNotes}
                onChange={(e) => setReceiptNotes(e.target.value)}
                placeholder="General notes about this receipt..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="supplier-invoice">Supplier Invoice (PDF)</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="supplier-invoice"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setInvoiceError(null);
                    if (!file) {
                      setInvoiceFile(null);
                      return;
                    }
                    const maxBytes = 10 * 1024 * 1024;
                    if (file.type !== "application/pdf") {
                      setInvoiceError("Only PDF files are allowed");
                      setInvoiceFile(null);
                      return;
                    }
                    if (file.size > maxBytes) {
                      setInvoiceError("File size exceeds 10MB limit");
                      setInvoiceFile(null);
                      return;
                    }
                    setInvoiceFile(file);
                  }}
                  className="max-w-sm"
                />
                {invoiceFile && (
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4" />
                    <span className="truncate max-w-[200px]">
                      {invoiceFile.name}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setInvoiceFile(null);
                        setInvoiceError(null);
                      }}
                    >
                      Clear
                    </Button>
                  </div>
                )}
              </div>
              {invoiceError && (
                <p className="text-sm text-red-600">{invoiceError}</p>
              )}
            </div>

            <div className="bg-muted p-4 rounded-lg">
              <h4 className="font-medium mb-2">Receipt Summary</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">
                    Items being received:
                  </span>
                  <span className="ml-2 font-medium">
                    {
                      receivingItems.filter((item) => item.receivedQuantity > 0)
                        .length
                    }
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Total units:</span>
                  <span className="ml-2 font-medium">
                    {receivingItems.reduce(
                      (sum, item) => sum + item.receivedQuantity,
                      0,
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Total after receiving:
                  </span>
                  <span className="ml-2 font-medium text-blue-600">
                    {receivingItems.reduce((sum, item) => {
                      const poItem = selectedPO?.items.find(
                        (poItem) => poItem.id === item.id,
                      );
                      const previouslyReceived = poItem?.receivedQuantity || 0;
                      const currentlyReceiving = item.receivedQuantity || 0;
                      return sum + previouslyReceived + currentlyReceiving;
                    }, 0)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    Remaining after this receipt:
                  </span>
                  <span className="ml-2 font-medium text-orange-600">
                    {receivingItems.reduce((sum, item) => {
                      const poItem = selectedPO?.items.find(
                        (poItem) => poItem.id === item.id,
                      );
                      const previouslyReceived = poItem?.receivedQuantity || 0;
                      const currentlyReceiving = item.receivedQuantity || 0;
                      const totalAfterReceiving =
                        previouslyReceived + currentlyReceiving;
                      const remaining =
                        item.orderedQuantity - totalAfterReceiving;
                      return sum + Math.max(0, remaining);
                    }, 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsReceiveDialogOpen(false)}
              disabled={isProcessingReceipt}
            >
              Cancel
            </Button>
            <Button
              onClick={handleProcessReceipt}
              disabled={
                !selectedPO ||
                receivingItems.length === 0 ||
                isProcessingReceipt
              }
            >
              {isProcessingReceipt ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Process Receipt"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Serial Number Modal */}
      <Dialog
        open={isSerialNumberDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleCloseSerialNumberModal();
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Serial Numbers</DialogTitle>
            <DialogDescription>
              Enter serial numbers for {selectedItemForSerialNumbers?.itemName}{" "}
              (Receiving: {selectedItemForSerialNumbers?.receivedQuantity},
              Remaining: {selectedItemRemainingQty}, Max Serial Numbers:{" "}
              {Math.min(
                selectedItemForSerialNumbers?.receivedQuantity || 0,
                selectedItemRemainingQty,
              )}
              )
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-md p-3">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>Note:</strong> Each serial number must be unique. Serial
                numbers are validated across all items in this receipt.
              </p>
            </div>

            <div className="space-y-3">
              {serialNumberInputs.map((serialNumber, index) => (
                <div key={index} className="flex items-start gap-2">
                  <div className="flex-1">
                    <Label htmlFor={`serial-${index}`}>
                      Serial Number {index + 1}{" "}
                      <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id={`serial-${index}`}
                      value={serialNumber}
                      onChange={(e) =>
                        handleSerialNumberChange(index, e.target.value)
                      }
                      placeholder={`Enter serial number ${index + 1}`}
                      className={
                        serialNumberErrors[index] ? "border-red-500" : ""
                      }
                    />
                    {serialNumberErrors[index] && (
                      <p className="text-sm text-red-600 mt-1">
                        {serialNumberErrors[index]}
                      </p>
                    )}
                  </div>
                  {(() => {
                    const maxSerialNumbers = Math.min(
                      selectedItemForSerialNumbers?.receivedQuantity || 0,
                      selectedItemRemainingQty,
                    );
                    return (
                      serialNumberInputs.length > maxSerialNumbers && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveSerialNumberField(index)}
                          className="mt-6"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )
                    );
                  })()}
                </div>
              ))}
            </div>

            {(() => {
              const maxSerialNumbers = Math.min(
                selectedItemForSerialNumbers?.receivedQuantity || 0,
                selectedItemRemainingQty,
              );
              return (
                <>
                  {serialNumberInputs.length < maxSerialNumbers && (
                    <Button
                      variant="outline"
                      onClick={handleAddSerialNumberField}
                      className="w-full"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Another Serial Number
                    </Button>
                  )}
                  {serialNumberInputs.length !== maxSerialNumbers && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                      <p className="text-sm text-yellow-800">
                        <strong>Note:</strong> You need {maxSerialNumbers}{" "}
                        serial number(s) based on remaining quantity (
                        {selectedItemRemainingQty}).
                        {selectedItemForSerialNumbers &&
                          selectedItemForSerialNumbers.receivedQuantity >
                            selectedItemRemainingQty && (
                            <span className="block mt-1">
                              Receiving quantity (
                              {selectedItemForSerialNumbers.receivedQuantity})
                              exceeds remaining ({selectedItemRemainingQty}), so
                              serial numbers are limited to remaining quantity.
                            </span>
                          )}
                      </p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseSerialNumberModal}>
              Cancel
            </Button>
            <Button onClick={handleSaveSerialNumbers}>
              Save Serial Numbers
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isViewReceiptDialogOpen}
        onOpenChange={setIsViewReceiptDialogOpen}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Receipt Details</DialogTitle>
            {/* <DialogDescription>Complete details for {selectedReceipt?.receiptNumber}</DialogDescription> */}
          </DialogHeader>
          {selectedReceipt && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Receipt Number
                    </Label>
                    <div className="text-sm">
                      {selectedReceipt.receiptNumber}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      PO Reference
                    </Label>
                    <div className="text-sm">{selectedReceipt.poNumber}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Supplier
                    </Label>
                    <div className="text-sm">
                      {selectedReceipt.supplierName}
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Receipt Date
                    </Label>
                    <div className="text-sm">
                      {formatDate(new Date(selectedReceipt.receiptDate))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Received By
                    </Label>
                    <div className="text-sm">{selectedReceipt.receivedBy}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Created
                    </Label>
                    <div className="text-sm">
                      {formatDate(new Date(selectedReceipt.createdAt))}
                    </div>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Items Received</h3>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-auto">Serial No.</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead>Specifications</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead>Ordered Quantity</TableHead>
                        <TableHead>Received Quantity</TableHead>
                        {/* <TableHead>Unit Price</TableHead> */}
                        <TableHead>Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedReceipt.items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="text-sm">
                              {item.serialNumbers &&
                              item.serialNumbers.length > 0 ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setViewSerialNumbers(
                                      item.serialNumbers || [],
                                    );
                                    setViewSerialNumbersItemName(item.itemName);
                                    setIsViewSerialNumbersDialogOpen(true);
                                  }}
                                  className="h-7 text-xs"
                                >
                                  <Hash className="h-3 w-3 mr-1" />
                                  {item.serialNumbers.length} Serial
                                  {item.serialNumbers.length > 1 ? "s" : ""}
                                </Button>
                              ) : (
                                <span className="text-muted-foreground">
                                  {item.serialNumber || "-"}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">{item.itemName}</div>
                              {/* <div className="text-xs text-muted-foreground">ID: {item.itemId}</div> */}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-muted-foreground">
                              {item.specifications || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-muted-foreground">
                              {item.unit || "-"}
                            </div>
                          </TableCell>
                          <TableCell>
                            {item.orderedQuantity} {item.unit}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {item.receivedQuantity} {item.unit}
                            </div>
                          </TableCell>
                          {/* <TableCell>₹{item.unitPrice.toLocaleString()}</TableCell> */}
                          <TableCell>
                            <div className="text-sm">{item.notes || "-"}</div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {selectedReceipt.notes && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">
                    Receipt Notes
                  </Label>
                  <div className="p-3 bg-muted rounded-lg">
                    {selectedReceipt.notes}
                  </div>
                </div>
              )}

              {selectedReceipt.invoiceUrl && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">
                    Supplier Invoice
                  </Label>
                  <div>
                    <Button asChild variant="outline" size="sm">
                      <a
                        href={selectedReceipt.invoiceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <FileText className="mr-2 h-4 w-4" /> View Invoice (PDF)
                      </a>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* <DialogFooter>
            <Button onClick={() => setIsViewReceiptDialogOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      <Dialog open={isViewPODialogOpen} onOpenChange={setIsViewPODialogOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Purchase Order Details</DialogTitle>
            <DialogDescription>
              {/* Complete details for {selectedPO?.poNumber} - {selectedPO?.supplierName} */}
            </DialogDescription>
          </DialogHeader>
          {selectedPO && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      PO Number
                    </Label>
                    <div className="text-sm">{selectedPO.poNumber}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Supplier
                    </Label>
                    <div className="text-sm">{selectedPO.supplierName}</div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Status
                    </Label>
                    <div>{getStatusBadge(selectedPO.poStatus)}</div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Order Date
                    </Label>
                    <div className="text-sm">
                      {formatDate(new Date(selectedPO.orderDate))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Expected Delivery
                    </Label>
                    <div className="text-sm">
                      {formatDate(new Date(selectedPO.expectedDelivery))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">
                      Total Amount
                    </Label>
                    <div className="text-lg font-bold">
                      {formatAmountWithCurrency(
                        selectedPO.total,
                        selectedPO.currency,
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-lg font-medium">
                  Items & Receiving Status
                </h3>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-auto">Serial No.</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead>Specifications</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead>Ordered</TableHead>
                        <TableHead>Received</TableHead>
                        <TableHead>Remaining</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPO.items.map((item, index) => {
                        const isFullyReceived = item.remainingQuantity === 0;
                        const isPartiallyReceived =
                          item.receivedQuantity > 0 &&
                          item.remainingQuantity > 0;
                        const isPending = item.receivedQuantity === 0;

                        // Aggregate serial numbers from all receipts for this PO item
                        const poReceipts = receipts.filter(
                          (r) => r.poId === selectedPO.id,
                        );
                        const serialNumbersForItem: string[] = [];
                        poReceipts.forEach((receipt) => {
                          receipt.items.forEach((receiptItem) => {
                            if (
                              receiptItem.itemId === item.itemId &&
                              receiptItem.serialNumbers
                            ) {
                              serialNumbersForItem.push(
                                ...receiptItem.serialNumbers,
                              );
                            }
                          });
                        });

                        return (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div className="text-sm">
                                {serialNumbersForItem.length > 0 ? (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setViewSerialNumbers(
                                        serialNumbersForItem,
                                      );
                                      setViewSerialNumbersItemName(
                                        item.itemName,
                                      );
                                      setIsViewSerialNumbersDialogOpen(true);
                                    }}
                                    className="h-7 text-xs"
                                  >
                                    <Hash className="h-3 w-3 mr-1" />
                                    {serialNumbersForItem.length} Serial
                                    {serialNumbersForItem.length > 1 ? "s" : ""}
                                  </Button>
                                ) : (
                                  <span className="text-muted-foreground">
                                    {item.serialNumber || "-"}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div>
                                <div className="font-medium">
                                  {item.itemName}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm text-muted-foreground">
                                {item.specifications || "-"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm text-muted-foreground">
                                {item.unit || "-"}
                              </div>
                            </TableCell>
                            <TableCell>{item.quantity}</TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {item.receivedQuantity}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {item.remainingQuantity}
                              </div>
                            </TableCell>
                            <TableCell>
                              {isFullyReceived && (
                                <Badge
                                  variant="default"
                                  className="bg-green-100 text-green-800"
                                >
                                  Fully Received
                                </Badge>
                              )}
                              {isPartiallyReceived && (
                                <Badge
                                  variant="secondary"
                                  className="bg-yellow-100 text-yellow-800"
                                >
                                  Partially Delivered
                                </Badge>
                              )}
                              {isPending && (
                                <Badge
                                  variant="outline"
                                  className="bg-gray-100 text-gray-800"
                                >
                                  Pending
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {selectedPO.notes && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">
                    PO Notes
                  </Label>
                  <div className="p-3 bg-muted rounded-lg">
                    {selectedPO.notes}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* <DialogFooter>
            <Button onClick={() => setIsViewPODialogOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* View Serial Numbers Dialog */}
      <Dialog
        open={isViewSerialNumbersDialogOpen}
        onOpenChange={setIsViewSerialNumbersDialogOpen}
      >
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Serial Numbers</DialogTitle>
            <DialogDescription>
              {viewSerialNumbersItemName && (
                <>Serial numbers for {viewSerialNumbersItemName}</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {viewSerialNumbers.length > 0 ? (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Serial Number</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {viewSerialNumbers.map((sn, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">
                          {index + 1}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {sn}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p>No serial numbers available</p>
              </div>
            )}
          </div>
          {/* <DialogFooter>
            <Button onClick={() => setIsViewSerialNumbersDialogOpen(false)}>Close</Button>
          </DialogFooter> */}
        </DialogContent>
      </Dialog>

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Receiving"
        currentCount={getCurrentCount(FeatureModule.RECEIVING)}
        limit={getLimit(FeatureModule.RECEIVING)}
        onUpgrade={() => {
          setShowUpgradeModalState(false);
          showUpgradeModal("Receiving");
        }}
      />

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.RECEIVING}
        action="process a receipt"
      />

      {/* Supplier details dialog — opened from any supplier name in the grids */}
      <Dialog
        open={supplierDetail.open}
        onOpenChange={(open) =>
          setSupplierDetail((s) => ({ ...s, open, ...(open ? {} : { data: null, error: null }) }))
        }
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-10">
              <Building2 className="h-5 w-5 text-blue-600" />
              {supplierDetail.data?.name || "Supplier"}
              {supplierDetail.data?.status && (
                <Badge
                  className={
                    supplierDetail.data.status === "active"
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-100 text-gray-800"
                  }
                >
                  {supplierDetail.data.status}
                </Badge>
              )}
            </DialogTitle>
            {supplierDetail.data?.category && (
              <DialogDescription className="inline-flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />
                {supplierDetail.data.category}
              </DialogDescription>
            )}
          </DialogHeader>

          {supplierDetail.loading ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : supplierDetail.error ? (
            <div className="py-6 text-center text-sm text-destructive">
              {supplierDetail.error}
            </div>
          ) : supplierDetail.data ? (
            <div className="space-y-3 text-sm">
              {supplierDetail.data.contactPerson && (
                <div>
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Contact Person
                  </div>
                  <div className="font-medium">{supplierDetail.data.contactPerson}</div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {supplierDetail.data.email && (
                  <a
                    href={`mailto:${supplierDetail.data.email}`}
                    className="inline-flex items-center gap-2 text-blue-600 hover:underline break-all"
                  >
                    <Mail className="h-4 w-4 flex-shrink-0" />
                    {supplierDetail.data.email}
                  </a>
                )}
                {supplierDetail.data.phone && (
                  <a
                    href={`tel:${supplierDetail.data.phone}`}
                    className="inline-flex items-center gap-2 text-blue-600 hover:underline"
                  >
                    <Phone className="h-4 w-4 flex-shrink-0" />
                    {supplierDetail.data.phone}
                  </a>
                )}
              </div>

              {(supplierDetail.data.address ||
                supplierDetail.data.city ||
                supplierDetail.data.state ||
                supplierDetail.data.zipCode) && (
                <div className="inline-flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  <div className="text-sm">
                    {supplierDetail.data.address && <div>{supplierDetail.data.address}</div>}
                    <div>
                      {[
                        supplierDetail.data.city,
                        supplierDetail.data.state,
                        supplierDetail.data.zipCode,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </div>
                  </div>
                </div>
              )}

              {supplierDetail.data.paymentTerms && (
                <div className="inline-flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <span className="text-xs text-muted-foreground">Payment terms:</span>{" "}
                    <span className="font-medium">{supplierDetail.data.paymentTerms}</span>
                  </div>
                </div>
              )}

              {supplierDetail.data.notes && (
                <div className="border-t pt-3">
                  <div className="inline-flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground mb-1">
                    <StickyNote className="h-3.5 w-3.5" />
                    Notes
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{supplierDetail.data.notes}</p>
                </div>
              )}
            </div>
          ) : null}

          <DialogFooter className="flex flex-row sm:justify-between gap-2">
            {supplierDetail.data?.id && (
              <Link
                href={`/suppliers?focus=${supplierDetail.data.id}`}
                className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1"
                onClick={() =>
                  setSupplierDetail((s) => ({ ...s, open: false }))
                }
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Suppliers
              </Link>
            )}
            <Button
              variant="outline"
              onClick={() =>
                setSupplierDetail({ open: false, loading: false, error: null, data: null })
              }
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

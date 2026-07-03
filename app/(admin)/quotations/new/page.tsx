"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarIcon, Plus, Trash2, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usePreferences } from "@/lib/contexts/preferences-context";
import { CURRENCIES } from "@/lib/constants/preferences";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import api from "@/lib/axios";
import { useAuth } from "@/contexts/AuthContext";
import PhoneInput from "@/components/common/PhoneInput";
import { detectCountryFromPhone } from "@/lib/utils/phone-validation";
import {
  generateQuotationPDF,
  type QuotationPDFData,
} from "@/lib/utils/quotation-pdf";
import { InventoryCombobox } from "@/components/common/InventoryCombobox";
import { AddEnquiryModal } from "@/components/common/AddEnquiryModal";
import { AddPaymentTermModal } from "@/components/common/AddPaymentTermModal";
import { DatePicker } from "@/components/ui/date-picker";

const strToDate = (s: string | null | undefined) => {
  if (!s) return undefined;
  // Parse YYYY-MM-DD as local date to avoid UTC offset shift
  const d = new Date(s);
  if (isNaN(d.getTime())) return undefined;
  // If string is date-only (YYYY-MM-DD), construct as local
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, day] = s.split("-").map(Number);
    return new Date(y, m - 1, day);
  }
  return d;
};
const dateToStr = (d: Date | undefined) => {
  if (!d) return "";
  // Format as YYYY-MM-DD in local time to avoid UTC offset shifting date back
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

interface InventoryItem {
  id: string;
  name: string;
  description?: string;
  unit: string;
  category: string;
}

interface Enquiry {
  id: string;
  enquiryNumber: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  clientCompany?: string;
  clientAddress?: string;
  projectType: string;
  budget?: number;
  status: string;
  notes?: string;
  _count?: { quotations: number };
}

interface EnquiryQuotationLog {
  id: string;
  quotationNumber: string;
  budget?: number;
  total: number;
  currency?: string;
  createdAt: string;
  enquiry?: { enquiryNumber: string; budget?: number } | null;
}

interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface QuotationFormValues {
  quotationNumber: string;
  enquiryId: string;
  quotationDate: string;
  dueDate: string;
  paymentTerms: string;
  currency: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientCompany: string;
  billingAddress: string;
  budget: string;
  items: LineItem[];
  otherItems: LineItem[];
  labourItems: LineItem[];
  transportItems: LineItem[];
  chargeItems: LineItem[];
  notes: string;
  termsAndConditions: string;
  status: string;
}

const TAX_RATE = 18;
const AC_VRF_CATEGORIES = [
  "AC Systems",
  "VRF",
  "VRV",
  "Chiller",
  "Split System",
  "Package Unit",
];
const isAcCategory = (cat: string | null | undefined) =>
  !!cat && AC_VRF_CATEGORIES.some((c) => c.toLowerCase() === cat.toLowerCase());

export default function NewQuotationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { preferences, formatDate, getDatePlaceholder } = usePreferences();
  const { user } = useAuth();
  const defaultPhoneCountry = user?.phone
    ? (detectCountryFromPhone(user.phone) ?? undefined)
    : undefined;

  const [loading, setLoading] = useState(false);
  const submitActionRef = useRef<"draft" | "sent">("draft");
  const pendingSubmitDataRef = useRef<any>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loadingEnquiries, setLoadingEnquiries] = useState(true);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState("");
  const [quotationDateOpen, setQuotationDateOpen] = useState(false);
  const [dueDateOpen, setDueDateOpen] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [loadingInventory, setLoadingInventory] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);
  const [enquiryQuotations, setEnquiryQuotations] = useState<
    EnquiryQuotationLog[]
  >([]);
  const [loadingEnquiryQuotations, setLoadingEnquiryQuotations] =
    useState(false);
  const [showAddEnquiryModal, setShowAddEnquiryModal] = useState(false);
  const [pendingSelectEnquiryId, setPendingSelectEnquiryId] = useState<
    string | null
  >(null);
  const [paymentTermsList, setPaymentTermsList] = useState<
    { id: string; label: string; days: number }[]
  >([]);
  const [showAddTermModal, setShowAddTermModal] = useState(false);
  const [paymentTermsOpen, setPaymentTermsOpen] = useState(false);

  const { canCreate, loading: limitsLoading } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);
  const [discountType, setDiscountType] = useState<"percentage" | "flat">(
    "percentage",
  );
  const [discountValue, setDiscountValue] = useState<number>(0);

  const [taxCountry, setTaxCountry] = useState<string>("");
  useEffect(() => {
    fetch("/api/company/tax-config")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data) {
          if (d.data.taxCountry) setTaxCountry(d.data.taxCountry);
          if (d.data.quotationTerms) {
            form.setValue("termsAndConditions", d.data.quotationTerms);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    api
      .get("/api/payment-terms", { suppressErrorToast: true })
      .then((res) => {
        if (res.data?.data) setPaymentTermsList(res.data.data);
      })
      .catch(() => {});
  }, []);

  const isIndia =
    ["india", "in"].includes(taxCountry.trim().toLowerCase()) &&
    (selectedCurrency || preferences?.currency || "INR") === "INR";

  const form = useForm<QuotationFormValues>({
    defaultValues: {
      quotationNumber: `QT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      enquiryId: "",
      quotationDate: (() => {
        const t = new Date();
        return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
      })(),
      dueDate: "",
      paymentTerms: "",
      currency: preferences?.currency ?? "INR",
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientCompany: "",
      billingAddress: "",
      budget: "",
      items: [{ description: "", quantity: 1, unitPrice: "" as any, total: 0 }],
      otherItems: [{ description: "", quantity: 1, unitPrice: "" as any, total: 0 }],
      labourItems: [{ description: "", quantity: 1, unitPrice: "" as any, total: 0 }],
      transportItems: [
        { description: "", quantity: 1, unitPrice: "" as any, total: 0 },
      ],
      chargeItems: [{ description: "", quantity: 1, unitPrice: "" as any, total: 0 }],
      notes: "",
      termsAndConditions: "",
      status: "draft",
    },
    mode: "onChange",
  });

  useEffect(() => {
    if (preferences?.currency) {
      form.setValue("currency", preferences.currency);
    }
  }, [preferences?.currency]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const {
    fields: otherFields,
    append: appendOther,
    remove: removeOther,
  } = useFieldArray({
    control: form.control,
    name: "otherItems",
  });

  const {
    fields: labourFields,
    append: appendLabour,
    remove: removeLabour,
  } = useFieldArray({
    control: form.control,
    name: "labourItems",
  });

  const {
    fields: transportFields,
    append: appendTransport,
    remove: removeTransport,
  } = useFieldArray({
    control: form.control,
    name: "transportItems",
  });

  const {
    fields: chargeFields,
    append: appendCharge,
    remove: removeCharge,
  } = useFieldArray({
    control: form.control,
    name: "chargeItems",
  });

  const watchedItems = form.watch("items");
  const watchedOtherItems = form.watch("otherItems");
  const watchedLabourItems = form.watch("labourItems");
  const watchedTransportItems = form.watch("transportItems");
  const watchedChargeItems = form.watch("chargeItems");
  const watchedCurrency = form.watch("currency");

  // Sync selected currency with watch
  useEffect(() => {
    setSelectedCurrency(watchedCurrency);
  }, [watchedCurrency]);

  // Initialize currency from preferences
  useEffect(() => {
    if (preferences?.currency && !form.getValues("currency")) {
      form.setValue("currency", preferences.currency);
    }
  }, [preferences, form]);

  // Keep item totals in sync
  const watchedItemsKey = JSON.stringify(
    watchedItems.map((item) => ({ qty: item.quantity, price: item.unitPrice })),
  );
  useEffect(() => {
    watchedItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const itemTotal = qty * price;
      const currentTotal = Number(item.total) || 0;
      if (Math.abs(itemTotal - currentTotal) > 0.001) {
        form.setValue(`items.${index}.total`, itemTotal, {
          shouldValidate: false,
          shouldDirty: false,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedItemsKey]);

  // Keep otherItems totals in sync
  const watchedOtherItemsKey = JSON.stringify(
    watchedOtherItems.map((item) => ({
      qty: item.quantity,
      price: item.unitPrice,
    })),
  );
  useEffect(() => {
    watchedOtherItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const itemTotal = qty * price;
      const currentTotal = Number(item.total) || 0;
      if (Math.abs(itemTotal - currentTotal) > 0.001) {
        form.setValue(`otherItems.${index}.total`, itemTotal, {
          shouldValidate: false,
          shouldDirty: false,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedOtherItemsKey]);

  const watchedLabourKey = JSON.stringify(
    watchedLabourItems.map((item) => ({
      qty: item.quantity,
      price: item.unitPrice,
    })),
  );
  useEffect(() => {
    watchedLabourItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const itemTotal = qty * price;
      const currentTotal = Number(item.total) || 0;
      if (Math.abs(itemTotal - currentTotal) > 0.001) {
        form.setValue(`labourItems.${index}.total`, itemTotal, {
          shouldValidate: false,
          shouldDirty: false,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedLabourKey]);

  const watchedTransportKey = JSON.stringify(
    watchedTransportItems.map((item) => ({
      qty: item.quantity,
      price: item.unitPrice,
    })),
  );
  useEffect(() => {
    watchedTransportItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const itemTotal = qty * price;
      const currentTotal = Number(item.total) || 0;
      if (Math.abs(itemTotal - currentTotal) > 0.001) {
        form.setValue(`transportItems.${index}.total`, itemTotal, {
          shouldValidate: false,
          shouldDirty: false,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedTransportKey]);

  const watchedChargesKey = JSON.stringify(
    watchedChargeItems.map((item) => ({
      qty: item.quantity,
      price: item.unitPrice,
    })),
  );
  useEffect(() => {
    watchedChargeItems.forEach((item, index) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const itemTotal = qty * price;
      const currentTotal = Number(item.total) || 0;
      if (Math.abs(itemTotal - currentTotal) > 0.001) {
        form.setValue(`chargeItems.${index}.total`, itemTotal, {
          shouldValidate: false,
          shouldDirty: false,
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedChargesKey]);

  // Load enquiries
  useEffect(() => {
    const fetchEnquiries = async () => {
      try {
        setLoadingEnquiries(true);
        const response = await api.get("/api/enquiries/all", {
          suppressErrorToast: true,
        } as any);
        if (response.data.success) {
          setEnquiries(
            response.data.data.filter(
              (e: Enquiry) =>
                e.status !== "cancelled" && e.status !== "converted",
            ),
          );
        }
      } catch {
        // silently fail – enquiry dropdown is optional
      } finally {
        setLoadingEnquiries(false);
      }
    };
    fetchEnquiries();
  }, []);

  // Auto-select newly created enquiry after enquiries state has updated
  useEffect(() => {
    if (
      pendingSelectEnquiryId &&
      enquiries.find((e) => e.id === pendingSelectEnquiryId)
    ) {
      handleEnquiryChange(pendingSelectEnquiryId);
      setPendingSelectEnquiryId(null);
    }
  }, [enquiries, pendingSelectEnquiryId]);

  // Auto-select enquiry from URL param (when navigating from enquiry list)
  useEffect(() => {
    const enquiryId = searchParams.get("enquiryId");
    if (enquiryId && enquiries.length > 0 && !form.getValues("enquiryId")) {
      handleEnquiryChange(enquiryId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enquiries, searchParams]);

  // Load inventory items — same source as Inventory Management page
  useEffect(() => {
    const fetchInventoryItems = async () => {
      try {
        setLoadingInventory(true);
        // Use same endpoint as Inventory Management page — grouped by inventoryItemId
        const response = await api.get(
          "/api/inventory/stock?limit=500&page=1&sortBy=name&sortOrder=asc",
          {
            suppressErrorToast: true,
          } as any,
        );
        if (response.data.success) {
          const records: any[] = response.data.data?.items || [];
          // /api/inventory/stock already groups by inventoryItemId; id, name, category, unit are at top level
          const unique = records.map((r: any) => ({
            id: r.id,
            name: r.name,
            unit: r.unit || "",
            category: r.category || "",
          }));
          setInventoryItems(unique);
        }
      } catch {
        // silently fail
      } finally {
        setLoadingInventory(false);
      }
    };
    fetchInventoryItems();
  }, []);

  const handleEnquiryChange = async (enquiryId: string) => {
    form.setValue("enquiryId", enquiryId);
    if (!enquiryId) {
      setSelectedEnquiry(null);
      setEnquiryQuotations([]);
      return;
    }
    const enq = enquiries.find((e) => e.id === enquiryId);
    if (enq) {
      setSelectedEnquiry(enq);
      form.setValue("clientName", enq.clientName);
      form.setValue("clientEmail", enq.clientEmail || "");
      form.setValue("clientPhone", enq.clientPhone || "");
      form.setValue("clientCompany", enq.clientCompany || "");
      form.setValue("billingAddress", enq.clientAddress || "");
      form.setValue("budget", enq.budget != null ? String(enq.budget) : "");
    }
    try {
      setLoadingEnquiryQuotations(true);
      const res = await api.get(
        `/api/quotations?enquiryId=${enquiryId}&limit=50`,
        {
          suppressErrorToast: true,
        } as any,
      );
      if (res.data.success) {
        setEnquiryQuotations(res.data.data.quotations || []);
      }
    } catch {
      setEnquiryQuotations([]);
    } finally {
      setLoadingEnquiryQuotations(false);
    }
  };

  const formatAmountWithCurrency = (amount: number) => {
    const code = selectedCurrency || preferences?.currency || "INR";
    const curr = CURRENCIES.find((c) => c.value === code);
    const symbol = curr?.symbol || "₹";
    const locale = code === "INR" ? "en-IN" : "en-US";
    return `${symbol}${Number(amount).toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const acSubtotal = watchedItems.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);
  const acTax = isIndia
    ? Math.round(acSubtotal * (TAX_RATE / 100) * 100) / 100
    : 0;
  const acTotal = acSubtotal + acTax;

  const otherSubtotal = watchedOtherItems.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);
  const otherTax = isIndia
    ? Math.round(otherSubtotal * (TAX_RATE / 100) * 100) / 100
    : 0;
  const otherTotal = otherSubtotal + otherTax;

  const labourSubtotal = watchedLabourItems.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);

  const transportSubtotal = watchedTransportItems.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);

  const chargesSubtotal = watchedChargeItems.reduce((sum, item) => {
    return sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
  }, 0);

  const grandSubtotal =
    acSubtotal +
    otherSubtotal +
    labourSubtotal +
    transportSubtotal +
    chargesSubtotal;
  const grandTax = acTax + otherTax;
  const discountAmount =
    discountValue > 0
      ? discountType === "percentage"
        ? Math.round(grandSubtotal * (discountValue / 100) * 100) / 100
        : discountValue
      : 0;
  const grandTotal = grandSubtotal + grandTax - discountAmount;

  const budgetValue = Number(form.watch("budget")) || 0;
  const budgetExceeded = budgetValue > 0 && grandTotal > budgetValue;
  const budgetRemaining = budgetValue > 0 ? budgetValue - grandTotal : null;

  const [showNoBudgetConfirm, setShowNoBudgetConfirm] = useState(false);
  const skipBudgetCheckRef = useRef(false);

  const handlePublishClick = () => {
    submitActionRef.current = "sent";
    form.handleSubmit(onSubmit)();
  };

  const handleDeleteClick = (index: number) => {
    if (fields.length === 1) {
      toast.error("At least one line item is required");
      return;
    }
    setItemToDelete(index);
    setShowDeleteModal(true);
  };

  const confirmDelete = () => {
    if (itemToDelete !== null) {
      remove(itemToDelete);
      toast.success("Line item removed");
    }
    setShowDeleteModal(false);
    setItemToDelete(null);
  };

  const onSubmit = async (data: QuotationFormValues) => {
    // Sync validations first — before any async call to avoid delay
    if (!data.enquiryId) {
      toast.error("Please select an enquiry");
      return;
    }

    if (!data.dueDate) {
      toast.error("Select valid until date");
      return;
    }

    if (
      data.quotationDate &&
      new Date(data.dueDate) < new Date(data.quotationDate)
    ) {
      toast.error("Valid until date cannot be before quotation date");
      return;
    }

    const phoneDigits = data.clientPhone?.replace(/^\+\d{1,4}/, "").trim();
    if (!data.clientPhone?.trim() || !phoneDigits) {
      toast.error("Phone number is required");
      return;
    }

    const validAcItems = data.items.filter((item) => item.description.trim());
    const validOtherItems = (data.otherItems || []).filter((item) =>
      item.description.trim(),
    );
    const validLabourItems = (data.labourItems || []).filter((item) =>
      item.description.trim(),
    );
    const validTransportItems = (data.transportItems || []).filter((item) =>
      item.description.trim(),
    );
    const validChargeItems = (data.chargeItems || []).filter((item) =>
      item.description.trim(),
    );
    const validItems = [
      ...validAcItems,
      ...validOtherItems,
      ...validLabourItems,
      ...validTransportItems,
      ...validChargeItems,
    ];
    if (validItems.length === 0) {
      toast.error("Please add at least one line item with a description");
      return;
    }

    if (submitActionRef.current === "sent" && !skipBudgetCheckRef.current) {
      if (budgetExceeded) {
        toast.error(
          `Items total (${formatAmountWithCurrency(grandTotal)}) exceeds budget (${formatAmountWithCurrency(budgetValue)}). Please reduce items or increase budget.`,
        );
        return;
      }
      if (!budgetValue || budgetValue === 0) {
        pendingSubmitDataRef.current = data;
        setShowNoBudgetConfirm(true);
        return;
      }
    }
    skipBudgetCheckRef.current = false;

    if (!limitsLoading && !(await canCreate(FeatureModule.ENQUIRIES))) {
      setShowUpgradeModalState(true);
      return;
    }

    try {
      setLoading(true);
      const payload = {
        quotationNumber: data.quotationNumber,
        enquiryId: data.enquiryId || undefined,
        clientName: data.clientName,
        clientEmail: data.clientEmail || undefined,
        clientPhone: data.clientPhone || undefined,
        clientCompany: data.clientCompany || undefined,
        clientAddress: data.billingAddress || undefined,
        quotationDate: data.quotationDate,
        dueDate: data.dueDate,
        paymentTerms: data.paymentTerms || undefined,
        currency: data.currency || undefined,
        budget: data.budget ? Number(data.budget) : undefined,
        items: [
          ...validAcItems.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            section: "ac",
          })),
          ...validOtherItems.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            section: "other",
          })),
          ...validLabourItems.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            section: "labour",
          })),
          ...validTransportItems.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            section: "transport",
          })),
          ...validChargeItems.map((item) => ({
            description: item.description,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            section: "charges",
          })),
        ],
        notes: data.notes || undefined,
        termsAndConditions: data.termsAndConditions || undefined,
        status: submitActionRef.current,
        taxRate: isIndia ? TAX_RATE : 0,
        discountType,
        discountValue,
      };

      const response = await api.post("/api/quotations", payload);
      if (response.data.success) {
        toast.success("Quotation created successfully");
        try {
          const q = response.data.data;
          const pdfData: QuotationPDFData = {
            quotationNumber: q.quotationNumber,
            quotationDate: q.quotationDate,
            dueDate: q.dueDate,
            paymentTerms: q.paymentTerms,
            currency: q.currency || data.currency,
            clientName: q.clientName,
            clientEmail: q.clientEmail,
            clientPhone: q.clientPhone,
            clientCompany: q.clientCompany,
            clientAddress: q.clientAddress,
            budget: q.budget ? Number(q.budget) : undefined,
            enquiry: q.enquiry
              ? {
                  enquiryNumber: q.enquiry.enquiryNumber,
                  projectType: q.enquiry.projectType,
                }
              : null,
            items: q.items.map((item: any) => ({
              description: item.description,
              quantity: Number(item.quantity),
              unitPrice: Number(item.unitPrice),
              total: Number(item.total),
              section: item.section || undefined,
            })),
            subtotal: Number(q.subtotal),
            tax: Number(q.tax),
            taxRate: Number(q.taxRate),
            total: Number(q.total),
            notes: q.notes,
            termsAndConditions: q.termsAndConditions,
            company: q.company,
            preparedBy: q.creator
              ? `${q.creator.firstName} ${q.creator.lastName}`.trim()
              : undefined,
            dateFormat: preferences.dateFormat,
          };
          await generateQuotationPDF(pdfData);
        } catch {
          // PDF generation failure should not block redirect
        }
        router.push("/quotations");
      } else {
        toast.error(response.data.error || "Failed to create quotation");
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || "Failed to create quotation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div className="flex items-center">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/quotations")}
          className="border-border"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Quotations
        </Button>
      </div>

      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Create New Quotation
        </h1>
        <p className="text-muted-foreground">
          Generate a professional quotation for your client.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Quotation Details */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground">
                  Quotation Details
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  Basic quotation information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="quotationNumber"
                  render={({ field }) => (
                    <FormItem>
                      <Label
                        htmlFor="quotationNumber"
                        className="text-foreground"
                      >
                        Quotation Number <span className="text-red-500">*</span>
                      </Label>
                      <FormControl>
                        <Input
                          id="quotationNumber"
                          {...field}
                          disabled
                          className=" border-border  cursor-not-allowed"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Enquiry Dropdown */}
                <FormField
                  control={form.control}
                  name="enquiryId"
                  render={({ field }) => (
                    <FormItem>
                      <Label className="text-foreground">
                        Link to Enquiry <span className="text-red-500">*</span>
                      </Label>
                      <Select
                        value={field.value || ""}
                        onValueChange={(val) => {
                          if (val === "__add_new_enquiry__") {
                            setShowAddEnquiryModal(true);
                            return;
                          }
                          handleEnquiryChange(val);
                        }}
                        disabled={loadingEnquiries}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue
                              placeholder={
                                loadingEnquiries
                                  ? "Loading..."
                                  : "Select an enquiry"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="__add_new_enquiry__"
                            className="text-primary font-medium border-b mb-1 pb-2 hover:bg-accent"
                          >
                            + Add New Enquiry
                          </SelectItem>
                          {!loadingEnquiries && enquiries.length === 0 && (
                            <div className="px-3 py-2 text-sm text-muted-foreground">
                              No enquiries found
                            </div>
                          )}
                          {enquiries.map((enq) => (
                            <SelectItem
                              key={enq.id}
                              value={enq.id}
                              className="text-foreground hover:bg-accent"
                            >
                              {enq.enquiryNumber} — {enq.clientName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Quotation Date */}
                  <FormField
                    control={form.control}
                    name="quotationDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <Label className="text-foreground mb-1.5">
                          Quotation Date <span className="text-red-500">*</span>
                        </Label>
                        <FormControl>
                          <DatePicker
                            value={strToDate(field.value)}
                            onChange={(date) => field.onChange(dateToStr(date))}
                            className="bg-background border-border text-foreground"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Valid Until */}
                  <FormField
                    control={form.control}
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <Label className="text-foreground mb-1.5">
                          Valid Until <span className="text-red-500">*</span>
                        </Label>
                        <FormControl>
                          <DatePicker
                            value={strToDate(field.value)}
                            onChange={(date) => field.onChange(dateToStr(date))}
                            disabled={(date) => {
                              const quotationDate =
                                form.getValues("quotationDate");
                              if (!quotationDate) return false;
                              const qDate = new Date(quotationDate);
                              qDate.setHours(0, 0, 0, 0);
                              const d = new Date(date);
                              d.setHours(0, 0, 0, 0);
                              return d < qDate;
                            }}
                            className="bg-background border-border text-foreground"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Payment Terms */}
                  <FormField
                    control={form.control}
                    name="paymentTerms"
                     placeholder="Select payment terms"
                    render={({ field }) => (
                      <FormItem>
                        <Label className="text-foreground">Payment Terms</Label>
                        <Select
                          open={paymentTermsOpen}
                          onOpenChange={setPaymentTermsOpen}
                          value={field.value && paymentTermsList.some(t => t.label === field.value) ? field.value : undefined}
                          onValueChange={(val) => field.onChange(val)}
                        >
                          <FormControl>
                            <SelectTrigger className="bg-background border-border text-foreground">
                              {field.value && paymentTermsList.some(t => t.label === field.value)
                                ? <SelectValue />
                                : <span className="text-muted-foreground">Select terms</span>}
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="bg-card border-border">
                            <div
                              className="relative flex w-full cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm text-primary font-medium hover:bg-accent outline-none"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setPaymentTermsOpen(false);
                                setTimeout(() => setShowAddTermModal(true), 50);
                              }}
                            >
                              + Add New
                            </div>
                            {paymentTermsList.map((term) => (
                              <SelectItem
                                key={term.id}
                                value={term.label}
                                className="text-foreground hover:bg-accent"
                              >
                                {term.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

                  {/* Currency */}
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <Label className="text-foreground">Currency</Label>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger className="bg-background border-border text-foreground">
                              <SelectValue placeholder="Select currency" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="bg-card border-border max-h-60 overflow-y-auto">
                            {CURRENCIES.map((c) => (
                              <SelectItem
                                key={c.value}
                                value={c.value}
                                className="text-foreground hover:bg-accent"
                              >
                                {c.code} ({c.symbol}) — {c.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Bill To */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground">Bill To</CardTitle>
                <CardDescription className="text-muted-foreground">
                  Client billing information (auto-filled from enquiry)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="clientName"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="clientName" className="text-foreground">
                        Client Name <span className="text-red-500">*</span>
                      </Label>
                      <FormControl>
                        <Input
                          id="clientName"
                          {...field}
                          placeholder="Enter client name"
                          className="bg-background border-border text-foreground"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="clientEmail"
                  render={({ field }) => (
                    <FormItem>
                      <Label htmlFor="clientEmail" className="text-foreground">
                        Client Email
                      </Label>
                      <FormControl>
                        <Input
                          id="clientEmail"
                          type="email"
                          {...field}
                          placeholder="client@example.com"
                          className="bg-background border-border text-foreground"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-end">
                  <FormField
                    control={form.control}
                    name="clientPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <PhoneInput
                            label="Phone Number"
                            required={true}
                            value={field.value || ""}
                            onChange={field.onChange}
                            placeholder="Enter phone number"
                            showFlags={true}
                            autoDetectCountry={true}
                            defaultCountry={defaultPhoneCountry}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="clientCompany"
                    render={({ field }) => (
                      <FormItem>
                        <Label className="text-foreground">Company</Label>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Client company name"
                            className="bg-background border-border text-foreground"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="billingAddress"
                  render={({ field }) => (
                    <FormItem>
                      <Label
                        htmlFor="billingAddress"
                        className="text-foreground"
                      >
                        Billing Address
                      </Label>
                      <FormControl>
                        <Textarea
                          id="billingAddress"
                          {...field}
                          placeholder="Enter billing address"
                          rows={4}
                          className="bg-background border-border text-foreground resize-none"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          {/* Enquiry Details (shown when enquiry is selected) */}
          {selectedEnquiry && (
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground">
                  Enquiry Details
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  Reference information from the linked enquiry
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide">
                      Enquiry #
                    </p>
                    <p className="text-sm font-semibold text-foreground mt-1">
                      {selectedEnquiry.enquiryNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide">
                      Project Type
                    </p>
                    <p className="text-sm text-foreground mt-1">
                      {selectedEnquiry.projectType}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide mb-1">
                      Budget (Editable)
                    </p>
                    <FormField
                      control={form.control}
                      name="budget"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              {...field}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Enter budget"
                              className={`bg-background border-border text-foreground h-8 text-sm ${budgetExceeded ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                            />
                          </FormControl>
                          {budgetExceeded && (
                            <p className="text-xs text-red-600 mt-1">
                              Items total exceeds budget by{" "}
                              {formatAmountWithCurrency(
                                grandTotal - budgetValue,
                              )}
                            </p>
                          )}
                          {!budgetExceeded &&
                            budgetRemaining !== null &&
                            grandTotal > 0 && (
                              <p className="text-xs text-green-600 mt-1">
                                Remaining:{" "}
                                {formatAmountWithCurrency(budgetRemaining)}
                              </p>
                            )}
                        </FormItem>
                      )}
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide">
                      Status
                    </p>
                    <p className="text-sm text-foreground mt-1 capitalize">
                      {selectedEnquiry.status.split("_").join(" ")}
                    </p>
                  </div>
                  {selectedEnquiry.notes && (
                    <div className="col-span-2 md:col-span-4">
                      <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide">
                        Notes
                      </p>
                      <p className="text-sm text-foreground mt-1">
                        {selectedEnquiry.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Quotation Log */}
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground uppercase font-medium tracking-wide mb-3">
                    Quotations from this Enquiry&nbsp;
                    <span className="ml-1 inline-flex items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold px-2 py-0.5">
                      {loadingEnquiryQuotations
                        ? "…"
                        : enquiryQuotations.length}
                    </span>
                  </p>

                  {loadingEnquiryQuotations ? (
                    <p className="text-sm text-muted-foreground">Loading...</p>
                  ) : enquiryQuotations.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">
                      No quotations created yet from this enquiry.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-md border border-border">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-muted/50 border-b border-border">
                            <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">
                              Quotation No.
                            </th>
                            <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">
                              Enquiry No.
                            </th>
                            <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">
                              Project Budget
                            </th>
                            <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">
                              Created
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {enquiryQuotations.map((q) => {
                            const curr = q.currency || "INR";
                            const sym = curr === "INR" ? "₹" : curr + " ";
                            const fmt = (n: number) =>
                              `${sym}${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
                            return (
                              <tr
                                key={q.id}
                                className="border-b border-border last:border-0 hover:bg-muted/30"
                              >
                                <td className="px-3 py-2 font-medium text-foreground">
                                  {q.quotationNumber}
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                  {q.enquiry?.enquiryNumber || "—"}
                                </td>
                                <td className="px-3 py-2 text-right text-foreground">
                                  {q.budget ? fmt(Number(q.budget)) : "—"}
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                  {formatDate(q.createdAt)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AC / VRF / VRV Systems Line Items */}
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-foreground">
                    AC / VRF / VRV Systems
                  </CardTitle>
                  <CardDescription className="text-muted-foreground">
                    AC, VRF, VRV, Chiller and related system items
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    append({
                      description: "",
                      quantity: 1,
                      unitPrice: "" as any,
                      total: 0,
                    })
                  }
                  className="border-border text-foreground hover:bg-accent"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">
                        Description <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-32 text-center">
                        Quantity <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-40 text-center">
                        Rate <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-36 text-right pr-4">
                        Amount
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fields.map((field, index) => {
                      const qty = Number(watchedItems[index]?.quantity) || 0;
                      const price = Number(watchedItems[index]?.unitPrice) || 0;
                      const lineTotal = qty * price;

                      return (
                        <TableRow
                          key={field.id}
                          className="border-border hover:bg-muted/30"
                        >
                          <TableCell className="py-3">
                            <InventoryCombobox
                              value={watchedItems[index]?.description || ""}
                              onChange={(val) =>
                                form.setValue(`items.${index}.description`, val)
                              }
                              items={inventoryItems.filter((i) =>
                                isAcCategory(i.category),
                              )}
                              loading={loadingInventory}
                            />
                          </TableCell>
                          <TableCell className="py-3 w-32">
                            <Input
                              {...form.register(`items.${index}.quantity`, {
                                valueAsNumber: true,
                              })}
                              type="number"
                              min="1"
                              step="1"
                              onKeyDown={(e) => { if (e.key === "." || e.key === ",") e.preventDefault() }}
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-40">
                            <Input
                              {...form.register(`items.${index}.unitPrice`, {
                                valueAsNumber: true,
                              })}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-36 text-right font-medium text-foreground pr-4">
                            {formatAmountWithCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="py-2 w-10">
                            {fields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteClick(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex justify-end gap-4">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium text-foreground">
                      {formatAmountWithCurrency(acSubtotal)}
                    </span>
                  </div>
                  {isIndia && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Tax ({TAX_RATE}% GST)
                      </span>
                      <span className="font-medium text-foreground">
                        {formatAmountWithCurrency(acTax)}
                      </span>
                    </div>
                  )}
                  <Separator className="bg-border" />
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">
                      {formatAmountWithCurrency(acTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Other Inventory Line Items */}
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-foreground">
                    Other Inventory
                  </CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Other inventory items for this quotation
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendOther({
                      description: "",
                      quantity: 1,
                      unitPrice: "" as any,
                      total: 0,
                    })
                  }
                  className="border-border text-foreground hover:bg-accent"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">
                        Description <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-32 text-center">
                        Quantity <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-40 text-center">
                        Rate <span className="text-red-500">*</span>
                      </TableHead>
                      <TableHead className="text-muted-foreground w-36 text-right pr-4">
                        Amount
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {otherFields.map((field, index) => {
                      const qty =
                        Number(watchedOtherItems[index]?.quantity) || 0;
                      const price =
                        Number(watchedOtherItems[index]?.unitPrice) || 0;
                      const lineTotal = qty * price;
                      return (
                        <TableRow
                          key={field.id}
                          className="border-border hover:bg-muted/30"
                        >
                          <TableCell className="py-3">
                            <InventoryCombobox
                              value={
                                watchedOtherItems[index]?.description || ""
                              }
                              onChange={(val) =>
                                form.setValue(
                                  `otherItems.${index}.description`,
                                  val,
                                )
                              }
                              items={inventoryItems.filter(
                                (i) => !isAcCategory(i.category),
                              )}
                              loading={loadingInventory}
                            />
                          </TableCell>
                          <TableCell className="py-3 w-32">
                            <Input
                              {...form.register(
                                `otherItems.${index}.quantity`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="1"
                              step="1"
                              onKeyDown={(e) => { if (e.key === "." || e.key === ",") e.preventDefault() }}
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-40">
                            <Input
                              {...form.register(
                                `otherItems.${index}.unitPrice`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-36 text-right font-medium text-foreground pr-4">
                            {formatAmountWithCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="py-2 w-10">
                            {otherFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeOther(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex justify-end gap-4">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium text-foreground">
                      {formatAmountWithCurrency(otherSubtotal)}
                    </span>
                  </div>
                  {isIndia && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Tax ({TAX_RATE}% GST)
                      </span>
                      <span className="font-medium text-foreground">
                        {formatAmountWithCurrency(otherTax)}
                      </span>
                    </div>
                  )}
                  <Separator className="bg-border" />
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">
                      {formatAmountWithCurrency(otherTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Labour & Installation */}
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-foreground">
                    Labour & Installation
                  </CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Labour, installation, and workforce charges
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendLabour({
                      description: "",
                      quantity: 1,
                      unitPrice: "" as any,
                      total: 0,
                    })
                  }
                  className="border-border text-foreground hover:bg-accent"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">
                        Description
                      </TableHead>
                      <TableHead className="text-muted-foreground w-32 text-center">
                        Quantity
                      </TableHead>
                      <TableHead className="text-muted-foreground w-40 text-center">
                        Rate
                      </TableHead>
                      <TableHead className="text-muted-foreground w-36 text-right pr-4">
                        Amount
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {labourFields.map((field, index) => {
                      const qty =
                        Number(watchedLabourItems[index]?.quantity) || 0;
                      const price =
                        Number(watchedLabourItems[index]?.unitPrice) || 0;
                      const lineTotal = qty * price;
                      return (
                        <TableRow
                          key={field.id}
                          className="border-border hover:bg-muted/30"
                        >
                          <TableCell className="py-3">
                            <Input
                              {...form.register(
                                `labourItems.${index}.description`,
                              )}
                              placeholder="e.g. Installation charges, labour cost..."
                              className="bg-background border-border text-foreground"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-32">
                            <Input
                              {...form.register(
                                `labourItems.${index}.quantity`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="1"
                              step="1"
                              onKeyDown={(e) => { if (e.key === "." || e.key === ",") e.preventDefault() }}
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-40">
                            <Input
                              {...form.register(
                                `labourItems.${index}.unitPrice`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-36 text-right font-medium text-foreground pr-4">
                            {formatAmountWithCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="py-2 w-10">
                            {labourFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeLabour(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex justify-end gap-4">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium text-foreground">
                      {formatAmountWithCurrency(labourSubtotal)}
                    </span>
                  </div>
                  <Separator className="bg-border" />
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">
                      {formatAmountWithCurrency(labourSubtotal)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Transportation & Freight */}
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-foreground">
                    Transportation & Freight
                  </CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Delivery, freight, and logistics charges
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendTransport({
                      description: "",
                      quantity: 1,
                      unitPrice: "" as any,
                      total: 0,
                    })
                  }
                  className="border-border text-foreground hover:bg-accent"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">
                        Description
                      </TableHead>
                      <TableHead className="text-muted-foreground w-32 text-center">
                        Quantity
                      </TableHead>
                      <TableHead className="text-muted-foreground w-40 text-center">
                        Rate
                      </TableHead>
                      <TableHead className="text-muted-foreground w-36 text-right pr-4">
                        Amount
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transportFields.map((field, index) => {
                      const qty =
                        Number(watchedTransportItems[index]?.quantity) || 0;
                      const price =
                        Number(watchedTransportItems[index]?.unitPrice) || 0;
                      const lineTotal = qty * price;
                      return (
                        <TableRow
                          key={field.id}
                          className="border-border hover:bg-muted/30"
                        >
                          <TableCell className="py-3">
                            <Input
                              {...form.register(
                                `transportItems.${index}.description`,
                              )}
                              placeholder="e.g. Delivery charges, freight cost..."
                              className="bg-background border-border text-foreground"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-32">
                            <Input
                              {...form.register(
                                `transportItems.${index}.quantity`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="1"
                              step="1"
                              onKeyDown={(e) => { if (e.key === "." || e.key === ",") e.preventDefault() }}
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-40">
                            <Input
                              {...form.register(
                                `transportItems.${index}.unitPrice`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-36 text-right font-medium text-foreground pr-4">
                            {formatAmountWithCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="py-2 w-10">
                            {transportFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeTransport(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex justify-end gap-4">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium text-foreground">
                      {formatAmountWithCurrency(transportSubtotal)}
                    </span>
                  </div>
                  <Separator className="bg-border" />
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">
                      {formatAmountWithCurrency(transportSubtotal)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Other Charges */}
          <Card className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-foreground">
                    Other Charges
                  </CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Site visit, commissioning, documentation, and miscellaneous
                    charges
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendCharge({
                      description: "",
                      quantity: 1,
                      unitPrice: "" as any,
                      total: 0,
                    })
                  }
                  className="border-border text-foreground hover:bg-accent"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">
                        Description
                      </TableHead>
                      <TableHead className="text-muted-foreground w-32 text-center">
                        Quantity
                      </TableHead>
                      <TableHead className="text-muted-foreground w-40 text-center">
                        Rate
                      </TableHead>
                      <TableHead className="text-muted-foreground w-36 text-right pr-4">
                        Amount
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {chargeFields.map((field, index) => {
                      const qty =
                        Number(watchedChargeItems[index]?.quantity) || 0;
                      const price =
                        Number(watchedChargeItems[index]?.unitPrice) || 0;
                      const lineTotal = qty * price;
                      return (
                        <TableRow
                          key={field.id}
                          className="border-border hover:bg-muted/30"
                        >
                          <TableCell className="py-3">
                            <Input
                              {...form.register(
                                `chargeItems.${index}.description`,
                              )}
                              placeholder="e.g. Site visit charges, commissioning fee..."
                              className="bg-background border-border text-foreground"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-32">
                            <Input
                              {...form.register(
                                `chargeItems.${index}.quantity`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="1"
                              step="1"
                              onKeyDown={(e) => { if (e.key === "." || e.key === ",") e.preventDefault() }}
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-40">
                            <Input
                              {...form.register(
                                `chargeItems.${index}.unitPrice`,
                                { valueAsNumber: true },
                              )}
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="bg-background border-border text-foreground text-center w-full"
                            />
                          </TableCell>
                          <TableCell className="py-3 w-36 text-right font-medium text-foreground pr-4">
                            {formatAmountWithCurrency(lineTotal)}
                          </TableCell>
                          <TableCell className="py-2 w-10">
                            {chargeFields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeCharge(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex justify-end gap-4">
                <div className="w-72 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium text-foreground">
                      {formatAmountWithCurrency(chargesSubtotal)}
                    </span>
                  </div>
                  <Separator className="bg-border" />
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">
                      {formatAmountWithCurrency(chargesSubtotal)}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Grand Total */}
          <Card className="bg-card border-border">
            <CardContent className="pt-6">
              <div className="flex flex-col gap-4">
                {/* Discount Input */}
                <div className="flex items-center justify-between gap-3 p-3 bg-muted/40 rounded-lg border border-border">
                  <Label className="text-sm font-medium text-foreground whitespace-nowrap">
                    Discount
                  </Label>
                  <div className="flex items-center gap-2">
                    <Select
                      value={discountType}
                      onValueChange={(v) =>
                        setDiscountType(v as "percentage" | "flat")
                      }
                    >
                      <SelectTrigger className="w-36 h-9 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage</SelectItem>
                        <SelectItem value="flat">Flat Amount</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min={0}
                      step={discountType === "percentage" ? 1 : 100}
                      value={discountValue || ""}
                      onChange={(e) =>
                        setDiscountValue(Number(e.target.value) || 0)
                      }
                      placeholder={discountType === "percentage" ? "0" : "0.00"}
                      className="w-28 h-9 bg-background border-border text-foreground"
                    />
                    <span className="text-sm text-muted-foreground w-4">
                      {discountType === "percentage" ? "%" : ""}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <div className="w-72 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Grand Subtotal
                      </span>
                      <span className="font-medium text-foreground">
                        {formatAmountWithCurrency(grandSubtotal)}
                      </span>
                    </div>
                    {isIndia && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Tax ({TAX_RATE}% GST)
                        </span>
                        <span className="font-medium text-foreground">
                          {formatAmountWithCurrency(grandTax)}
                        </span>
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>
                          Discount{" "}
                          {discountType === "percentage"
                            ? `(${discountValue}%)`
                            : ""}
                        </span>
                        <span>
                          - {formatAmountWithCurrency(discountAmount)}
                        </span>
                      </div>
                    )}
                    <Separator className="bg-border" />
                    <div className="flex justify-between text-lg font-bold">
                      <span className="text-foreground">Grand Total</span>
                      <span className="text-foreground">
                        {formatAmountWithCurrency(grandTotal)}
                      </span>
                    </div>
                    {budgetValue > 0 && (
                      <div
                        className={`flex justify-between text-sm font-semibold pt-2 border-t ${budgetExceeded ? "border-red-200 text-red-600" : "border-green-200 text-green-600"}`}
                      >
                        <span>
                          {budgetExceeded ? "Over Budget" : "Remaining Budget"}
                        </span>
                        <span>
                          {budgetExceeded
                            ? `+ ${formatAmountWithCurrency(grandTotal - budgetValue)}`
                            : formatAmountWithCurrency(budgetRemaining!)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Additional Notes */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Additional Notes
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Optional notes or terms to include in the quotation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Add any additional notes, terms, or special conditions..."
                        rows={4}
                        className="bg-background border-border text-foreground resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Terms & Conditions */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Terms & Conditions
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Customize the terms and conditions that will appear in the PDF
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="termsAndConditions"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Enter terms and conditions..."
                        rows={5}
                        className="bg-background border-border text-foreground resize-none font-mono text-sm"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/quotations")}
              className="border-border text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => {
                submitActionRef.current = "draft";
                form.handleSubmit(onSubmit)();
              }}
              className="border-border text-foreground"
            >
              {loading && submitActionRef.current === "draft"
                ? "Saving..."
                : "Save as Draft"}
            </Button>
            <Button
              type="button"
              disabled={loading}
              onClick={handlePublishClick}
            >
              {loading && submitActionRef.current === "sent"
                ? "Generating..."
                : "Generate Quotation"}
            </Button>
          </div>
        </form>
      </Form>

      {/* No Budget Confirmation Dialog */}
      <Dialog
        open={showNoBudgetConfirm}
        onOpenChange={(o) => {
          if (!o) setShowNoBudgetConfirm(false);
        }}
      >
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <span className="text-amber-600 text-xl">⚠</span>
              </div>
              <DialogTitle className="text-foreground text-lg">
                No Budget Set
              </DialogTitle>
            </div>
            <DialogDescription asChild>
              <div className="text-sm text-muted-foreground space-y-3 pt-1">
                <p>You are publishing this quotation without a budget set.</p>
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Budget</span>
                    <span className="font-semibold text-foreground">
                      {formatAmountWithCurrency(0)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm border-t border-border pt-2">
                    <span className="text-muted-foreground">Items Total</span>
                    <span className="font-semibold text-foreground">
                      {formatAmountWithCurrency(grandTotal)}
                    </span>
                  </div>
                </div>
                <p>Do you still want to publish this quotation?</p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowNoBudgetConfirm(false)}
              className="border-border text-foreground"
            >
              No, Go Back
            </Button>
            <Button
              onClick={async () => {
                setShowNoBudgetConfirm(false);
                if (pendingSubmitDataRef.current) {
                  const data = pendingSubmitDataRef.current;
                  pendingSubmitDataRef.current = null;
                  skipBudgetCheckRef.current = true;
                  await onSubmit(data);
                }
              }}
            >
              Yes, Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete line item confirmation */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Remove Line Item
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Are you sure you want to remove this line item?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteModal(false);
                setItemToDelete(null);
              }}
              className="border-border"
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Quotations"
        currentCount={0}
        limit={null}
        onUpgrade={() => setShowUpgradeModalState(false)}
      />

      <AddEnquiryModal
        open={showAddEnquiryModal}
        onClose={() => setShowAddEnquiryModal(false)}
        onEnquiryCreated={(newEnquiry) => {
          // Add to enquiries list, then useEffect will auto-select once state updates
          setEnquiries((prev) => [...prev, newEnquiry]);
          setPendingSelectEnquiryId(newEnquiry.id);
        }}
      />

      <AddPaymentTermModal
        open={showAddTermModal}
        onClose={() => setShowAddTermModal(false)}
        onCreated={(term) => {
          setPaymentTermsList((prev) => [...prev, term]);
          form.setValue("paymentTerms", term.label, { shouldDirty: true, shouldValidate: true });
        }}
        onUpdated={(term) => {
          setPaymentTermsList((prev) => prev.map((t) => (t.id === term.id ? term : t)));
        }}
        onDeleted={(id) => {
          setPaymentTermsList((prev) => prev.filter((t) => t.id !== id));
        }}
      />
    </div>
  );
}

"use client"

import { useState, useEffect, use } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ArrowLeft, Download, FileText, Pencil, Send, Mail } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import api from "@/lib/axios"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { CURRENCIES } from "@/lib/constants/preferences"
import { generateQuotationPDF, type QuotationPDFData } from "@/lib/utils/quotation-pdf"

interface QuotationItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  total: number
  section?: string | null
}

interface Enquiry {
  id: string
  enquiryNumber: string
  projectType: string
  projectDescription?: string
  budget?: number
  status: string
  notes?: string
  clientName: string
  clientEmail: string
  clientAddress?: string
}

interface Creator {
  id: string
  firstName: string
  lastName: string
}

interface CompanyInfo {
  name?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  website?: string
  logoUrl?: string
  taxRegistrationNumber?: string
}

interface Quotation {
  id: string
  quotationNumber: string
  clientName: string
  clientEmail?: string
  clientPhone?: string
  clientCompany?: string
  clientAddress?: string
  quotationDate: string
  dueDate: string
  paymentTerms?: string
  currency?: string
  budget?: number
  subtotal: number
  tax: number
  taxRate: number
  discountType?: string | null
  discountValue?: number | null
  total: number
  notes?: string
  termsAndConditions?: string
  status: string
  createdAt: string
  items: QuotationItem[]
  enquiry?: Enquiry | null
  creator?: Creator | null
  company?: CompanyInfo | null
}

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draft",
    className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  },
  sent: {
    label: "Sent",
    className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  },
  accepted: {
    label: "Accepted",
    className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  },
}

export default function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { preferences, formatDate } = usePreferences()

  const [quotation, setQuotation] = useState<Quotation | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloadingPDF, setDownloadingPDF] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [showEmailDialog, setShowEmailDialog] = useState(false)

  const formatAmountWithCurrency = (amount: number, currencyCode?: string | null) => {
    const code = currencyCode || preferences?.currency || "INR"
    const curr = CURRENCIES.find((c) => c.value === code)
    const symbol = curr?.symbol || "₹"
    const locale = code === "INR" ? "en-IN" : "en-US"
    return `${symbol}${Number(amount).toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }


  useEffect(() => {
    const fetchQuotation = async () => {
      try {
        setLoading(true)
        const response = await api.get(`/api/quotations/${id}`)
        if (response.data.success) {
          setQuotation(response.data.data)
        } else {
          toast.error("Quotation not found")
          router.push("/quotations")
        }
      } catch {
        toast.error("Failed to load quotation")
        router.push("/quotations")
      } finally {
        setLoading(false)
      }
    }
    fetchQuotation()
  }, [id, router])

  const handleDownloadPDF = async () => {
    if (!quotation) return
    setDownloadingPDF(true)
    try {
      const pdfData: QuotationPDFData = {
        quotationNumber: quotation.quotationNumber,
        quotationDate: quotation.quotationDate,
        dueDate: quotation.dueDate,
        paymentTerms: quotation.paymentTerms,
        currency: quotation.currency,
        clientName: quotation.clientName,
        clientEmail: quotation.clientEmail,
        clientPhone: quotation.clientPhone,
        clientCompany: quotation.clientCompany,
        clientAddress: quotation.clientAddress,
        budget: quotation.budget ? Number(quotation.budget) : undefined,
        enquiry: quotation.enquiry
          ? {
              enquiryNumber: quotation.enquiry.enquiryNumber,
              projectType: quotation.enquiry.projectType,
            }
          : null,
        items: quotation.items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          total: Number(item.total),
          section: item.section || undefined,
        })),
        subtotal: Number(quotation.subtotal),
        tax: Number(quotation.tax),
        taxRate: Number(quotation.taxRate),
        total: Number(quotation.total),
        notes: quotation.notes,
        termsAndConditions: quotation.termsAndConditions,
        company: quotation.company,
        preparedBy: quotation.creator
          ? `${quotation.creator.firstName} ${quotation.creator.lastName}`.trim()
          : undefined,
        dateFormat: preferences.dateFormat,
      }
      await generateQuotationPDF(pdfData)
      toast.success("PDF downloaded successfully")
    } catch {
      toast.error("Failed to generate PDF")
    } finally {
      setDownloadingPDF(false)
    }
  }

  const handlePublish = async () => {
    if (!quotation) return
    setPublishing(true)
    try {
      const res = await api.post(`/api/quotations/${id}/publish`)
      if (res.data.success) {
        toast.success("Quotation published successfully")
        setQuotation({ ...quotation, status: "sent" })
      } else {
        toast.error(res.data.error || "Failed to publish quotation")
      }
    } catch {
      toast.error("Failed to publish quotation")
    } finally {
      setPublishing(false)
    }
  }

  const handleSendEmail = async () => {
    if (!quotation) return
    setSendingEmail(true)
    try {
      const res = await api.post(`/api/quotations/${id}/send-email`)
      if (res.data.success) {
        toast.success(res.data.message || "Email sent successfully")
        setShowEmailDialog(false)
        if (quotation.status === "draft") setQuotation({ ...quotation, status: "sent" })
      } else {
        toast.error(res.data.error || "Failed to send email")
      }
    } catch {
      toast.error("Failed to send email")
    } finally {
      setSendingEmail(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.draft
    return (
      <Badge className={`text-sm font-medium px-3 py-1 ${config.className}`}>
        {config.label}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center">
          <Button variant="outline" size="sm" onClick={() => router.push("/quotations")} className="border-border">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Quotations
          </Button>
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-64" />
          <div className="h-48 bg-muted rounded" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    )
  }

  if (!quotation) return null

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div className="flex items-center">
        <Button variant="outline" size="sm" onClick={() => router.push("/quotations")} className="border-border">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Quotations
        </Button>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-foreground">{quotation.quotationNumber}</h1>
              {getStatusBadge(quotation.status)}
            </div>
            <p className="text-muted-foreground text-sm mt-0.5">
              Created on {formatDate(quotation.createdAt)}
              {quotation.creator && (
                <> by {quotation.creator.firstName} {quotation.creator.lastName}</>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {quotation.status === "draft" && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push(`/quotations/${id}/edit`)}
                className="border-border"
              >
                <Pencil className="h-4 w-4 mr-1.5" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handlePublish}
                disabled={publishing}
                className="border-green-500 text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950"
              >
                <Send className="h-4 w-4 mr-1.5" />
                {publishing ? "Publishing..." : "Publish"}
              </Button>
            </>
          )}
          {quotation.clientEmail && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEmailDialog(true)}
              className="border-border"
            >
              <Mail className="h-4 w-4 mr-1.5" />
              Send Email
            </Button>
          )}
          <Button onClick={handleDownloadPDF} disabled={downloadingPDF} size="sm" className="flex items-center gap-1.5">
            <Download className="h-4 w-4" />
            {downloadingPDF ? "Generating..." : "Download PDF"}
          </Button>
        </div>
      </div>

      {/* Send Email Confirmation Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Send Quotation Email</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Send quotation <strong>{quotation.quotationNumber}</strong> to{" "}
              <strong>{quotation.clientEmail}</strong>?
              {quotation.status === "draft" && (
                <span className="block mt-1 text-amber-600 dark:text-amber-400 text-xs">
                  Note: The quotation status will be changed to &quot;Sent&quot; after sending.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailDialog(false)} className="border-border">
              Cancel
            </Button>
            <Button onClick={handleSendEmail} disabled={sendingEmail}>
              <Mail className="h-4 w-4 mr-1.5" />
              {sendingEmail ? "Sending..." : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quotation Info */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground text-base">Quotation Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <p className="text-muted-foreground font-medium">Quotation Number</p>
                <p className="text-foreground font-semibold mt-0.5">{quotation.quotationNumber}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Quotation Date</p>
                <p className="text-foreground mt-0.5">{formatDate(quotation.quotationDate)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Due Date</p>
                <p className="text-foreground mt-0.5">{formatDate(quotation.dueDate)}</p>
              </div>
              {quotation.paymentTerms && (
                <div>
                  <p className="text-muted-foreground font-medium">Payment Terms</p>
                  <p className="text-foreground mt-0.5">{quotation.paymentTerms} Days</p>
                </div>
              )}
              {quotation.currency && (
                <div>
                  <p className="text-muted-foreground font-medium">Currency</p>
                  <p className="text-foreground mt-0.5">{quotation.currency}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Bill To */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground text-base">Bill To</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-semibold text-foreground text-base">{quotation.clientName}</p>
            {quotation.clientEmail && (
              <p className="text-muted-foreground">{quotation.clientEmail}</p>
            )}
            {quotation.clientAddress && (
              <p className="text-muted-foreground whitespace-pre-line">{quotation.clientAddress}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Enquiry Details */}
      {quotation.enquiry && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground text-base">Enquiry Reference</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground font-medium">Enquiry Number</p>
                <p className="text-foreground font-semibold mt-0.5">{quotation.enquiry.enquiryNumber}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Project Type</p>
                <p className="text-foreground mt-0.5">{quotation.enquiry.projectType}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Budget</p>
                <p className="text-foreground mt-0.5">
                  {quotation.budget
                    ? formatAmountWithCurrency(Number(quotation.budget), quotation.currency)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Enquiry Status</p>
                <p className="text-foreground mt-0.5 capitalize">
                  {quotation.enquiry.status.split("_").join(" ")}
                </p>
              </div>
              {quotation.enquiry.notes && (
                <div className="col-span-2 md:col-span-4">
                  <p className="text-muted-foreground font-medium">Notes</p>
                  <p className="text-foreground mt-0.5">{quotation.enquiry.notes}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Line Items */}
      {(() => {
        const hasSections = quotation.items.some((i) => i.section === "ac" || i.section === "other" || i.section === "labour" || i.section === "transport" || i.section === "charges")
        const taxRate = Number(quotation.taxRate)
        const isIndianCurrency = (quotation.currency || preferences?.currency || "INR") === "INR"

        const renderItemTable = (items: QuotationItem[]) => (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-muted/50">
                  <TableHead className="text-muted-foreground">Description</TableHead>
                  <TableHead className="text-muted-foreground text-right">Qty</TableHead>
                  <TableHead className="text-muted-foreground text-right">Rate</TableHead>
                  <TableHead className="text-muted-foreground text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id} className="border-border hover:bg-muted/50">
                    <TableCell className="text-foreground">{item.description}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{Number(item.quantity)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatAmountWithCurrency(Number(item.unitPrice), quotation.currency)}
                    </TableCell>
                    <TableCell className="text-right font-medium text-foreground">
                      {formatAmountWithCurrency(Number(item.total), quotation.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )

        const renderSectionTotals = (items: QuotationItem[]) => {
          const subtotal = items.reduce((s, i) => s + Number(i.total), 0)
          const tax = taxRate > 0 && isIndianCurrency ? Math.round(subtotal * (taxRate / 100) * 100) / 100 : 0
          const total = subtotal + tax
          return (
            <div className="mt-4 flex justify-end">
              <div className="w-64 space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium text-foreground">{formatAmountWithCurrency(subtotal, quotation.currency)}</span>
                </div>
                {taxRate > 0 && isIndianCurrency && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax ({taxRate}% GST)</span>
                    <span className="font-medium text-foreground">{formatAmountWithCurrency(tax, quotation.currency)}</span>
                  </div>
                )}
                <Separator className="bg-border" />
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-foreground">Total</span>
                  <span className="text-foreground">{formatAmountWithCurrency(total, quotation.currency)}</span>
                </div>
              </div>
            </div>
          )
        }

        if (!hasSections) {
          return (
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground text-base">Line Items</CardTitle>
              </CardHeader>
              <CardContent>
                {renderItemTable(quotation.items)}
                <div className="mt-6 flex justify-end">
                  <div className="w-72 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-medium text-foreground">{formatAmountWithCurrency(Number(quotation.subtotal), quotation.currency)}</span>
                    </div>
                    {taxRate > 0 && isIndianCurrency && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Tax ({taxRate}% GST)</span>
                        <span className="font-medium text-foreground">{formatAmountWithCurrency(Number(quotation.tax), quotation.currency)}</span>
                      </div>
                    )}
                    {quotation.discountValue && Number(quotation.discountValue) > 0 ? (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Discount {quotation.discountType === "percentage" ? `(${Number(quotation.discountValue)}%)` : ""}</span>
                        <span>- {formatAmountWithCurrency(
                          quotation.discountType === "percentage"
                            ? Math.round(Number(quotation.subtotal) * (Number(quotation.discountValue) / 100) * 100) / 100
                            : Number(quotation.discountValue),
                          quotation.currency
                        )}</span>
                      </div>
                    ) : null}
                    <Separator className="bg-border" />
                    <div className="flex justify-between text-base font-bold">
                      <span className="text-foreground">Total</span>
                      <span className="text-foreground">{formatAmountWithCurrency(Number(quotation.total), quotation.currency)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        }

        const acItems = quotation.items.filter((i) => i.section === "ac")
        const otherItems = quotation.items.filter((i) => i.section === "other")
        const labourItems = quotation.items.filter((i) => i.section === "labour")
        const transportItems = quotation.items.filter((i) => i.section === "transport")
        const chargesItems = quotation.items.filter((i) => i.section === "charges")

        const renderNoTaxSectionTotals = (items: QuotationItem[]) => {
          const subtotal = items.reduce((s, i) => s + Number(i.total), 0)
          return (
            <div className="mt-4 flex justify-end">
              <div className="w-64 space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium text-foreground">{formatAmountWithCurrency(subtotal, quotation.currency)}</span>
                </div>
                <Separator className="bg-border" />
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-foreground">Total</span>
                  <span className="text-foreground">{formatAmountWithCurrency(subtotal, quotation.currency)}</span>
                </div>
              </div>
            </div>
          )
        }

        return (
          <>
            {acItems.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground text-base">AC / VRF / VRV Systems</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderItemTable(acItems)}
                  {renderSectionTotals(acItems)}
                </CardContent>
              </Card>
            )}

            {otherItems.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground text-base">Other Inventory</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderItemTable(otherItems)}
                  {renderSectionTotals(otherItems)}
                </CardContent>
              </Card>
            )}

            {labourItems.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground text-base">Labour & Installation</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderItemTable(labourItems)}
                  {renderNoTaxSectionTotals(labourItems)}
                </CardContent>
              </Card>
            )}

            {transportItems.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground text-base">Transportation & Freight</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderItemTable(transportItems)}
                  {renderNoTaxSectionTotals(transportItems)}
                </CardContent>
              </Card>
            )}

            {chargesItems.length > 0 && (
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground text-base">Other Charges</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderItemTable(chargesItems)}
                  {renderNoTaxSectionTotals(chargesItems)}
                </CardContent>
              </Card>
            )}

            {/* Grand Total */}
            <Card className="bg-card border-border">
              <CardContent className="pt-6">
                <div className="flex justify-end">
                  <div className="w-72 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Grand Subtotal</span>
                      <span className="font-medium text-foreground">{formatAmountWithCurrency(Number(quotation.subtotal), quotation.currency)}</span>
                    </div>
                    {taxRate > 0 && isIndianCurrency && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Tax ({taxRate}% GST)</span>
                        <span className="font-medium text-foreground">{formatAmountWithCurrency(Number(quotation.tax), quotation.currency)}</span>
                      </div>
                    )}
                    {quotation.discountValue && Number(quotation.discountValue) > 0 ? (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Discount {quotation.discountType === "percentage" ? `(${Number(quotation.discountValue)}%)` : ""}</span>
                        <span>- {formatAmountWithCurrency(
                          quotation.discountType === "percentage"
                            ? Math.round(Number(quotation.subtotal) * (Number(quotation.discountValue) / 100) * 100) / 100
                            : Number(quotation.discountValue),
                          quotation.currency
                        )}</span>
                      </div>
                    ) : null}
                    <Separator className="bg-border" />
                    {quotation.budget && Number(quotation.budget) > 0 ? (
                      <>
                        <div className="flex justify-between text-base font-bold">
                          <span className="text-foreground">Grand Total</span>
                          <span className="text-foreground">{formatAmountWithCurrency(Number(quotation.total), quotation.currency)}</span>
                        </div>
                        <Separator className="bg-border" />
                        <div className="flex justify-between text-base font-bold">
                          <span className={Number(quotation.budget) - Number(quotation.total) >= 0 ? "text-green-600" : "text-red-600"}>
                            {Number(quotation.budget) - Number(quotation.total) >= 0 ? "Remaining Budget" : "Over Budget"}
                          </span>
                          <span className={Number(quotation.budget) - Number(quotation.total) >= 0 ? "text-green-600" : "text-red-600"}>
                            {formatAmountWithCurrency(Math.abs(Number(quotation.budget) - Number(quotation.total)), quotation.currency)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-base font-bold">
                        <span className="text-foreground">Grand Total</span>
                        <span className="text-foreground">{formatAmountWithCurrency(Number(quotation.total), quotation.currency)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )
      })()}

      {/* Notes */}
      {quotation.notes && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground text-base">Additional Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground text-sm whitespace-pre-line">{quotation.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

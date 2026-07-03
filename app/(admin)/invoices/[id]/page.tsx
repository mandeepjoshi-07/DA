'use client'

import { useState, useEffect } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Textarea } from '@/components/ui/textarea'
import { LoadingSkeleton } from '@/components/ui/loading-skeleton'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Edit,
  Download,
  CreditCard,
  Copy,
  Send,
  FileText,
  Calendar,
  Building,
  Loader2,
  ExternalLink,
  File,
  User
} from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { InvoiceService, type Invoice } from '@/lib/services/invoice.service'
import { ReactPDFGenerator } from '@/lib/utils/react-pdf-generator.jsx'
import type { InvoicePDFData } from '@/lib/utils/pdf-generator'
import {
  formatToPrecision,
  CalculationType
} from '@/lib/constants/decimal-precision'
import { useFormatting } from '@/lib/hooks/use-formatting'
import { usePreferences } from '@/lib/contexts/preferences-context'
import { CURRENCIES } from '@/lib/constants/preferences'

const invoiceService = new InvoiceService()

export default function InvoiceViewPage () {
  const params = useParams()
  const router = useRouter()
  const { formatDate } = useFormatting()
  const { preferences } = usePreferences()

  const formatCurrency = (amount: number) => {
    const code = (invoice as any)?.currency || preferences?.currency || 'INR'
    const curr = CURRENCIES.find(c => c.value === code)
    const symbol = curr?.symbol || '₹'
    const locale = code === 'INR' ? 'en-IN' : 'en-US'
    return `${symbol}${Number(amount).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
  const [invoice, setInvoice] = useState<Invoice | null>(null) as any
  const [payments, setPayments] = useState<any[]>([])
  const [totalReceived, setTotalReceived] = useState(0)
  const [remainingAmount, setRemainingAmount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingTaxConfig, setLoadingTaxConfig] = useState(true)
  const [taxConfig, setTaxConfig] = useState<{
    taxRateDefault?: number
    taxType?: string
    taxCurrency?: string
    taxCountry?: string
  } | null>(null)
  const [paymentsLoading, setPaymentsLoading] = useState(false)
  const [addingPayment, setAddingPayment] = useState(false)
  const [markingAsPaid, setMarkingAsPaid] = useState(false)
  const [markPaidDialog, setMarkPaidDialog] = useState(false)
  const [addPaymentDialog, setAddPaymentDialog] = useState(false)
  const [deletePaymentId, setDeletePaymentId] = useState<string | null>(null)
  const [deletingPayment, setDeletingPayment] = useState(false)
  const [paymentData, setPaymentData] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: '',
    paymentReference: '',
    notes: ''
  })
  const [partialPaymentData, setPartialPaymentData] = useState({
    paymentAmount: 0,
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: '',
    paymentReference: '',
    notes: ''
  })

  const invoiceId = params.id as string

  // Fetch payments for the invoice
  const fetchPayments = async () => {
    try {
      setPaymentsLoading(true)
      const response = await fetch(`/api/payments?invoiceId=${invoiceId}`)
      const data = await response.json()

      if (data.success) {
        setPayments(data.data.payments)
        setTotalReceived(data.data.totalReceived)
        setRemainingAmount(data.data.remainingAmount)
      }
    } catch (error) {
      console.error('Error fetching payments:', error)
    } finally {
      setPaymentsLoading(false)
    }
  }

  useEffect(() => {
    if (invoiceId) {
      loadInvoice()
      fetchPayments()
    }
  }, [invoiceId])

  // Load tax configuration
  useEffect(() => {
    const loadTaxConfig = async () => {
      try {
        setLoadingTaxConfig(true)
        const response = await fetch('/api/company/tax-config')
        const data = await response.json()

        if (data.success && data.data) {
          setTaxConfig(data.data)
        } else {
          setTaxConfig(null)
        }
      } catch (error) {
        console.error('Failed to fetch tax configuration:', error)
        setTaxConfig(null)
      } finally {
        setLoadingTaxConfig(false)
      }
    }
    loadTaxConfig()
  }, [])

  const loadInvoice = async () => {
    try {
      setLoading(true)
      const response: any = await invoiceService.getInvoice(invoiceId)
      console.log(response.data, '------------')
      if (response.data.success || response?.data?.data) {
        setInvoice(response.data.data)
      } else {
        toast.error('Failed to load invoice')
      }
    } catch (error) {
      toast.error('Failed to load invoice')
    } finally {
      setLoading(false)
    }
  }

  const handleMarkAsPaid = async () => {
    if (!invoice) return

    try {
      setMarkingAsPaid(true)
      const response = await fetch(`/api/invoices/${invoice.id}/mark-paid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(paymentData)
      })

      const data = await response.json()

      if (data.success) {
        toast.success(data.message || 'Invoice marked as paid successfully.')
        setMarkPaidDialog(false)
        setPaymentData({
          paymentDate: new Date().toISOString().split('T')[0],
          paymentMethod: '',
          paymentReference: '',
          notes: ''
        })
        loadInvoice()
        fetchPayments() // Refresh payments
      } else {
        toast.error(data.error || 'Failed to mark invoice as paid')
      }
    } catch (error) {
      console.error('Error marking invoice as paid:', error)
      toast.error('Failed to mark invoice as paid')
    } finally {
      setMarkingAsPaid(false)
    }
  }

  const handleAddPayment = async () => {
    if (
      !invoice ||
      !partialPaymentData.paymentAmount ||
      !partialPaymentData.paymentMethod
    )
      return

    try {
      setAddingPayment(true)
      const response = await fetch(`/api/invoices/${invoice.id}/add-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(partialPaymentData)
      })

      const data = await response.json()

      if (data.success) {
        toast.success(data.message || 'Payment recorded successfully.')
        setAddPaymentDialog(false)
        setPartialPaymentData({
          paymentAmount: 0,
          paymentDate: new Date().toISOString().split('T')[0],
          paymentMethod: '',
          paymentReference: '',
          notes: ''
        })
        loadInvoice()
        fetchPayments() // Refresh payments
      } else {
        toast.error(data.error || 'Failed to record payment')
      }
    } catch (error) {
      console.error('Error adding payment:', error)
      toast.error('Failed to record payment')
    } finally {
      setAddingPayment(false)
    }
  }

  const handleDuplicate = async () => {
    if (!invoice) return

    try {
      const response: any = await invoiceService.duplicateInvoice(invoice.id)

      if (response.data.success) {
        toast.success('Invoice duplicated successfully')
        router.push('/invoices')
      } else {
        toast.error(response.data.error || 'Failed to duplicate invoice')
      }
    } catch (error) {
      toast.error('Failed to duplicate invoice')
    }
  }

  const handleDeletePayment = async (paymentId: string) => {
    try {
      setDeletingPayment(true)
      const response = await fetch(`/api/payments/${paymentId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'delete' })
      })

      const data = await response.json()

      if (data.success) {
        toast.success('Payment deleted successfully')
        setDeletePaymentId(null)
        fetchPayments()
        loadInvoice()
      } else {
        toast.error(data.error || 'Failed to delete payment')
      }
    } catch (error) {
      console.error('Error deleting payment:', error)
      toast.error('Failed to delete payment')
    } finally {
      setDeletingPayment(false)
    }
  }

  const handleDownloadPDF = async () => {
    if (!invoice) return

    try {
      // Debug logging
      console.log('React PDF Debug:', {
        total: invoice.total,
        totalReceived: totalReceived,
        remainingAmount: remainingAmount,
        invoiceData: invoice
      })

      // Use real company data from the API response
      const invoiceWithCompany: InvoicePDFData = {
        ...invoice,
        receivedAmount: totalReceived, // Use the calculated total received amount
        company: {
          name: invoice.company?.name || 'Company Name',
          email: invoice.company?.email || 'info@company.com',
          phone: invoice.company?.phone || '',
          address: invoice.company?.address || '',
          logo: invoice.company?.logoUrl || '', // Use the actual logo URL from the API
          logoUrl: invoice.company?.logoUrl || '', // Also set logoUrl for compatibility
          currency: preferences.currency // Use the current currency preference
        },
        dateFormat: preferences.dateFormat,
      }

      await ReactPDFGenerator.downloadInvoicePDFBackend(invoiceWithCompany)

      toast.success('PDF downloaded successfully')
    } catch (error) {
      console.error('React PDF generation error:', error)
      toast.error('Failed to generate PDF')
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'default'
      case 'sent':
        return 'secondary'
      case 'draft':
        return 'outline'
      case 'overdue':
        return 'destructive'
      case 'cancelled':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  const formatStatus = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  if (loading) {
    return <LoadingSkeleton />
  }

  if (!invoice) {
    return (
      <div className='space-y-6'>
        <div className='flex items-center gap-4'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => router.push('/invoices')}
          >
            <ArrowLeft className='mr-2 h-4 w-4' />
            Back to Invoices
          </Button>
          <div>
            <h1 className='text-3xl font-bold tracking-tight'>
              Invoice Not Found
            </h1>
            <p className='text-muted-foreground'>
              The requested invoice could not be found.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      {/* Back Button - Above Heading */}
      <div className='flex items-center'>
        <Button
          variant='outline'
          size='sm'
          onClick={() => router.push('/invoices')}
        >
          <ArrowLeft className='mr-2 h-4 w-4' />
          Back to Invoices
        </Button>
      </div>

      {/* Header with Actions */}
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div className='min-w-0 flex-1'>
          <div className='flex items-center gap-3 flex-wrap'>
            <h1 className='text-2xl sm:text-3xl font-bold tracking-tight truncate'>
              Invoice {invoice.invoiceNumber}
            </h1>
            {(() => {
              const t = (invoice as any).invoiceType || "PROJECT"
              const map: Record<string, { label: string; className: string }> = {
                PROJECT:    { label: "Project",    className: "bg-blue-100 text-blue-700" },
                INDIVIDUAL: { label: "Individual", className: "bg-green-100 text-green-700" },
                SERVICE:    { label: "Service (AMC)", className: "bg-orange-100 text-orange-700" },
              }
              const { label, className } = map[t] || map.PROJECT
              return <Badge className={className}>{label}</Badge>
            })()}
          </div>
          <p className='text-muted-foreground'>
            View and manage invoice details
          </p>
        </div>
        {invoice.status?.toLowerCase() !== 'cancelled' && (
          <div className='flex flex-wrap gap-2'>
            <Button variant='outline' onClick={handleDownloadPDF} size='sm'>
              <Download className='mr-2 h-4 w-4' />
              Download PDF
            </Button>
            <Button variant='outline' onClick={handleDuplicate} size='sm'>
              <Copy className='mr-2 h-4 w-4' />
              Duplicate
            </Button>
            {invoice.status !== 'paid' && invoice.status !== 'partially_paid' && (
              <Button
                variant='outline'
                onClick={() =>
                  router.push(`/invoices/${invoice.id}/edit`)
                }
                size='sm'
              >
                <Edit className='mr-2 h-4 w-4' />
                Edit
              </Button>
            )}
            {invoice.status !== 'paid' && (
              <>
                <Button
                  variant='outline'
                  onClick={() => {
                    setPartialPaymentData({
                      paymentAmount: remainingAmount,
                      paymentDate: new Date().toISOString().split('T')[0],
                      paymentMethod: '',
                      paymentReference: '',
                      notes: ''
                    })
                    setAddPaymentDialog(true)
                  }}
                  size='sm'
                >
                  <CreditCard className='mr-2 h-4 w-4' />
                  Add Payment
                </Button>
                <Button onClick={() => setMarkPaidDialog(true)} size='sm'>
                  <CreditCard className='mr-2 h-4 w-4' />
                  Mark as Paid
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <div className='grid gap-6 lg:grid-cols-3'>
        {/* Invoice Details */}
        <div className='lg:col-span-2 space-y-6'>
          {/* Company Information */}
          {invoice.company && (
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-3'>
                  {invoice.company.logoUrl && (
                    <img
                      src={invoice.company.logoUrl}
                      alt='Company Logo'
                      className='h-12 w-auto object-contain'
                    />
                  )}
                  <span>Company Details</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                  <div className='space-y-2'>
                    <div className='text-sm text-muted-foreground'>
                      Company Name
                    </div>
                    <div className='font-medium text-lg'>
                      {invoice.company.name}
                    </div>
                  </div>
                  <div className='space-y-2'>
                    <div className='text-sm text-muted-foreground'>Email</div>
                    <div className='font-medium'>{invoice.company.email}</div>
                  </div>
                  {invoice.company.phone && (
                    <div className='space-y-2'>
                      <div className='text-sm text-muted-foreground'>Phone</div>
                      <div className='font-medium'>{invoice.company.phone}</div>
                    </div>
                  )}
                  {invoice.company.website && (
                    <div className='space-y-2'>
                      <div className='text-sm text-muted-foreground'>
                        Website
                      </div>
                      <div className='font-medium'>
                        <a
                          href={
                            invoice.company.website.startsWith('http')
                              ? invoice.company.website
                              : `https://${invoice.company.website}`
                          }
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-blue-600 hover:underline'
                        >
                          {invoice.company.website}
                        </a>
                      </div>
                    </div>
                  )}
                  {invoice.company.address && (
                    <div className='space-y-2 md:col-span-2'>
                      <div className='text-sm text-muted-foreground'>
                        Address
                      </div>
                      <div className='font-medium whitespace-pre-line'>
                        {invoice.company.address}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Header Information */}
          <Card>
            <CardHeader>
              <div className='flex justify-between items-start'>
                <div>
                  <CardTitle className='text-2xl'>
                    Invoice {invoice.invoiceNumber}
                  </CardTitle>
                  <CardDescription>
                    Created on {formatDate(invoice.createdAt)}
                  </CardDescription>
                </div>
                <Badge
                  variant={getStatusColor(invoice.status)}
                  className='text-sm'
                >
                  {invoice.status == 'partially_paid'
                    ? 'Partially Paid'
                    : formatStatus(invoice.status)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='grid grid-cols-2 gap-4'>
                <div className='space-y-2'>
                  <div className='flex items-center gap-2 text-sm text-muted-foreground'>
                    <Calendar className='h-4 w-4' />
                    Issue Date
                  </div>
                  <div className='font-medium'>
                    {formatDate(invoice.issueDate)}
                  </div>
                </div>
                <div className='space-y-2'>
                  <div className='flex items-center gap-2 text-sm text-muted-foreground'>
                    <Calendar className='h-4 w-4' />
                    Due Date
                  </div>
                  <div
                    className={`font-medium ${
                      invoice.status === 'overdue' ? 'text-red-600' : ''
                    }`}
                  >
                    {formatDate(invoice.dueDate)}
                  </div>
                </div>
              </div>

              {invoice.milestone && (
                <div className='space-y-2'>
                  <div className='text-sm text-muted-foreground'>
                    Milestone/Phase
                  </div>
                  <div className='font-medium'>{invoice.milestone}</div>
                </div>
              )}

              {invoice.paymentTerms && (
                <div className='space-y-2'>
                  <div className='text-sm text-muted-foreground'>
                    Payment Terms
                  </div>
                  <div className='font-medium'>
                    Net {invoice.paymentTerms} days
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Project & Client Information */}
          <Card>
            <CardHeader>
              <CardTitle>Project & Client Details</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              {invoice.project && (
                <div className='space-y-2'>
                  <div className='flex items-center gap-2 text-sm text-muted-foreground'>
                    <Building className='h-4 w-4' />
                    Project
                  </div>
                  <div className='font-medium'>{invoice.project.name}</div>
                </div>
              )}

              <Separator />

              <div className='space-y-2'>
                <div className='flex items-center gap-2 text-sm text-muted-foreground'>
                  <User className='h-4 w-4' />
                  Bill To
                </div>
                <div className='space-y-1'>
                  <div className='font-medium'>
                    {invoice.clientName || invoice.project?.clientName || '-'}
                  </div>
                  {(invoice.clientEmail || invoice.project?.clientEmail) && (
                    <div className='text-sm text-muted-foreground'>
                      {invoice.clientEmail || invoice.project?.clientEmail}
                    </div>
                  )}
                  {invoice.clientAddress && (
                    <div className='text-sm text-muted-foreground whitespace-pre-line'>
                      {invoice.clientAddress}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Items</CardTitle>
              <CardDescription>
                Services and materials included in this invoice
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead className='text-center'>Qty</TableHead>
                    <TableHead className='text-right'>Rate</TableHead>
                    <TableHead className='text-right'>Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items && invoice.items.length > 0 ? (
                    invoice.items.map((item: any, index: any) => (
                      <TableRow key={index}>
                        <TableCell>
                          <div>
                            <div className='font-medium'>
                              {item.description}
                            </div>
                            {item.inventoryItem && (
                              <div className='text-sm text-muted-foreground'>
                                SKU: {item.inventoryItem.sku} -{' '}
                                {item.inventoryItem.name}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className='text-center'>
                          {item.quantity}
                        </TableCell>
                        <TableCell className='text-right'>
                          {formatCurrency(Number(item.unitPrice))}
                        </TableCell>
                        <TableCell className='text-right font-medium'>
                          {formatCurrency(Number(item.total))}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className='text-center text-muted-foreground py-8'
                      >
                        No items found for this invoice
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>

              <Separator className='my-4' />

              {/* Totals */}
              <div className='flex justify-end'>
                <div className='w-80 space-y-2'>
                  <div className='flex justify-between'>
                    <span>Subtotal:</span>
                    <span>{formatCurrency(Number(invoice.subtotal))}</span>
                  </div>
                  {(() => {
                    // Use invoice tax if available, otherwise calculate from company tax config
                    const subtotal = Number(invoice.subtotal) || 0
                    const invoiceTaxRate =
                      invoice.taxRate !== undefined && invoice.taxRate !== null
                        ? invoice.taxRate
                        : null
                    const invoiceTaxAmount =
                      invoice.taxAmount && invoice.taxAmount > 0
                        ? Number(invoice.taxAmount)
                        : null
                    const invoiceTaxType = invoice.taxType || null

                    // Calculate from company tax config if invoice doesn't have tax
                    const companyTaxRate = taxConfig?.taxRateDefault || 0
                    const calculatedTax = subtotal * (companyTaxRate / 100)
                    const calculatedTaxAmount =
                      Math.round(calculatedTax * 100) / 100
                    const companyTaxType = taxConfig?.taxType || ''

                    // Determine which tax info to use
                    const displayTaxRate =
                      invoiceTaxRate !== null ? invoiceTaxRate : companyTaxRate
                    const displayTaxAmount =
                      invoiceTaxAmount !== null
                        ? invoiceTaxAmount
                        : calculatedTaxAmount
                    const displayTaxType = invoiceTaxType || companyTaxType

                    const isIndia = ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase()) && ((invoice as any)?.currency || preferences?.currency || "INR") === "INR"
                    // Show tax only for Indian companies with a configured rate
                    if (isIndia && (displayTaxRate > 0 || displayTaxAmount > 0)) {
                      return (
                        <div className='flex justify-between'>
                          <span>
                            Tax ({displayTaxRate}%
                            {displayTaxType ? ` ${displayTaxType}` : ''}):
                          </span>
                          <span>{formatCurrency(displayTaxAmount)}</span>
                        </div>
                      )
                    }
                    return null
                  })()}
                  <Separator />
                  <div className='flex justify-between font-bold text-lg'>
                    <span>Total Amount:</span>
                    <span>
                      {(() => {
                        // Calculate total: subtotal + tax (use invoice total if available, otherwise calculate)
                        const subtotal = Number(invoice.subtotal) || 0
                        const invoiceTaxAmount =
                          invoice.taxAmount && invoice.taxAmount > 0
                            ? Number(invoice.taxAmount)
                            : null
                        const companyTaxRate = taxConfig?.taxRateDefault || 0
                        const calculatedTax = subtotal * (companyTaxRate / 100)
                        const calculatedTaxAmount =
                          Math.round(calculatedTax * 100) / 100
                        const taxAmount =
                          invoiceTaxAmount !== null
                            ? invoiceTaxAmount
                            : calculatedTaxAmount
                        const total =
                          invoice.total !== undefined
                            ? Number(invoice.total)
                            : subtotal + taxAmount
                        return formatCurrency(total)
                      })()}
                    </span>
                  </div>
                  <div className='flex justify-between text-green-600 dark:text-green-400'>
                    <span>Received Amount:</span>
                    <span>{formatCurrency(totalReceived)}</span>
                  </div>
                  <Separator />
                  <div
                    className={`flex justify-between font-bold text-lg ${
                      remainingAmount > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-green-600 dark:text-green-400'
                    }`}
                  >
                    <span>Remaining Amount:</span>
                    <span>{formatCurrency(remainingAmount)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          {invoice.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className='text-sm whitespace-pre-line'>{invoice.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className='space-y-6'>
          {/* Payment Status */}
          <Card>
            <CardHeader>
              <div className='flex justify-between items-center'>
                <div>
                  <CardTitle className='text-2xl'>Payment Status</CardTitle>
                </div>
                <Badge
                  variant={getStatusColor(invoice.status)}
                  className='text-sm'
                >
                  {invoice.status == 'partially_paid'
                    ? 'Partially Paid'
                    : formatStatus(invoice.status)}
                </Badge>
              </div>
            </CardHeader>
         
            <CardContent className='space-y-4'>
              {/* <div className='text-center'>
                <Badge
                  variant={getStatusColor(invoice.status)}
                  className='text-lg px-4 py-2'
                >
                  {invoice.status == 'partially_paid'
                    ? 'Partially Paid'
                    : formatStatus(invoice.status)}
                </Badge>
              </div> */}

              {/* Payment Summary */}
              <div className='space-y-3 p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60'>
                <div className='grid grid-cols-1 gap-3'>
                  <div className='flex justify-between'>
                    <span className='text-sm text-muted-foreground'>
                      Total Amount:
                    </span>
                    <span className='font-medium'>
                      {formatCurrency(Number(invoice.total))}
                    </span>
                  </div>
                  <div className='flex justify-between'>
                    <span className='text-sm text-muted-foreground'>
                      Received Amount:
                    </span>
                    <span className='font-medium text-green-600 dark:text-green-400'>
                      {formatCurrency(totalReceived)}
                    </span>
                  </div>
                  <div className='flex justify-between'>
                    <span className='text-sm text-muted-foreground'>
                      Remaining Amount:
                    </span>
                    <span
                      className={`font-medium ${
                        remainingAmount > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-green-600 dark:text-green-400'
                      }`}
                    >
                      {formatCurrency(remainingAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {invoice.paymentDate && invoice.paymentMethod ? (
                <div className='space-y-3 p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900/60'>
                  <div className='font-medium text-green-800 dark:text-green-300'>
                    Payment Details
                  </div>
                  <div className='space-y-2 text-sm'>
                    <div>
                      <span className='text-muted-foreground'>Date:</span>{' '}
                      <span className='font-medium'>
                        {formatDate(invoice.paymentDate)}
                      </span>
                    </div>
                    <div>
                      <span className='text-muted-foreground'>Method:</span>{' '}
                      <span className='font-medium'>
                        {invoice.paymentMethod}
                      </span>
                    </div>
                    {invoice.paymentReference && (
                      <div>
                        <span className='text-muted-foreground'>
                          Reference:
                        </span>{' '}
                        <span className='font-medium'>
                          {invoice.paymentReference}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : remainingAmount > 0 ? (
                <div className='text-center text-blue-600 dark:text-blue-400 font-medium'>
                  Payment pending
                </div>
              ) : (
                <div className='text-center text-green-600 dark:text-green-400 font-medium'>
                  Fully paid
                </div>
              )}
            </CardContent>
          </Card>

          {/* Proof Documents Section */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <File className='h-5 w-5' />
                Proof Documents
              </CardTitle>
              <CardDescription>Supporting attachments for this invoice</CardDescription>
            </CardHeader>
            <CardContent>
              {invoice.documents && invoice.documents.length > 0 ? (
                <div className='grid gap-3'>
                  {invoice.documents.map((doc: any) => (
                    <div key={doc.id} className='flex items-center justify-between p-3 bg-white rounded-lg border group hover:border-blue-200 transition-all'>
                      <div className='flex items-center gap-3 overflow-hidden'>
                        <div className='h-10 w-10 flex-shrink-0 flex items-center justify-center rounded bg-blue-50 text-blue-500'>
                          {doc.fileType.startsWith('image/') ? (
                            <img src={doc.filePath} alt="icon" className="h-full w-full object-cover rounded" />
                          ) : (
                            <FileText className='h-5 w-5' />
                          )}
                        </div>
                        <div className='flex flex-col min-w-0'>
                          <span className='font-medium text-sm truncate' title={doc.originalName}>
                            {doc.originalName}
                          </span>
                          <span className='text-xs text-muted-foreground uppercase'>
                            {doc.fileType.split('/')[1] || doc.fileType} • {(doc.fileSize / 1024).toFixed(0)} KB
                          </span>
                        </div>
                      </div>
                      <a 
                        href={doc.filePath} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className='p-2 text-muted-foreground hover:text-blue-500 hover:bg-blue-50 rounded-full transition-colors'
                      >
                        <ExternalLink className='h-4 w-4' />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className='text-center py-6 text-muted-foreground bg-gray-50/50 rounded-lg border border-dashed'>
                  <div className='text-sm italic'>No proof documents attached</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payments Section */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center justify-between'>
                <span>Payments</span>
                {invoice.status?.toLowerCase() !== 'cancelled' && (
                  <Button
                    size='sm'
                    onClick={() => setAddPaymentDialog(true)}
                    disabled={remainingAmount <= 0}
                  >
                    <CreditCard className='mr-2 h-4 w-4' />
                    Add Payment
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {paymentsLoading ? (
                <div className='space-y-2'>
                  <div className='h-4 bg-gray-200 rounded animate-pulse'></div>
                  <div className='h-4 bg-gray-200 rounded animate-pulse'></div>
                  <div className='h-4 bg-gray-200 rounded animate-pulse'></div>
                </div>
              ) : payments.length > 0 ? (
                <div className='space-y-4'>
                  <div className='w-full overflow-x-auto'>
                  <Table className='min-w-full'>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='whitespace-nowrap'>Date</TableHead>
                        <TableHead className='whitespace-nowrap'>Method</TableHead>
                        <TableHead className='whitespace-nowrap'>Reference</TableHead>
                        <TableHead className='text-right whitespace-nowrap'>Amount</TableHead>
                        {invoice.status !== 'paid' && (
                          <TableHead className='text-right whitespace-nowrap'>Actions</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map(payment => (
                        <TableRow key={payment.id}>
                          <TableCell className='whitespace-nowrap'>
                            {formatDate(payment.paymentDate)}
                          </TableCell>
                          <TableCell>
                            <Badge variant='outline'>
                              {payment.paymentMethod
                                .replace('_', ' ')
                                .toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className='whitespace-nowrap'>{payment.referenceNo || '-'}</TableCell>
                          <TableCell className='text-right font-medium whitespace-nowrap'>
                            {formatCurrency(Number(payment.amountReceived))}
                          </TableCell>
                          {invoice.status !== 'paid' && (
                            <TableCell className='text-right'>
                              <Button
                                size='sm'
                                variant='outline'
                                onClick={() => setDeletePaymentId(payment.id)}
                              >
                                Delete
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>

                  <div className='pt-4 border-t'>
                    <div className='grid grid-cols-3 gap-4 text-sm'>
                      <div className='text-center'>
                        <div className='text-muted-foreground'>
                          Total Received
                        </div>
                        <div className='font-semibold text-green-600'>
                          {formatCurrency(totalReceived)}
                        </div>
                      </div>
                      <div className='text-center'>
                        <div className='text-muted-foreground'>Remaining</div>
                        <div
                          className={`font-semibold ${
                            remainingAmount > 0
                              ? 'text-red-600'
                              : 'text-green-600'
                          }`}
                        >
                          {formatCurrency(remainingAmount)}
                        </div>
                      </div>
                      <div className='text-center'>
                        <div className='text-muted-foreground'>Progress</div>
                        <div className='font-semibold'>
                          {Math.round(
                            (totalReceived / Number(invoice.total)) * 100
                          )}
                          %
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className='text-center text-muted-foreground py-8'>
                  <CreditCard className='mx-auto h-12 w-12 mb-4 opacity-50' />
                  <p>No payments recorded yet</p>
                  <p className='text-sm'>
                    Add a payment to track invoice progress
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className='space-y-2'>
              {invoice.status?.toLowerCase() !== 'cancelled' ? (
                <>
                  <Button
                    variant='outline'
                    className='w-full'
                    onClick={handleDownloadPDF}
                  >
                    <Download className='mr-2 h-4 w-4' />
                    Download PDF
                  </Button>
                  <Button
                    variant='outline'
                    className='w-full'
                    onClick={handleDuplicate}
                  >
                    <Copy className='mr-2 h-4 w-4' />
                    Duplicate Invoice
                  </Button>
                  {invoice.status !== 'paid' && invoice.status !== 'partially_paid' && (
                    <Button
                      variant='outline'
                      className='w-full'
                      onClick={() =>
                        router.push(`/invoices/${invoice.id}/edit`)
                      }
                    >
                      <Edit className='mr-2 h-4 w-4' />
                      Edit Invoice
                    </Button>
                  )}
                  {invoice.status !== 'paid' && (
                    <Button
                      className='w-full'
                      onClick={() => setMarkPaidDialog(true)}
                    >
                      <CreditCard className='mr-2 h-4 w-4' />
                      Mark as Paid
                    </Button>
                  )}
                </>
              ) : (
                <p className='text-sm text-muted-foreground text-center py-2'>No actions available for cancelled invoices.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mark as Paid Dialog */}
      <Dialog open={markPaidDialog} onOpenChange={setMarkPaidDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Invoice as Paid</DialogTitle>
            <DialogDescription>
              Record payment details for invoice {invoice.invoiceNumber}. The
              received amount will be automatically set to the full invoice
              total ({formatCurrency(Number(invoice.total))}). All line items
              will be marked as fully received.
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='paymentDate'>Payment Date</Label>
              <DatePicker
                value={paymentData.paymentDate ? new Date(paymentData.paymentDate + 'T12:00:00') : undefined}
                onChange={date =>
                  setPaymentData({
                    ...paymentData,
                    paymentDate: date ? date.toISOString().split('T')[0] : ''
                  })
                }
                disabled={markingAsPaid}
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='paymentMethod'>Payment Method</Label>
              <select
                value={paymentData.paymentMethod}
                onChange={e =>
                  setPaymentData({
                    ...paymentData,
                    paymentMethod: e.target.value
                  })
                }
                className='flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50'
                disabled={markingAsPaid}
              >
                <option value='' disabled>
                  Select payment method
                </option>
                <option value='bank_transfer'>Bank Transfer</option>
                <option value='check'>Check</option>
                <option value='cash'>Cash</option>
                <option value='credit_card'>Credit Card</option>
                <option value='online_payment'>Online Payment</option>
                <option value='other'>Other</option>
              </select>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='paymentReference'>
                Payment Reference (Optional)
              </Label>
              <Input
                id='paymentReference'
                placeholder='Transaction ID, Check number, etc.'
                value={paymentData.paymentReference}
                onChange={e =>
                  setPaymentData({
                    ...paymentData,
                    paymentReference: e.target.value
                  })
                }
                disabled={markingAsPaid}
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='notes'>Notes (Optional)</Label>
              <Textarea
                id='notes'
                placeholder='Additional payment notes...'
                value={paymentData.notes}
                onChange={e =>
                  setPaymentData({ ...paymentData, notes: e.target.value })
                }
                disabled={markingAsPaid}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setMarkPaidDialog(false)}
              disabled={markingAsPaid}
            >
              Cancel
            </Button>
            <Button
              onClick={handleMarkAsPaid}
              disabled={!paymentData.paymentMethod || markingAsPaid}
            >
              {markingAsPaid ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Marking as Paid...
                </>
              ) : (
                'Mark as Paid'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      <Dialog open={addPaymentDialog} onOpenChange={setAddPaymentDialog}>
        <DialogContent className='p-0 gap-0 max-h-[90vh] flex flex-col overflow-hidden'>
          <div className='px-6 pt-6 pb-4 border-b shrink-0'>
            <DialogTitle>Add Payment</DialogTitle>
            <DialogDescription className='mt-1'>
              Record a payment for invoice {invoice.invoiceNumber}. Payment will be distributed proportionally across line items.
            </DialogDescription>
            <div className='mt-2 p-3 bg-muted/50 rounded-lg space-y-1'>
              <div className='flex justify-between text-sm'>
                <span>Invoice Total:</span>
                <span className='font-medium'>{formatCurrency(Number(invoice.total))}</span>
              </div>
              <div className='flex justify-between text-sm'>
                <span>Already Received:</span>
                <span className='font-medium text-green-600'>{formatCurrency(totalReceived)}</span>
              </div>
              <div className='flex justify-between text-sm font-medium border-t pt-1'>
                <span>Remaining Balance:</span>
                <span className='text-orange-600'>{formatCurrency(remainingAmount)}</span>
              </div>
            </div>
          </div>
          <div className='px-6 py-4 space-y-4 overflow-y-auto flex-1'>
            <div className='space-y-2'>
              <Label htmlFor='partialPaymentAmount'>Payment Amount</Label>
              <Input
                id='partialPaymentAmount'
                type='number'
                step='0.01'
                min='0.01'
                max={remainingAmount}
                value={partialPaymentData.paymentAmount || ''}
                onChange={e => setPartialPaymentData({ ...partialPaymentData, paymentAmount: parseFloat(e.target.value) || 0 })}
                placeholder='Enter payment amount'
                disabled={addingPayment}
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='partialPaymentDate'>Payment Date</Label>
              <DatePicker
                value={partialPaymentData.paymentDate ? new Date(partialPaymentData.paymentDate + 'T12:00:00') : undefined}
                onChange={date =>
                  setPartialPaymentData({
                    ...partialPaymentData,
                    paymentDate: date ? date.toISOString().split('T')[0] : ''
                  })
                }
                disabled={addingPayment}
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='partialPaymentMethod'>Payment Method</Label>
              <select
                value={partialPaymentData.paymentMethod}
                onChange={e => setPartialPaymentData({ ...partialPaymentData, paymentMethod: e.target.value })}
                className='flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50'
                disabled={addingPayment}
              >
                <option value='' disabled>Select payment method</option>
                <option value='bank_transfer'>Bank Transfer</option>
                <option value='check'>Check</option>
                <option value='cash'>Cash</option>
                <option value='credit_card'>Credit Card</option>
                <option value='online_payment'>Online Payment</option>
                <option value='other'>Other</option>
              </select>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='partialPaymentReference'>Payment Reference (Optional)</Label>
              <Input
                id='partialPaymentReference'
                placeholder='Transaction ID, Check number, etc.'
                value={partialPaymentData.paymentReference}
                onChange={e => setPartialPaymentData({ ...partialPaymentData, paymentReference: e.target.value })}
                disabled={addingPayment}
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='partialNotes'>Notes (Optional)</Label>
              <Textarea
                id='partialNotes'
                placeholder='Additional payment notes...'
                value={partialPaymentData.notes}
                onChange={e => setPartialPaymentData({ ...partialPaymentData, notes: e.target.value })}
                disabled={addingPayment}
              />
            </div>
          </div>
          <div className='px-6 py-4 border-t shrink-0 flex justify-end gap-2'>
            <Button variant='outline' onClick={() => setAddPaymentDialog(false)} disabled={addingPayment}>
              Cancel
            </Button>
            <Button
              onClick={handleAddPayment}
              disabled={!partialPaymentData.paymentMethod || !partialPaymentData.paymentAmount || partialPaymentData.paymentAmount <= 0 || addingPayment}
            >
              {addingPayment ? (
                <><Loader2 className='mr-2 h-4 w-4 animate-spin' />Recording...</>
              ) : (
                'Record Payment'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Payment Confirmation Dialog */}
      <Dialog open={!!deletePaymentId} onOpenChange={(o) => { if (!o && !deletingPayment) setDeletePaymentId(null) }}>
        <DialogContent className='max-w-sm'>
          <DialogHeader>
            <DialogTitle>Delete Payment</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this payment? This action cannot be undone and the invoice balance will be updated.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2'>
            <Button variant='outline' onClick={() => setDeletePaymentId(null)} disabled={deletingPayment}>
              Cancel
            </Button>
            <Button
              variant='destructive'
              disabled={deletingPayment}
              onClick={() => { if (deletePaymentId) handleDeletePayment(deletePaymentId) }}
            >
              {deletingPayment ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

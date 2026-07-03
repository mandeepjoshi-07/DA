'use client'

import React, { Suspense } from 'react'
import { clientService, type ClientDto } from '@/lib/services/client.service'
import { useAuth } from '@/contexts/AuthContext'
import { detectCountryFromPhone } from '@/lib/utils/phone-validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Badge } from '@/components/ui/badge'
import { ScrollableTable } from '@/components/ui/scrollable-table'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, Trash2, Edit, Download, Upload, FolderKanban, Search, MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { AddClientDialog } from '@/components/clients/AddClientDialog'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { PageInfoTooltip } from '@/components/page-info-tooltip'
import { useSubscription } from '@/hooks/use-subscription'
import { PlanWarningDialog } from '@/components/plan-warning-dialog'
import { isSubscriptionActive } from '@/lib/utils/subscription-utils'

function ClientsPageInner () {
  const { subscription } = useSubscription()
  const { user } = useAuth()
  const defaultPhoneCountry = user?.phone ? (detectCountryFromPhone(user.phone) ?? undefined) : undefined
  const searchParams = useSearchParams()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = React.useState(false)
  const [items, setItems] = React.useState<ClientDto[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [openCreate, setOpenCreate] = React.useState(false)
  const [openEdit, setOpenEdit] = React.useState(false)
  const [openDelete, setOpenDelete] = React.useState(false)
  const [selected, setSelected] = React.useState<ClientDto | null>(null)
  const [deletingClient, setDeletingClient] = React.useState<ClientDto | null>(
    null
  )
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [templateLoading, setTemplateLoading] = React.useState(false)
  const [bulkUploadLoading, setBulkUploadLoading] = React.useState(false)
  const [bulkErrorDialog, setBulkErrorDialog] = React.useState(false)
  const [bulkErrors, setBulkErrors] = React.useState<Array<{ row: number; message: string }>>([])
  const [bulkErrorSummary, setBulkErrorSummary] = React.useState("")

  const fetchData = async () => {
    try {
      setLoading(true)
      const res = await clientService.list({
        page: String(page),
        limit: '20',
        search: search || undefined,
        isActive: statusFilter === 'active' ? 'true' : statusFilter === 'inactive' ? 'false' : undefined,
        sortBy: 'updatedAt',
        sortOrder: 'desc'
      })
      if (res.success && res.data) {
        // Handle response structure: res.data might be { data: [], page: 1, ... } or double nested
        const responseData = res.data as any
        let clientsArray: ClientDto[] = []

        if (Array.isArray(responseData)) {
          // If res.data is directly an array
          clientsArray = responseData
        } else if (Array.isArray(responseData?.data)) {
          // If res.data.data is the array (expected structure)
          clientsArray = responseData.data
        } else if (
          responseData?.data?.data &&
          Array.isArray(responseData.data.data)
        ) {
          // Handle triple nesting if it exists
          clientsArray = responseData.data.data
        }

        setItems(clientsArray)
        setTotalPages(
          responseData?.totalPages || responseData?.data?.totalPages || 1
        )
      } else {
        toast.error(res.message || 'Failed to load clients')
        setItems([])
      }
    } catch (e) {
      console.error('Fetch clients error:', e)
      toast.error('Failed to load clients')
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setOpenCreate(true)
    }
  }, [searchParams])

  React.useEffect(() => {
    setPage(1)
  }, [search, statusFilter])

  React.useEffect(() => {
    fetchData()
  }, [page, search, statusFilter])

  const startEdit = (c: ClientDto) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setSelected(c)
    setOpenEdit(true)
  }

  const onDelete = (client: ClientDto) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setDeletingClient(client)
    setOpenDelete(true)
  }

  const handleConfirmDelete = async () => {
    if (!deletingClient) return
    try {
      setIsDeleting(true)
      const res = await clientService.softDelete(deletingClient.id)
      if (!res.success)
        return toast.error(res.message || 'Failed to delete client')
      toast.success('Client deleted')
      setOpenDelete(false)
      setDeletingClient(null)
      fetchData()
    } catch {
      toast.error('Failed to delete client')
    } finally {
      setIsDeleting(false)
    }
  }

  const onActivate = async (id: string, client: ClientDto) => {
    try {
      const res = await clientService.updateClient(id, {
        ...client,
        isActive: !client.isActive as boolean
      } as any)
      if (!res.success)
        return toast.error(
          res.message || 'Failed to activate/deactivate client'
        )
      toast.success(client.isActive ? 'Client activated' : 'Client deactivated')
      fetchData()
    } catch {
      toast.error('Failed to activate/deactivate client')
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      setTemplateLoading(true)
      const res = await fetch('/api/clients/template')
      if (!res.ok) {
        toast.error('Failed to download template')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'clients_bulk_upload_template.xlsx'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download template')
    } finally {
      setTemplateLoading(false)
    }
  }

  const handleBulkUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const name = (file.name || '').toLowerCase()
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      toast.error('Please select an Excel file (.xlsx or .xls)')
      return
    }
    if (file.size > 500 * 1024) {
      toast.error('File must be under 500 KB (use fewer rows to avoid timeout)')
      return
    }

    try {
      setBulkUploadLoading(true)
      const formData = new FormData()
      formData.append('file', file)

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 120000)

      const res = await fetch('/api/clients/bulk-upload', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      const json = await res.json().catch(() => ({}))
      if (!json.success) {
        const msg = json.error || 'Bulk upload failed'
        const errors = (json.errors || []) as Array<{ row: number; message: string }>
        if (errors.length > 0) {
          setBulkErrors(errors)
          setBulkErrorSummary(msg)
          setBulkErrorDialog(true)
        } else {
          toast.error(msg)
        }
        return
      }
      toast.success(json.message || 'Bulk upload successful')
      fetchData()
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        toast.error('Upload timed out. Try a smaller file or fewer rows.')
      } else {
        toast.error('Bulk upload failed')
      }
    } finally {
      setBulkUploadLoading(false)
    }
  }

  const handleDownloadBulkErrors = () => {
    const lines: string[] = []
    lines.push('='.repeat(60))
    lines.push('  BULK UPLOAD ERROR REPORT — CLIENTS')
    lines.push('='.repeat(60))
    lines.push(`  Generated : ${formatDate(new Date().toISOString())}`)
    lines.push(`  Summary   : ${bulkErrorSummary}`)
    lines.push(`  Total Errors: ${bulkErrors.length}`)
    lines.push('='.repeat(60))
    lines.push('')

    const byRow = new Map<number, string[]>()
    for (const e of bulkErrors) {
      if (!byRow.has(e.row)) byRow.set(e.row, [])
      byRow.get(e.row)!.push(e.message)
    }

    for (const [row, messages] of Array.from(byRow.entries()).sort((a, b) => a[0] - b[0])) {
      lines.push(`ROW ${row}:`)
      messages.forEach((m, i) => lines.push(`  ${i + 1}. ${m}`))
      lines.push('')
    }

    lines.push('-'.repeat(60))
    lines.push('  HOW TO FIX:')
    lines.push('  1. Open your Excel file.')
    lines.push('  2. Go to each row listed above and fix the issue.')
    lines.push('  3. Save the file and re-upload.')
    lines.push('-'.repeat(60))

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bulk_upload_errors_${Date.now()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between'>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className='text-3xl font-bold tracking-tight'>Clients</h1>
            <PageInfoTooltip pageKey="clients" />
          </div>
          <p className='text-muted-foreground'>Manage your company clients.</p>
        </div>
        <div className='flex flex-wrap gap-2 items-center'>
          <Button variant='outline' onClick={handleDownloadTemplate} disabled={templateLoading}>
            {templateLoading ? (
              <Loader2 className='mr-2 h-4 w-4 animate-spin' />
            ) : (
              <Download className='mr-2 h-4 w-4' />
            )}
            Download Template
          </Button>
          <label htmlFor='clients-bulk-upload'>
            <Button variant='outline' disabled={bulkUploadLoading} asChild>
              <span>
                {bulkUploadLoading ? (
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                ) : (
                  <Upload className='mr-2 h-4 w-4' />
                )}
                Bulk Upload
              </span>
            </Button>
          </label>
          <input
            id='clients-bulk-upload'
            type='file'
            accept='.xlsx,.xls'
            className='hidden'
            onChange={handleBulkUploadFile}
          />
          <Button onClick={() => {
            if (!isSubscriptionActive(subscription)) {
              setIsPlanWarningOpen(true)
              return
            }
            setOpenCreate(true)
          }}>Add Client</Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder='Search by name, email, phone...'
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Deactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className='p-0'>
          {loading ? (
            <div className='flex items-center justify-center py-12'>
              <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary' />
            </div>
          ) : !Array.isArray(items) || items.length === 0 ? (
            <div className='text-center py-12 text-muted-foreground'>No clients found</div>
          ) : (
            <ScrollableTable>
              <Table className='min-w-[900px]'>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className='text-center w-[100px]'>Projects</TableHead>
                    <TableHead className='w-[80px]'>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(c => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className='font-medium'>{c.name}</div>
                      </TableCell>
                      <TableCell>
                        <div className='text-sm'>{c.email || '-'}</div>
                        <div className='text-xs text-muted-foreground'>{c.phone || ''}</div>
                      </TableCell>
                      <TableCell>{c.companyName || '-'}</TableCell>
                      <TableCell>
                        {c.isActive ? (
                          <Badge className='bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'>Active</Badge>
                        ) : (
                          <Badge className='bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'>Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className='text-center'>
                        {c.name ? (
                          <Link
                            href={`/projects?search=${encodeURIComponent(c.name)}`}
                            title={`View projects for ${c.name}`}
                            className='inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground'
                          >
                            <FolderKanban className='h-4 w-4' />
                          </Link>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size='icon' variant='ghost'>
                              <MoreHorizontal className='h-4 w-4' />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align='end' className='bg-card border-border'>
                            <DropdownMenuItem onClick={() => startEdit(c)} className='cursor-pointer gap-2'>
                              <Edit className='h-4 w-4' /> Edit Client
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onDelete(c)} className='cursor-pointer gap-2 text-destructive focus:text-destructive'>
                              <Trash2 className='h-4 w-4' /> Delete Client
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollableTable>
          )}
        </CardContent>
      </Card>

      {/* Add Client Dialog */}
      <AddClientDialog
        open={openCreate}
        onOpenChange={(open) => { setOpenCreate(open) }}
        onSuccess={() => { fetchData() }}
      />

      {/* Edit Client Dialog */}
      <AddClientDialog
        open={openEdit}
        onOpenChange={(open) => { if (!open) { setOpenEdit(false); setSelected(null) } }}
        initialData={selected ? {
          id: selected.id,
          name: selected.name,
          email: selected.email || undefined,
          phone: selected.phone || undefined,
          companyName: selected.companyName || undefined,
          address: selected.address || undefined,
          notes: selected.notes || undefined,
          isActive: selected.isActive,
        } : undefined}
        onSuccess={() => { fetchData() }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={openDelete}
        onClose={() => { setOpenDelete(false); setDeletingClient(null) }}
        onConfirm={handleConfirmDelete}
        title='Delete Client'
        description={`Are you sure you want to delete "${deletingClient?.name}"? This action will mark the client as inactive.`}
        confirmLabel='Delete'
        loading={isDeleting}
        variant='destructive'
      />

      {/* Bulk Upload Error Dialog */}
      <Dialog open={bulkErrorDialog} onOpenChange={setBulkErrorDialog}>
        <DialogContent className='max-w-2xl max-h-[80vh] flex flex-col bg-white dark:bg-card'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-600 dark:text-red-400'>
              <svg xmlns='http://www.w3.org/2000/svg' className='h-5 w-5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'><circle cx='12' cy='12' r='10'/><line x1='12' y1='8' x2='12' y2='12'/><line x1='12' y1='16' x2='12.01' y2='16'/></svg>
              Bulk Upload Failed — {bulkErrors.length} Error{bulkErrors.length !== 1 ? 's' : ''} Found
            </DialogTitle>
            <DialogDescription className='text-sm text-gray-600 dark:text-muted-foreground'>
              {bulkErrorSummary}. Fix the issues listed below in your Excel file and re-upload.
            </DialogDescription>
          </DialogHeader>
          <div className='flex-1 overflow-y-auto border rounded-lg divide-y dark:border-border dark:divide-border'>
            {Array.from(
              bulkErrors.reduce((map, e) => {
                if (!map.has(e.row)) map.set(e.row, [])
                map.get(e.row)!.push(e.message)
                return map
              }, new Map<number, string[]>())
            )
              .sort(([a], [b]) => a - b)
              .map(([row, messages]) => (
                <div key={row} className='px-4 py-3'>
                  <p className='text-xs font-bold text-red-600 dark:text-red-400 mb-1'>Row {row}</p>
                  <ul className='space-y-0.5'>
                    {messages.map((msg, i) => (
                      <li key={i} className='flex items-start gap-2 text-sm text-gray-700 dark:text-foreground'>
                        <span className='mt-0.5 h-1.5 w-1.5 rounded-full bg-red-400 shrink-0 mt-1.5' />
                        {msg}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
          <div className='flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400'>
            <svg xmlns='http://www.w3.org/2000/svg' className='h-4 w-4 shrink-0 mt-0.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'><path d='M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z'/><line x1='12' y1='9' x2='12' y2='13'/><line x1='12' y1='17' x2='12.01' y2='17'/></svg>
            Please download the error report, read each issue carefully, fix your Excel file, then re-upload.
          </div>
          <DialogFooter className='flex-col sm:flex-row gap-2'>
            <Button variant='outline' onClick={() => setBulkErrorDialog(false)} className='w-full sm:w-auto'>
              Close
            </Button>
            <Button onClick={handleDownloadBulkErrors} className='w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 text-white'>
              <Download className='h-4 w-4' />
              Download Error Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="add a client"
      />
    </div>
  )
}

export default function ClientsPage () {
  return (
    <Suspense>
      <ClientsPageInner />
    </Suspense>
  )
}

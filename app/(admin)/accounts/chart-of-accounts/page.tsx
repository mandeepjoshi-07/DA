'use client'

import { useState, useEffect } from 'react'
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronRight,
  ChevronDown,
  Layers,
  Loader2
} from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import {
  accountService,
  type AccountGroup,
  type AccountHead
} from '@/lib/services/account.service'
import { PageInfoTooltip } from '@/components/page-info-tooltip'
import {
  accountGroupSchema,
  accountHeadSchema
} from '@/lib/validations/account.validation'
import { useSubscription } from '@/hooks/use-subscription'
import { useFeatureLimits } from '@/hooks/use-feature-limits'
import { PlanWarningDialog } from '@/components/plan-warning-dialog'
import { isSubscriptionActive } from '@/lib/utils/subscription-utils'
import { FeatureModule } from '@/lib/enums/feature-module'

export default function ChartOfAccountsPage () {
  const [searchQuery, setSearchQuery] = useState('')
  const [accountGroups, setAccountGroups] = useState<AccountGroup[]>([])
  const [accountHeads, setAccountHeads] = useState<AccountHead[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [headDialogOpen, setHeadDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<AccountGroup | null>(null)
  const [editingHead, setEditingHead] = useState<AccountHead | null>(null)
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)

  // Subscription and feature limits
  const { subscription, loading: subscriptionLoading } = useSubscription()
  const { canCreate, loading: limitsLoading } = useFeatureLimits()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)

  // Form states
  const [groupForm, setGroupForm] = useState({
    name: '',
    code: '',
    type: 'assets' as
      | 'assets'
      | 'liabilities'
      | 'income'
      | 'expenses'
      | 'capital',
    parentId: ''
  })
  const [headForm, setHeadForm] = useState({
    name: '',
    code: '',
    accountGroupId: '',
    accountType: 'debit' as 'debit' | 'credit',
    openingBalance: '',
    openingBalanceType: 'debit' as 'debit' | 'credit',
    notes: ''
  })

  // Validation errors
  const [groupErrors, setGroupErrors] = useState<Record<string, string>>({})
  const [headErrors, setHeadErrors] = useState<Record<string, string>>({})

  // Loading states
  const [savingGroup, setSavingGroup] = useState(false)
  const [savingHead, setSavingHead] = useState(false)
  const [deletingGroup, setDeletingGroup] = useState<string | null>(null)
  const [deletingHead, setDeletingHead] = useState<string | null>(null)
  const [deleteGroupConfirmOpen, setDeleteGroupConfirmOpen] = useState(false)
  const [deleteHeadConfirmOpen, setDeleteHeadConfirmOpen] = useState(false)
  const [groupToDelete, setGroupToDelete] = useState<{ id: string; name: string } | null>(null)
  const [headToDelete, setHeadToDelete] = useState<{ id: string; name: string } | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [groupsRes, headsRes] = await Promise.all([
        accountService.getAccountGroups(),
        accountService.getAccountHeads()
      ])

      if (groupsRes.success && groupsRes.data) {
        setAccountGroups(groupsRes.data)
      }
      if (headsRes.success && headsRes.data) {
        setAccountHeads(headsRes.data)
      }
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Failed to load chart of accounts')
    } finally {
      setLoading(false)
    }
  }

  const toggleGroup = (groupId: string) => {
    const newExpanded = new Set(expandedGroups)
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId)
    } else {
      newExpanded.add(groupId)
    }
    setExpandedGroups(newExpanded)
  }

  const openGroupDialog = (group?: AccountGroup) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (group) {
      setEditingGroup(group)
      setGroupForm({
        name: group.name,
        code: group.code || '',
        type: group.type,
        parentId: group.parentId || ''
      })
    } else {
      setEditingGroup(null)
      setGroupForm({
        name: '',
        code: '',
        type: 'assets',
        parentId: ''
      })
    }
    setGroupErrors({})
    setGroupDialogOpen(true)
  }

  const openHeadDialog = (head?: AccountHead, groupId?: string) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (head) {
      setEditingHead(head)
      setHeadForm({
        name: head.name,
        code: head.code || '',
        accountGroupId: head.accountGroupId,
        accountType: head.accountType,
        openingBalance: head.openingBalance.toString(),
        openingBalanceType: head.openingBalanceType,
        notes: head.notes || ''
      })
    } else {
      setEditingHead(null)
      setHeadForm({
        name: '',
        code: '',
        accountGroupId: groupId || '',
        accountType: 'debit',
        openingBalance: '0',
        openingBalanceType: 'debit',
        notes: ''
      })
    }
    setHeadErrors({})
    setHeadDialogOpen(true)
  }

  // Check if user can create groups/heads
  const handleCreateGroupClick = async () => {
    // Check subscription status first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    // Check feature limits
    if (!(await canCreate(FeatureModule.ACCOUNTS))) {
      setIsPlanWarningOpen(true)
      return
    }

    openGroupDialog()
  }

  const handleCreateHeadClick = async (groupId?: string) => {
    // Check subscription status first
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }

    // Check feature limits
    if (!(await canCreate(FeatureModule.ACCOUNTS))) {
      setIsPlanWarningOpen(true)
      return
    }

    openHeadDialog(undefined, groupId)
  }

  const handleGroupSubmit = async () => {
    try {
      // Validate with Zod
      const validationData = {
        ...groupForm,
        parentId: groupForm.parentId || undefined,
        code: groupForm.code || undefined
      }

      const result = accountGroupSchema.safeParse(validationData)

      if (!result.success) {
        const errors: Record<string, string> = {}
        result.error.errors.forEach(err => {
          const field = err.path[0] as string
          errors[field] = err.message
        })
        setGroupErrors(errors)
        return
      }

      setGroupErrors({})
      setSavingGroup(true)

      if (editingGroup) {
        const res = await accountService.updateAccountGroup(
          editingGroup.id,
          groupForm
        )
        if (res.success) {
          toast.success('Account group updated successfully')
          setGroupDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || 'Failed to update account group')
        }
      } else {
        const res = await accountService.createAccountGroup(groupForm)
        if (res.success) {
          toast.success('Account group created successfully')
          setGroupDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || 'Failed to create account group')
        }
      }
    } catch (error) {
      console.error('Error saving group:', error)
      toast.error('Failed to save account group')
    } finally {
      setSavingGroup(false)
    }
  }

  const handleHeadSubmit = async () => {
    try {
      // Validate with Zod
      const validationData = {
        ...headForm,
        code: headForm.code || undefined,
        openingBalance: headForm.openingBalance || undefined,
        notes: headForm.notes || undefined
      }

      const result = accountHeadSchema.safeParse(validationData)

      if (!result.success) {
        const errors: Record<string, string> = {}
        result.error.errors.forEach(err => {
          const field = err.path[0] as string
          errors[field] = err.message
        })
        setHeadErrors(errors)
        return
      }

      setHeadErrors({})
      setSavingHead(true)

      if (editingHead) {
        const res = await accountService.updateAccountHead(editingHead.id, {
          ...headForm,
          openingBalance: parseFloat(headForm.openingBalance) || 0
        })
        if (res.success) {
          toast.success('Account head updated successfully')
          setHeadDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || 'Failed to update account head')
        }
      } else {
        const res = await accountService.createAccountHead({
          ...headForm,
          openingBalance: parseFloat(headForm.openingBalance) || 0
        })
        if (res.success) {
          toast.success('Account head created successfully')
          setHeadDialogOpen(false)
          loadData()
        } else {
          toast.error(res.message || 'Failed to create account head')
        }
      }
    } catch (error) {
      console.error('Error saving head:', error)
      toast.error('Failed to save account head')
    } finally {
      setSavingHead(false)
    }
  }

  const handleDeleteGroupClick = (group: AccountGroup) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setGroupToDelete({ id: group.id, name: group.name })
    setDeleteGroupConfirmOpen(true)
  }

  const handleDeleteGroupConfirm = async () => {
    if (!groupToDelete) return

    try {
      setDeletingGroup(groupToDelete.id)
      setDeleteGroupConfirmOpen(false)
      const res = await accountService.deleteAccountGroup(groupToDelete.id)
      if (res.success) {
        toast.success('Account group deleted successfully')
        loadData()
      } else {
        toast.error(res.message || 'Failed to delete account group')
      }
    } catch (error) {
      console.error('Error deleting group:', error)
      toast.error('Failed to delete account group')
    } finally {
      setDeletingGroup(null)
      setGroupToDelete(null)
    }
  }

  const handleDeleteHeadClick = (head: AccountHead) => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    setHeadToDelete({ id: head.id, name: head.name })
    setDeleteHeadConfirmOpen(true)
  }

  const handleDeleteHeadConfirm = async () => {
    if (!headToDelete) return

    try {
      setDeletingHead(headToDelete.id)
      setDeleteHeadConfirmOpen(false)
      const res = await accountService.deleteAccountHead(headToDelete.id)
      if (res.success) {
        toast.success('Account head deleted successfully')
        loadData()
      } else {
        toast.error(res.message || 'Failed to delete account head')
      }
    } catch (error) {
      console.error('Error deleting head:', error)
      toast.error('Failed to delete account head')
    } finally {
      setDeletingHead(null)
      setHeadToDelete(null)
    }
  }

  const filteredGroups = accountGroups.filter(
    group =>
      group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      group.code?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getHeadsForGroup = (groupId: string) => {
    return accountHeads.filter(head => head.accountGroupId === groupId)
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'assets':
        return 'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-400'
      case 'liabilities':
        return 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-400'
      case 'income':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400'
      case 'expenses':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-400'
      case 'capital':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-400'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground'
    }
  }

  return (
    <div className='flex flex-col h-full w-full '>
      {/* Header */}
      <div className='px-4 py-3  flex-shrink-0'>
        <div className='flex items-center justify-between'>
          <div>
            <div className='flex items-center gap-2'>
              <h1 className='text-lg md:text-xl font-semibold'>
                Chart of Accounts
              </h1>
              <PageInfoTooltip pageKey='chart-of-accounts' />
            </div>
            <p className='text-xs md:text-sm text-gray-600 dark:text-muted-foreground'>
              Manage your account groups and chart structure.
            </p>
          </div>
          <Button
            onClick={handleCreateGroupClick}
            className='flex items-center gap-2'
          >
            <Plus className='h-4 w-4' />
            Create Group
          </Button>
        </div>
      </div>

      {/* Main Content */}

      <div className='flex-1 overflow-y-auto px-4 py-4'>
        <Card>
          <CardContent className='p-6'>
            {/* Search Bar */}
            <div className='relative'>
              <Search className='absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-muted-foreground' />
              <Input
                type='text'
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder='Search accounts...'
                className='pl-10'
              />
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
            <div className='space-y-2 mt-4'>
              {filteredGroups.map(group => {
                const isExpanded = expandedGroups.has(group.id)
                const heads = getHeadsForGroup(group.id)

                return (
                  <div key={group.id} className='border rounded-lg'>
                    <div className='flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-muted/50'>
                      <div className='flex items-center gap-3 flex-1'>
                        <button
                          onClick={() => toggleGroup(group.id)}
                          className='p-1 hover:bg-gray-200 dark:hover:bg-muted rounded'
                        >
                          {isExpanded ? (
                            <ChevronDown className='h-4 w-4' />
                          ) : (
                            <ChevronRight className='h-4 w-4' />
                          )}
                        </button>
                        <Layers className='h-5 w-5 text-gray-500 dark:text-muted-foreground' />
                        <div className='flex-1'>
                          <div className='flex items-center gap-2'>
                            <h3 className='font-semibold'>{group.name}</h3>
                            {group.code && (
                              <Badge variant='outline' className='text-xs'>
                                {group.code}
                              </Badge>
                            )}
                            <Badge className={getTypeColor(group.type)}>
                              {group.type}
                            </Badge>
                          </div>
                          <p className='text-sm text-gray-500 dark:text-muted-foreground'>
                            {heads.length} account
                            {heads.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-center gap-2'>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => handleCreateHeadClick(group.id)}
                        >
                          <Plus className='h-4 w-4 mr-1' />
                          Add Head
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant='ghost' size='sm'>
                              <Edit className='h-4 w-4' />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem
                              onClick={() => openGroupDialog(group)}
                            >
                              <Edit className='h-4 w-4 mr-2' />
                              Edit
                            </DropdownMenuItem>
                            {!group.isSystem && (
                              <DropdownMenuItem
                                onClick={() => handleDeleteGroupClick(group)}
                                className="text-red-600"
                                disabled={deletingGroup === group.id}
                              >
                                {deletingGroup === group.id ? (
                                  <>
                                    <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                                    Deleting...
                                  </>
                                ) : (
                                  <>
                                    <Trash2 className='h-4 w-4 mr-2' />
                                    Delete
                                  </>
                                )}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className='border-t bg-gray-50 dark:bg-muted/30 p-4'>
                        <div className='space-y-2'>
                          {heads.length === 0 ? (
                            <p className='text-sm text-gray-500 dark:text-muted-foreground text-center py-4'>
                              No account heads in this group
                            </p>
                          ) : (
                            heads.map(head => (
                              <div
                                key={head.id}
                                className='flex items-center justify-between p-3 bg-white dark:bg-background rounded border dark:border-border'
                              >
                                <div className='flex-1'>
                                  <div className='flex items-center gap-2'>
                                    <span className='font-medium'>
                                      {head.name}
                                    </span>
                                    {head.code && (
                                      <Badge
                                        variant='outline'
                                        className='text-xs'
                                      >
                                        {head.code}
                                      </Badge>
                                    )}
                                    <Badge
                                      className={head.accountType === 'debit' ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400' : 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-400'}
                                    >
                                      {head.accountType}
                                    </Badge>
                                    {!head.isActive && (
                                      <Badge className='text-xs bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground'>
                                        Inactive
                                      </Badge>
                                    )}
                                  </div>
                                  {head.notes && (
                                    <p className='text-xs text-gray-500 dark:text-muted-foreground mt-1'>
                                      {head.notes}
                                    </p>
                                  )}
                                </div>
                                <div className='flex items-center gap-2'>
                                  <Button
                                    variant='ghost'
                                    size='sm'
                                    onClick={() => openHeadDialog(head)}
                                  >
                                    <Edit className='h-4 w-4' />
                                  </Button>
                                  {!head.isSystem && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteHeadClick(head)}
                                      className="text-red-600"
                                      disabled={deletingHead === head.id}
                                    >
                                      {deletingHead === head.id ? (
                                        <Loader2 className='h-4 w-4 animate-spin' />
                                      ) : (
                                        <Trash2 className='h-4 w-4' />
                                      )}
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}

              {filteredGroups.length === 0 && (
                <div className='text-center py-12'>
                  <Layers className='h-12 w-12 text-gray-400 dark:text-muted-foreground mx-auto mb-4' />
                  <p className='text-gray-500 dark:text-muted-foreground'>No account groups found</p>
                  <Button onClick={handleCreateGroupClick} className='mt-4'>
                    <Plus className='h-4 w-4 mr-2' />
                    Create Group
                  </Button>
                </div>
              )}
            </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Group Dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? 'Edit Account Group' : 'Create Account Group'}
            </DialogTitle>
            <DialogDescription>
              {editingGroup
                ? 'Update account group details'
                : 'Add a new account group to your chart'}
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4 py-4'>
            <div>
              <Label htmlFor='name'>
                Name <span className='text-red-500'>*</span>
              </Label>
              <Input
                id='name'
                value={groupForm.name}
                onChange={e => {
                  setGroupForm({ ...groupForm, name: e.target.value })
                  if (groupErrors.name) {
                    setGroupErrors({ ...groupErrors, name: '' })
                  }
                }}
                placeholder='e.g., Current Assets'
                className={groupErrors.name ? 'border-red-500' : ''}
              />
              {groupErrors.name && (
                <p className='text-sm text-red-500 mt-1'>{groupErrors.name}</p>
              )}
            </div>
            <div>
              <Label htmlFor='code'>Code</Label>
              <Input
                id='code'
                value={groupForm.code}
                onChange={e => {
                  setGroupForm({ ...groupForm, code: e.target.value })
                  if (groupErrors.code) {
                    setGroupErrors({ ...groupErrors, code: '' })
                  }
                }}
                placeholder='Optional code'
                className={groupErrors.code ? 'border-red-500' : ''}
              />
              {groupErrors.code && (
                <p className='text-sm text-red-500 mt-1'>{groupErrors.code}</p>
              )}
            </div>
            <div>
              <Label htmlFor='type'>
                Type <span className='text-red-500'>*</span>
              </Label>
              <Select
                value={groupForm.type}
                onValueChange={(value: any) => {
                  setGroupForm({ ...groupForm, type: value })
                  if (groupErrors.type) {
                    setGroupErrors({ ...groupErrors, type: '' })
                  }
                }}
              >
                <SelectTrigger
                  className={groupErrors.type ? 'border-red-500' : ''}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='assets'>Assets</SelectItem>
                  <SelectItem value='liabilities'>Liabilities</SelectItem>
                  <SelectItem value='income'>Income</SelectItem>
                  <SelectItem value='expenses'>Expenses</SelectItem>
                  <SelectItem value='capital'>Capital</SelectItem>
                </SelectContent>
              </Select>
              {groupErrors.type && (
                <p className='text-sm text-red-500 mt-1'>{groupErrors.type}</p>
              )}
            </div>
            <div>
              <Label htmlFor='parentId'>Parent Group</Label>
              <Select
                value={groupForm.parentId || 'none'}
                onValueChange={value =>
                  setGroupForm({
                    ...groupForm,
                    parentId: value === 'none' ? '' : value
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder='None' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='none'>None</SelectItem>
                  {accountGroups
                    .filter(g => !editingGroup || g.id !== editingGroup.id)
                    .map(g => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setGroupDialogOpen(false)}
              disabled={savingGroup}
            >
              Cancel
            </Button>
            <Button onClick={handleGroupSubmit} disabled={savingGroup}>
              {savingGroup ? (
                <>
                  <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                  {editingGroup ? 'Updating...' : 'Creating...'}
                </>
              ) : editingGroup ? (
                'Update'
              ) : (
                'Create'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Head Dialog */}
      <Dialog open={headDialogOpen} onOpenChange={setHeadDialogOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {editingHead ? 'Edit Account Head' : 'Create Account Head'}
            </DialogTitle>
            <DialogDescription>
              {editingHead
                ? 'Update account head details'
                : 'Add a new account head'}
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4 py-4'>
            <div>
              <Label htmlFor='headName'>
                Name <span className='text-red-500'>*</span>
              </Label>
              <Input
                id='headName'
                value={headForm.name}
                onChange={e => {
                  setHeadForm({ ...headForm, name: e.target.value })
                  if (headErrors.name) {
                    setHeadErrors({ ...headErrors, name: '' })
                  }
                }}
                placeholder='e.g., Cash'
                className={headErrors.name ? 'border-red-500' : ''}
              />
              {headErrors.name && (
                <p className='text-sm text-red-500 mt-1'>{headErrors.name}</p>
              )}
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <div>
                <Label htmlFor='headCode'>Code</Label>
                <Input
                  id='headCode'
                  value={headForm.code}
                  onChange={e => {
                    setHeadForm({ ...headForm, code: e.target.value })
                    if (headErrors.code) {
                      setHeadErrors({ ...headErrors, code: '' })
                    }
                  }}
                  placeholder='Optional code'
                  className={headErrors.code ? 'border-red-500' : ''}
                />
                {headErrors.code && (
                  <p className='text-sm text-red-500 mt-1'>{headErrors.code}</p>
                )}
              </div>
              <div>
                <Label htmlFor='accountGroupId'>
                  Account Group <span className='text-red-500'>*</span>
                </Label>
                <Select
                  value={headForm.accountGroupId}
                  onValueChange={value => {
                    setHeadForm({ ...headForm, accountGroupId: value })
                    if (headErrors.accountGroupId) {
                      setHeadErrors({ ...headErrors, accountGroupId: '' })
                    }
                  }}
                >
                  <SelectTrigger
                    className={
                      headErrors.accountGroupId ? 'border-red-500' : ''
                    }
                  >
                    <SelectValue placeholder='Select group' />
                  </SelectTrigger>
                  <SelectContent>
                    {accountGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {headErrors.accountGroupId && (
                  <p className='text-sm text-red-500 mt-1'>
                    {headErrors.accountGroupId}
                  </p>
                )}
              </div>
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <div>
                <Label htmlFor='accountType'>
                  Account Type <span className='text-red-500'>*</span>
                </Label>
                <Select
                  value={headForm.accountType}
                  onValueChange={(value: any) => {
                    setHeadForm({ ...headForm, accountType: value })
                    if (headErrors.accountType) {
                      setHeadErrors({ ...headErrors, accountType: '' })
                    }
                  }}
                >
                  <SelectTrigger
                    className={headErrors.accountType ? 'border-red-500' : ''}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='debit'>Debit</SelectItem>
                    <SelectItem value='credit'>Credit</SelectItem>
                  </SelectContent>
                </Select>
                {headErrors.accountType && (
                  <p className='text-sm text-red-500 mt-1'>
                    {headErrors.accountType}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor='openingBalance'>Opening Balance</Label>
                <Input
                  id='openingBalance'
                  type='number'
                  value={headForm.openingBalance}
                  onChange={e => {
                    setHeadForm({ ...headForm, openingBalance: e.target.value })
                    if (headErrors.openingBalance) {
                      setHeadErrors({ ...headErrors, openingBalance: '' })
                    }
                  }}
                  placeholder='0.00'
                  className={headErrors.openingBalance ? 'border-red-500' : ''}
                />
                {headErrors.openingBalance && (
                  <p className='text-sm text-red-500 mt-1'>
                    {headErrors.openingBalance}
                  </p>
                )}
              </div>
            </div>
            <div>
              <Label htmlFor='openingBalanceType'>Opening Balance Type</Label>
              <Select
                value={headForm.openingBalanceType}
                onValueChange={(value: any) =>
                  setHeadForm({ ...headForm, openingBalanceType: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='debit'>Debit</SelectItem>
                  <SelectItem value='credit'>Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor='notes'>Notes</Label>
              <Textarea
                id='notes'
                value={headForm.notes}
                onChange={e => {
                  setHeadForm({ ...headForm, notes: e.target.value })
                  if (headErrors.notes) {
                    setHeadErrors({ ...headErrors, notes: '' })
                  }
                }}
                placeholder='Optional notes'
                rows={3}
                className={headErrors.notes ? 'border-red-500' : ''}
              />
              {headErrors.notes && (
                <p className='text-sm text-red-500 mt-1'>{headErrors.notes}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setHeadDialogOpen(false)}
              disabled={savingHead}
            >
              Cancel
            </Button>
            <Button onClick={handleHeadSubmit} disabled={savingHead}>
              {savingHead ? (
                <>
                  <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                  {editingHead ? 'Updating...' : 'Creating...'}
                </>
              ) : editingHead ? (
                'Update'
              ) : (
                'Create'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Group Confirmation Dialog */}
      <Dialog open={deleteGroupConfirmOpen} onOpenChange={setDeleteGroupConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Account Group</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{groupToDelete?.name}"? This action cannot be undone.
              {groupToDelete && getHeadsForGroup(groupToDelete.id).length > 0 && (
                <span className="block mt-2 text-red-600 font-semibold">
                  Warning: This group has {getHeadsForGroup(groupToDelete.id).length} account head(s) that will also be affected.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteGroupConfirmOpen(false)
                setGroupToDelete(null)
              }}
              disabled={deletingGroup !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteGroupConfirm}
              disabled={deletingGroup !== null}
            >
              {deletingGroup ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Head Confirmation Dialog */}
      <Dialog open={deleteHeadConfirmOpen} onOpenChange={setDeleteHeadConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Account Head</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{headToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteHeadConfirmOpen(false)
                setHeadToDelete(null)
              }}
              disabled={deletingHead !== null}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteHeadConfirm}
              disabled={deletingHead !== null}
            >
              {deletingHead ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Warning Dialog */}
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        feature={FeatureModule.ACCOUNTS}
        action="create account groups and heads"
      />
    </div>
  )
}


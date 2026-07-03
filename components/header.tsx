'use client'

import { SidebarTrigger } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import {
  Search,
  User,
  Settings,
  LogOut,
  Badge,
  MessageSquare,
  MapPin,
  Clock,
  Zap,
  Phone,
  LogIn,
  Palette,
  Sliders
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useNavPreferences } from '@/contexts/NavPreferencesContext'
import { NotificationDropdown } from '@/components/notifications'
import { FeedbackModal } from '@/components/feedback-modal'
import { InsightRibbon } from '@/components/insight-ribbon'
import Link from 'next/link'
import { useEffect, useState, useCallback } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// ── Clock In/Out Button ──────────────────────────────────────────────────────
function ClockInOutButton() {
  const [clockedIn, setClockedIn]     = useState(false)
  const [clockedOut, setClockedOut]   = useState(false)
  const [loading, setLoading]         = useState(false)
  const [checkInTime, setCheckInTime] = useState<string | null>(null)
  const [elapsed, setElapsed]         = useState("")
  const [checked, setChecked]         = useState(false)
  const [isOnBreak, setIsOnBreak]         = useState(false)
  const [breakStartTime, setBreakStartTime] = useState<string | null>(null)
  const [breakElapsed, setBreakElapsed]     = useState("")
  const [breakAccumulated, setBreakAccumulated] = useState(0) // total break minutes from DB

  // Live elapsed timer — pauses during break, resumes after
  useEffect(() => {
    if (!clockedIn || !checkInTime || isOnBreak) { return }
    const update = () => {
      const totalMs   = Date.now() - new Date(checkInTime).getTime()
      // Subtract total break minutes already accumulated (from DB via checkStatus)
      const breakMs   = (breakAccumulated) * 60000
      const netMs     = Math.max(0, totalMs - breakMs)
      const h = Math.floor(netMs / 3600000)
      const m = Math.floor((netMs % 3600000) / 60000)
      const s = Math.floor((netMs % 60000) / 1000)
      setElapsed(`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`)
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [clockedIn, checkInTime, isOnBreak, breakAccumulated])

  // Break elapsed timer
  useEffect(() => {
    if (!isOnBreak || !breakStartTime) { setBreakElapsed(""); return }
    const update = () => {
      const diff = Date.now() - new Date(breakStartTime).getTime()
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setBreakElapsed(h > 0
        ? `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`
        : `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`
      )
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [isOnBreak, breakStartTime])

  const { user: authUser } = useAuth()
  const { hiddenNavItems, loading: navLoading } = useNavPreferences()

  const checkStatus = useCallback(async () => {
    try {
      const today = new Date()
      const month = today.getMonth() + 1
      const year  = today.getFullYear()
      const res   = await fetch(`/api/attendance?month=${month}&year=${year}`)
      const data  = await res.json()
      if (data.success) {
        const todayStr = today.toISOString().split('T')[0]
        const todayRecord = (data.data || []).find((r: any) => {
          const recDate = typeof r.date === 'string'
            ? r.date.split('T')[0]
            : new Date(r.date).toISOString().split('T')[0]
          // Must match current user's userId
          return recDate === todayStr && r.userId === authUser?.id
        })
        if (todayRecord?.checkIn && !todayRecord?.checkOut) {
          setClockedIn(true)
          setClockedOut(false)
          setCheckInTime(todayRecord.checkIn)
          setIsOnBreak(!!todayRecord.breakStart && !todayRecord.breakEnd)
          setBreakStartTime(todayRecord.breakStart && !todayRecord.breakEnd ? todayRecord.breakStart : null)
          setBreakAccumulated(todayRecord.totalBreakMinutes || 0)
        } else if (todayRecord?.checkIn && todayRecord?.checkOut) {
          setClockedIn(false)
          setClockedOut(true)
          setCheckInTime(null)
          setIsOnBreak(false)
        } else {
          setClockedIn(false)
          setClockedOut(false)
          setCheckInTime(null)
          setIsOnBreak(false)
        }
      }
    } catch {
      // silently fail
    } finally {
      setChecked(true)
    }
  }, [])

  useEffect(() => { checkStatus() }, [checkStatus])

  const handleClockIn = async () => {
    setLoading(true)
    try {
      // Get GPS location
      let lat: number | null = null, lng: number | null = null
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) =>
          navigator.geolocation?.getCurrentPosition(res, rej, { timeout: 5000 })
        )
        lat = pos.coords.latitude
        lng = pos.coords.longitude
      } catch {}

      const deviceInfo = `${navigator.platform} — ${navigator.userAgent.substring(0, 80)}`
      const res  = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: lat, longitude: lng, deviceInfo }),
      })
      const data = await res.json()
      if (data.success) {
        setClockedIn(true)
        setClockedOut(false)
        setCheckInTime(new Date().toISOString())
        const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        toast.success(`Clocked in at ${timeStr}`)
      } else {
        toast.error(data.error ?? 'Failed to clock in')
      }
    } catch {
      toast.error('Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const handleClockOut = async () => {
    setLoading(true)
    try {
      const res  = await fetch('/api/attendance/clock-out', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setClockedIn(false)
        setClockedOut(true)
        setCheckInTime(null)
        setElapsed("")
        setIsOnBreak(false)
        const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        toast.success(`Clocked out at ${timeStr}`)
      } else {
        toast.error(data.error ?? 'Failed to clock out')
      }
    } catch {
      toast.error('Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const handleBreak = async (action: 'start' | 'end') => {
    setLoading(true)
    try {
      const res  = await fetch('/api/attendance/break', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (data.success) {
        if (action === 'start') {
          setIsOnBreak(true)
          setBreakStartTime(new Date().toISOString())
        } else {
          // Add break duration to accumulated
          const breakMins = data.breakMins || 0
          setBreakAccumulated(prev => prev + breakMins)
          setIsOnBreak(false)
          setBreakStartTime(null)
        }
        setBreakElapsed("")
        toast.success(data.message ?? (action === 'start' ? 'Break started' : 'Break ended'))
      } else {
        toast.error(data.error ?? 'Failed')
      }
    } catch {
      toast.error('Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  if (!checked) return null

  // Clock out ho gaya — kuch mat dikhao
  if (clockedOut) return null

  // Env flag: set NEXT_PUBLIC_HIDE_CLOCK_IN_CLOCK_OUT=true to hide from header
  if (process.env.NEXT_PUBLIC_HIDE_CLOCK_IN_CLOCK_OUT === 'true') return null

  // Wait for nav preferences to load before showing — avoids flash when hrms is hidden
  if (navLoading) return null

  // Hide clock in/out when HRMS module is disabled in sidebar visibility settings
  if (hiddenNavItems.includes('hrms')) return null

  return (
    <div className='flex items-center gap-1.5'>
      {clockedIn && (
        isOnBreak ? (
          <span className='flex items-center gap-1.5 text-xs font-mono font-bold text-orange-600 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-full'>
            <span className='h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse' />
            {breakElapsed || '00:00'}
          </span>
        ) : elapsed ? (
          <span className='flex items-center gap-1.5 text-xs font-mono font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full'>
            <span className='h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse' />
            {elapsed}
          </span>
        ) : null
      )}
      {clockedIn && (
        <Button
          size='sm'
          variant='outline'
          title={isOnBreak ? 'End Break' : 'Break'}
          className={`h-8 w-8 p-0 ${
            isOnBreak
              ? 'border-orange-400 text-orange-600 hover:bg-orange-50'
              : 'border-yellow-400 text-yellow-600 hover:bg-yellow-50'
          }`}
          onClick={() => handleBreak(isOnBreak ? 'end' : 'start')}
          disabled={loading}
        >
          <Clock className='h-4 w-4' />
        </Button>
      )}
      <Button
        size='sm'
        variant={clockedIn ? 'destructive' : 'default'}
        title={clockedIn ? 'Clock Out' : 'Clock In'}
        className={`h-8 w-8 p-0 ${!clockedIn ? 'bg-green-600 hover:bg-green-700 text-white' : ''}`}
        onClick={clockedIn ? handleClockOut : handleClockIn}
        disabled={loading}
      >
        {loading ? (
          <Clock className='h-4 w-4 animate-spin' />
        ) : clockedIn ? (
          <LogOut className='h-4 w-4' />
        ) : (
          <LogIn className='h-4 w-4' />
        )}
      </Button>
    </div>
  )
}

// ── Main Header ──────────────────────────────────────────────────────────────
interface SubscriptionInfo {
  daysRemaining: number
  isTrialExpired?: boolean
  status?: string
}

interface HeaderProps {
  subscription?: SubscriptionInfo | null
}

export function Header({ subscription }: HeaderProps) {
  const router = useRouter() as any
  const { user, logout, loading, logoutLoading } = useAuth()
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const handleLogout = async () => {
    await logout()
  }

  const userInitials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase()
    : ''

  const isFreeTrial = subscription?.status === 'Free Trial'
  const trialDaysLeft = isFreeTrial ? subscription?.daysRemaining ?? null : null
  const isTrialExpired = isFreeTrial && subscription?.isTrialExpired === true
  const isTrialActive = isFreeTrial && !isTrialExpired && trialDaysLeft !== null && trialDaysLeft > 0

  useEffect(() => {
    if (!loading && !user) {
      const timer = setTimeout(() => {
        router.push('/auth/login')
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [user, loading, router])

  return (
    <header className='flex h-16 items-center gap-4 border-b bg-card text-card-foreground px-6'>
      <SidebarTrigger />

      <div className='flex items-center gap-4'>
        {/* Trial Banner */}
        {isTrialActive && (
          <div className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium
            ${trialDaysLeft! <= 3
              ? 'bg-red-100 text-red-700 border border-red-200'
              : trialDaysLeft! <= 7
              ? 'bg-orange-100 text-orange-700 border border-orange-200'
              : 'bg-blue-50 text-blue-700 border border-blue-200'
            }`}
          >
            <Clock className='h-3.5 w-3.5' />
            <span>
              {trialDaysLeft} day{trialDaysLeft !== 1 ? 's' : ''} left in free trial
            </span>
          </div>
        )}
        {isTrialExpired && (
          <div className='hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200'>
            <Clock className='h-3.5 w-3.5' />
            <span>Trial expired</span>
          </div>
        )}
      </div>

      {/* AI insight ribbon — typewriter banner with page-aware tips.
          Sits between the trial banner (left) and right-side controls.
          When the ribbon is hidden (unsupported pages / mobile), the
          ml-auto on the right group keeps the controls pinned right. */}
      <InsightRibbon />

      <div className='flex items-center gap-2 ml-auto'>
        {/* Upgrade CTA for trial users */}
        {(isTrialActive || isTrialExpired) && (
          <div className='hidden md:flex items-center gap-2'>
            <Button
              size='sm'
              variant='outline'
              className='text-xs h-8 border-blue-300 text-blue-600 hover:bg-blue-50'
              onClick={() => window.open('tel:+919251643282', '_blank')}
            >
              <Phone className='h-3.5 w-3.5 mr-1' />
              Call for Demo
            </Button>
            <Button
              size='sm'
              className={`text-xs h-8 ${isTrialExpired ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'} text-white`}
              onClick={() => router.push('/billing')}
            >
              <Zap className='h-3.5 w-3.5 mr-1' />
              {isTrialExpired ? 'Renew Now' : 'Upgrade Now'}
            </Button>
          </div>
        )}
        {!loading && !user && ''}
                {/* Clock In / Out — visible to all logged-in users */}
                {user && !loading && <ClockInOutButton />}


        {user && !loading && (
          <div className='hidden md:block text-sm text-gray-600 mr-2'>
            Welcome, {user.firstName}!
          </div>
        )}


        {/* Worker Tracking link */}
        {user && !loading && (
          <Link
            href='/attendance'
            className='relative group text-sm text-gray-600 p-2 rounded-md hover:bg-gray-100'
          >
            <MapPin className='h-4 w-4 text-blue-600 hover:text-blue-800' />
            <span
              className='absolute top-full left-1/2 -translate-x-1/2 mt-2 opacity-0 group-hover:opacity-100
                bg-gray-800 text-white text-xs px-2 py-1 rounded shadow transition-all whitespace-nowrap'
            >
              Associate Attendance
            </span>
          </Link>
        )}

        <NotificationDropdown />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' className='relative h-8 w-8 rounded-full'>
              <Avatar className='h-8 w-8'>
                <AvatarFallback>{userInitials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuLabel className='font-normal'>
              <div className='flex flex-col space-y-1'>
                {user && (
                  <>
                    <p className='text-sm font-medium leading-none'>
                      {user.firstName} {user.lastName}
                    </p>
                    <p className='text-xs leading-none text-muted-foreground'>
                      {user.email}
                    </p>
                    <div className='flex items-center gap-2'>
                      <span className='text-xs leading-none text-muted-foreground'>
                        {user.company?.name}
                      </span>
                      {user.company?.subscriptionPlan && (
                        <span className='text-[10px] px-1.5 py-0 bg-secondary text-secondary-foreground rounded-sm'>
                          {user.company.subscriptionPlan}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/profile')}>
              <User className='mr-2 h-4 w-4' />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/settings')}>
              <Settings className='mr-2 h-4 w-4' />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/appearance')}>
              <Palette className='mr-2 h-4 w-4' />
              Appearance
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/system-settings')}>
              <Sliders className='mr-2 h-4 w-4' />
              System Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/billing')}>
              <Settings className='mr-2 h-4 w-4' />
              Billing
            </DropdownMenuItem>
            <FeedbackModal>
              <DropdownMenuItem onSelect={e => e.preventDefault()}>
                <MessageSquare className='mr-2 h-4 w-4' />
                <div className='flex flex-col'>
                  <span>Send Feedback</span>
                  <span className='text-xs text-muted-foreground'>Beta Version</span>
                </div>
              </DropdownMenuItem>
            </FeedbackModal>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={e => { e.preventDefault(); setShowLogoutConfirm(true) }}
              disabled={logoutLoading}
              className='text-red-600 focus:text-red-600'
            >
              <LogOut className='mr-2 h-4 w-4' />
              {logoutLoading ? 'Signing out...' : 'Sign out'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <AlertDialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will be logged out of your account and redirected to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={logoutLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLogout}
              disabled={logoutLoading}
              className='bg-red-600 hover:bg-red-700 text-white'
            >
              {logoutLoading ? 'Signing out...' : 'Yes, sign out'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  )
}

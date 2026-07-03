'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { 
  Menu,
  X,
  LogOut
} from 'lucide-react'
import NotificationDropdown from './notification-dropdown'
import ClockButton from './clock-button'

interface WorkerTopNavProps {
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  onLogout: () => void
  onToggleSidebar: () => void
  isSidebarOpen: boolean
}

export default function WorkerTopNav({ user, onLogout, onToggleSidebar, isSidebarOpen }: WorkerTopNavProps) {
  const pathname = usePathname()
  const router = useRouter()

  return (
    <div className="bg-white shadow-sm border-b lg:ml-64">
      <div className="px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Left side - Mobile menu button and page title */}
          <div className="flex items-center space-x-4">
            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleSidebar}
              className="lg:hidden"
            >
              {isSidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>

            {/* Page title based on current route */}
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                {pathname === '/workers/dashboard' && 'Dashboard'}
                {pathname === '/workers/sessions' && 'Check In/Out'}
                {pathname === '/workers/projects' && 'Projects'}
                {pathname === '/workers/notifications' && 'Notifications'}
                {pathname === '/workers/time-tracking' && 'Time Tracking'}
                {pathname === '/workers/attendance' && 'Attendance'}
                {pathname === '/workers/profile' && 'Profile'}
                {pathname.startsWith('/workers/projects/') && pathname !== '/workers/projects' && 'Project Details'}
                {pathname.startsWith('/workers/projects/') && pathname.includes('/location') && 'Project Location'}
                {!pathname.startsWith('/workers/') && 'Associate Portal'}
              </h1>
            </div>
          </div>

          {/* Right side - Notifications and user menu */}
          <div className="flex items-center space-x-4">
            {/* Clock In/Out button - only show if user exists */}
            {user && <ClockButton />}

            {/* Notification dropdown - only show if user exists */}
            {user && <NotificationDropdown userId={user.id} />}

            {/* User info and logout - only show if user exists */}
            {user && (
              <div className="flex items-center space-x-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium text-gray-900">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onLogout}
                  className="text-gray-600 hover:text-gray-900"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="ml-2 hidden sm:inline">Logout</span>
                </Button>
              </div>
            )}

            {/* Loading state when user is not loaded */}
            {!user && (
              <div className="flex items-center space-x-3">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-medium text-gray-500">Loading...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

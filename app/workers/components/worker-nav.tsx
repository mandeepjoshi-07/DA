"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Home,
  MapPin,
  Clock,
  Calendar,
  User,
  LogOut,
  Menu,
  X,
  CheckCircle,
  BarChart3,
  Leaf,
  FileText,
  Wrench,
  Navigation,
} from "lucide-react"
import { cn } from "@/lib/utils"
import WorkerTopNav from "./worker-top-nav"

interface WorkerNavProps {
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  onLogout: () => void
}

export default function WorkerNav({ user, onLogout }: WorkerNavProps) {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  const toggleSidebar = () => {
    setIsOpen(!isOpen)
  }

  const navigation = [
    { name: "Dashboard", href: "/workers/dashboard", icon: Home },
    { name: "Check In/Out", href: "/workers/sessions", icon: CheckCircle },
    { name: "Projects",     href: "/workers/projects",     icon: MapPin },
    { name: "Maintenance",  href: "/workers/maintenance",  icon: Wrench },
    { name: "Sites",        href: "/workers/sites",        icon: Navigation },
    { name: "Time Tracking", href: "/workers/time-tracking", icon: Clock },
    { name: "Attendance", href: "/workers/attendance", icon: Calendar },
    { name: "Leaves",     href: "/workers/leaves",     icon: Leaf },
    { name: "Payslips",   href: "/workers/payslips",   icon: FileText },
    { name: "Profile",    href: "/workers/profile",    icon: User },
  ]

  return (
    <>
      {/* Top Navigation Bar */}
      <WorkerTopNav 
        user={user} 
        onLogout={onLogout} 
        onToggleSidebar={toggleSidebar}
        isSidebarOpen={isOpen}
      />

      {/* Sidebar */}
      <div className={cn(
        "fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-center h-16 px-4 border-b">
            <h1 className="text-xl font-bold text-gray-900">Associate Portal</h1>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-2">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              return (
                <button
                  key={item.name}
                  onClick={() => {
                    router.push(item.href)
                    setIsOpen(false)
                  }}
                  className={cn(
                    "flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors w-full text-left",
                    isActive
                      ? "bg-blue-100 text-blue-700"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span>{item.name}</span>
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  )
}

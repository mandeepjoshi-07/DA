import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  CalendarDays,
  Thermometer,
  MapPin,
  DollarSign,
  Package,
  Users,
  FileText,
  Plus,
  Calculator,
  BarChart3
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { toast } from "sonner"

interface QuickAction {
  title: string
  description?: string
  icon: React.ComponentType<{ className?: string }>
  href: string
  variant?: "default" | "outline" | "secondary" | "destructive" | "ghost" | "link"
  color?: string
  permission?: string // FeatureModule key required
}

const defaultActions: QuickAction[] = [
  { title: "New Project",         description: "Create a new HVAC project",       icon: CalendarDays, href: "/projects/new",        color: "text-blue-600",   variant: "outline", permission: "PROJECTS" },
  { title: "Heat Load Calculator", description: "Calculate heat loads for spaces", icon: Thermometer,  href: "/projects",           color: "text-green-600",  variant: "outline", permission: "PROJECTS" },
  { title: "Track Associates",        description: "Monitor field operations",        icon: MapPin,       href: "/tracking",           color: "text-orange-600", variant: "outline", permission: "WORKER_TRACKING" },
  { title: "Create Invoice",       description: "Generate new invoices",           icon: DollarSign,   href: "/invoices/new",       color: "text-purple-600", variant: "outline", permission: "FINANCIAL" },
  { title: "Add Inventory",        description: "Add new inventory items",         icon: Package,      href: "/items",              color: "text-indigo-600", variant: "outline", permission: "INVENTORY" },
  { title: "Manage Users",         description: "Add or edit team members",        icon: Users,        href: "/users",              color: "text-pink-600",   variant: "outline", permission: "MANAGEMENT" },
  { title: "Generate Reports",     description: "Create detailed reports",         icon: FileText,     href: "/reports",            color: "text-teal-600",   variant: "outline", permission: "FINANCIAL" },
  { title: "Premium Calculator",   description: "Advanced HVAC calculations",      icon: Calculator,   href: "/premium-calculator", color: "text-amber-600",  variant: "outline", permission: "OPERATIONS" },
]

interface QuickActionsProps {
  title?: string
  description?: string
  actions?: QuickAction[]
  columns?: 2 | 3 | 4
  showCreateButton?: boolean
  onCreateClick?: () => void
}

export function QuickActions({
  title = "Quick Actions",
  description = "Common tasks to get you started",
  actions = defaultActions,
  columns = 4,
  showCreateButton = false,
  onCreateClick
}: QuickActionsProps) {
  const router = useRouter()
  const { user } = useAuth()

  const isAdminRole = ['super_admin', 'superAdmin', 'admin', 'owner'].includes(user?.role || '')

  const userPermissions: string[] = (() => {
    if (isAdminRole) return []
    const p = (user as any)?.permissions
    if (Array.isArray(p)) return p.map((x: any) => String(x).toUpperCase())
    if (typeof p === 'string') { try { return (JSON.parse(p) as any[]).map((x: any) => String(x).toUpperCase()) } catch { return [] } }
    return []
  })()

  const hasPermission = (permission?: string) => {
    if (!permission) return true
    if (isAdminRole) return true
    return userPermissions.includes(permission.toUpperCase())
  }

  const handleActionClick = (action: QuickAction) => {
    if (!hasPermission(action.permission)) {
      toast.error(`You don't have permission to access ${action.title}`)
      return
    }
    router.push(action.href)
  }

  // Filter actions based on permissions
  const visibleActions = actions.filter(a => hasPermission(a.permission))
  const gridCols = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
  }

  if (visibleActions.length === 0) return null

  // Cycle through 4 soft accent tones to match the mockup's tile styling.
  const ACCENTS = [
    { bg: "bg-[#0081E9]/[0.06] hover:bg-[#0081E9]/10 border-[#0081E9]/15", badge: "bg-[#0081E9]/15", icon: "text-[#0081E9]" },
    { bg: "bg-emerald-500/[0.06] hover:bg-emerald-500/10 border-emerald-500/15", badge: "bg-emerald-500/15", icon: "text-emerald-600" },
    { bg: "bg-amber-500/[0.06] hover:bg-amber-500/10 border-amber-500/15", badge: "bg-amber-500/15", icon: "text-amber-600" },
    { bg: "bg-[#003393]/[0.06] hover:bg-[#003393]/10 border-[#003393]/15", badge: "bg-[#003393]/12", icon: "text-[#003393]" },
  ]

  return (
    <Card className="border-slate-100 shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-[14px] font-bold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{description}</div>
          </div>
          {showCreateButton && onCreateClick && (
            <Button onClick={onCreateClick}>
              <Plus className="h-4 w-4 mr-2" />
              Create New
            </Button>
          )}
        </div>
        <div className={`grid gap-3 ${gridCols[columns]}`}>
          {visibleActions.map((action, index) => {
            const accent = ACCENTS[index % ACCENTS.length]
            return (
              <div
                key={index}
                onClick={() => handleActionClick(action)}
                className={`relative overflow-hidden rounded-xl p-4 text-center cursor-pointer transition-all duration-200 border hover:shadow-md hover:-translate-y-0.5 ${accent.bg}`}
              >
                <div className={`w-9 h-9 rounded-lg mx-auto mb-2 flex items-center justify-center ${accent.badge}`}>
                  <action.icon className={`w-4 h-4 ${accent.icon}`} />
                </div>
                <div className="text-[11.5px] font-semibold text-slate-900">{action.title}</div>
                {action.description && (
                  <div className="text-[10.5px] text-slate-400 mt-0.5">{action.description}</div>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

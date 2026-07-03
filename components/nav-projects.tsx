"use client"

import { Folder,  MoreHorizontal, Trash2, Plus, type LucideIcon } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { useFeatureLimits } from "@/hooks/use-feature-limits"
import { FeatureModule } from "@/lib/enums/feature-module"
import { UpgradeModal } from "@/components/upgrade-modal"
import { useState, useEffect } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

interface NavProjectsProps {
  projects: {
    name: string
    url: string
    icon: LucideIcon
    clientName?: string
    status?: string
    priority?: string
  }[]
  loading?: boolean
  title?: string
}

export function NavProjects({
  projects,
  loading = false,
  title = "Projects"
}: NavProjectsProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  const pathname = usePathname()
  const router = useRouter()
  
  // Feature limits
  const { canCreate, getCurrentCount, getLimit, showUpgradeModal, loading: limitsLoading } = useFeatureLimits()
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false)

  // Debug: Log when component mounts and limits are available
  useEffect(() => {
    const logLimits = async () => {
      console.log('NavProjects mounted', { 
        limitsLoading, 
        canCreate: await canCreate(FeatureModule.PROJECTS),
        currentCount: await getCurrentCount(FeatureModule.PROJECTS),
        limit: await getLimit(FeatureModule.PROJECTS)
      })
    }
    logLimits()
  }, [limitsLoading, canCreate, getCurrentCount, getLimit])

  // Function to handle link clicks and close mobile sidebar
  const handleLinkClick = (url: string) => {
    if (isMobile) {
      setOpenMobile(false)
    }
    router.push(url)
  }

  // Handle new project button click with limit check
  const handleNewProjectClick = async () => {
    if (!(await canCreate(FeatureModule.PROJECTS))) {
      setShowUpgradeModalState(true)
      return
    }
    handleLinkClick("/projects/new")
  }

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'in-progress':
      case 'in_progress':
      case 'active':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
      case 'on-hold':
      case 'on_hold':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>
        {title}
         <SidebarGroupAction asChild>
           <button onClick={handleNewProjectClick} title="New Project">
             <Plus />
             <span className="sr-only">New Project</span>
           </button>
         </SidebarGroupAction>
      </SidebarGroupLabel>
      <SidebarMenu>
        {loading ? (
          // Loading skeleton
          Array.from({ length: 3 }).map((_, i) => (
            <SidebarMenuItem key={i}>
              <SidebarMenuButton>
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 flex-1" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))
        ) : projects.length === 0 ? (
          // Empty state
          <SidebarMenuItem>
             <SidebarMenuButton asChild>
               <button onClick={() => handleLinkClick("/projects/new")} className="text-muted-foreground w-full text-left">
                 <Plus />
                 <span>Create your first project</span>
               </button>
             </SidebarMenuButton>
          </SidebarMenuItem>
        ) : (
          // Project items
          projects.map((item) => (
            <SidebarMenuItem key={item.name}>
               <SidebarMenuButton asChild isActive={pathname === item.url}>
                 <button onClick={() => handleLinkClick(item.url)} className="group w-full text-left">
                   <item.icon />
                   <div className="flex-1 min-w-0">
                     <div className="truncate font-medium">{item.name}</div>
                     {item.clientName && (
                       <div className="text-xs text-muted-foreground truncate">
                         {item.clientName}
                       </div>
                     )}
                   </div>
                   {item.status && (
                     <Badge
                       variant="secondary"
                       className={`text-xs px-1.5 py-0 ${getStatusColor(item.status)} group-data-[collapsible=icon]:hidden`}
                     >
                       {item.status}
                     </Badge>
                   )}
                 </button>
               </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuAction showOnHover>
                    <MoreHorizontal />
                    <span className="sr-only">More</span>
                  </SidebarMenuAction>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-48 rounded-lg"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                   <DropdownMenuItem asChild>
                     <button onClick={() => handleLinkClick(item.url)} className="w-full text-left">
                       <Folder className="text-muted-foreground" />
                       <span>View Project</span>
                     </button>
                   </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled className="text-muted-foreground">
                    <Trash2 className="text-muted-foreground" />
                    <span>Delete Project</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          ))
        )}
      </SidebarMenu>
      {!loading && projects.length > 0 && (
        <div className="px-2 py-1">
           <button 
             onClick={() => handleLinkClick("/projects")}
             className="text-xs text-muted-foreground hover:text-foreground transition-colors w-full text-left"
           >
             View all projects →
           </button>
        </div>
      )}

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName="Projects"
        currentCount={getCurrentCount(FeatureModule.PROJECTS)}
        limit={getLimit(FeatureModule.PROJECTS)}
        onUpgrade={() => {
          setShowUpgradeModalState(false)
          showUpgradeModal('Projects')
        }}
      />
    </SidebarGroup>
  )
}

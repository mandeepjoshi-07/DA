"use client"

import { ChevronRight, type LucideIcon } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useState, useEffect } from "react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,   // ✅ Import hook from provider
} from "@/components/ui/sidebar"

// Section grouping — matches the "General / Operations / People / Tools" mockup layout.
const NAV_GROUPS = ["General", "Operations", "People", "Tools"] as const
const NAV_GROUP_MAP: Record<string, (typeof NAV_GROUPS)[number]> = {
  Dashboard: "General",
  CRM: "General",
  Projects: "General",
  "Catalog & Procurement": "Operations",
  Financial: "Operations",
  Operations: "Operations",
  AMC: "Operations",
  Maintenance: "Operations",
  Management: "People",
  HRMS: "People",
  Associates: "People",
  "AI Assistant": "Tools",
  Accounts: "Tools",
}

export function NavMain({
  items,
  hasSubscriptionAccess = true,
}: {
  items: {
    title: string
    url: string
    icon?: LucideIcon
    isActive?: boolean
    onClick?: () => void
    items?: {
      title: string
      url: string
      icon?: LucideIcon
      onClick?: () => void
    }[]
  }[]
  hasSubscriptionAccess?: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()

  // If on premium-calculator pages with a projectId, treat /projects as the active context
  const premiumCalcWithProject =
    pathname.startsWith("/premium-calculator") && !!searchParams.get("projectId")
  const effectivePathname = premiumCalcWithProject ? "/projects" : pathname
  const [openSections, setOpenSections] = useState<string[]>([])
  const { state, isMobile, setOpenMobile, setOpen } = useSidebar()  // ✅ get sidebar state from provider
  const isCollapsed = state === "collapsed"

  // Collect every sub-item URL across all sections
  const allSubUrls = items.flatMap(item => item.items?.map(sub => sub.url) ?? [])

  // These URLs should only highlight on exact match — never on sub-paths
  const EXACT_ONLY_URLS = ["/premium-calculator"]

  // If any sub-item URL exactly matches the effective pathname, use exact-only matching.
  const hasExactMatch = allSubUrls.includes(effectivePathname)

  const subIsActive = (url: string) => {
    if (effectivePathname === url) return true
    // Exact-only URLs never activate via prefix match
    if (EXACT_ONLY_URLS.includes(url)) return false
    // If there's an exact match somewhere in the nav, don't activate prefix items
    if (hasExactMatch) return false
    return effectivePathname.startsWith(url + "/")
  }

  useEffect(() => {
    const activeSection = items.find(
      (item) =>
        item.items?.some((subItem) => subIsActive(subItem.url)) ||
        effectivePathname === item.url,
    )

    if (activeSection) {
      // Always replace — close all others, open only the active section
      setOpenSections([activeSection.title])
    }
  }, [effectivePathname])

  const handleSectionToggle = (sectionTitle: string, isOpen: boolean) => {
    if (isOpen) {
      // Close all other sections and open only the clicked one
      setOpenSections([sectionTitle])
    } else {
      const section = items.find((item) => item.title === sectionTitle)
      const hasActivePage = section?.items?.some((subItem) => effectivePathname === subItem.url) || effectivePathname === section?.url

      if (!hasActivePage) {
        setOpenSections([])
      }
    }
  }

  // Function to handle link clicks and close mobile sidebar
  const handleLinkClick = (url: string, onClick?: () => void) => {
    // Check if this is a create route and subscription is expired
    const createRoutes = ['/new', '/create', '/add']
    const isCreateRoute = createRoutes.some(route => url.includes(route))
    
    if (isCreateRoute && !hasSubscriptionAccess) {
      // Redirect to billing instead of the create route
      router.push('/billing')
      if (isMobile) {
        setOpenMobile(false)
      }
      return
    }

    if (isMobile) {
      setOpenMobile(false)
    }
    if (onClick) {
      onClick()
    } else {
      router.push(url)
    }
  }

  // Handle icon click - expand sidebar if collapsed
  const handleIconClick = (item: any) => {
    // If sidebar is collapsed, expand it first
    if (isCollapsed) {
      setOpen(true)
    }

    // Then handle the item click
    if (item?.items && item?.items?.length > 0) {
      // Toggle the submenu
      const isCurrentlyOpen = openSections?.includes(item?.title)
      handleSectionToggle(item?.title, !isCurrentlyOpen)
    } else {
      // Navigate directly if no submenu
      handleLinkClick(item?.url, item.onClick)
    }
  }

  // Bucket items into their mockup section (General / Operations / People / Tools),
  // preserving relative order. Anything unmapped falls into an unlabeled trailing group.
  const buckets: Record<string, typeof items> = {}
  const order: string[] = []
  items.forEach((item) => {
    const group = NAV_GROUP_MAP[item.title] ?? "Other"
    if (!buckets[group]) {
      buckets[group] = []
      order.push(group)
    }
    buckets[group].push(item)
  })
  const orderedGroups = NAV_GROUPS.filter((g) => buckets[g]).concat(
    order.filter((g) => !(NAV_GROUPS as readonly string[]).includes(g))
  )

  const renderItem = (item: (typeof items)[number]) => {
    const isActive =
      effectivePathname === item.url ||
      item.items?.some((sub) => subIsActive(sub.url))
    const isOpen = openSections.includes(item.title)

    return (
      <Collapsible
              key={item.title}
              asChild
              open={isOpen}
              onOpenChange={(open: any) => handleSectionToggle(item.title, open)}
              className="group/collapsible mb-0.5"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    tooltip={item.title}
                    isActive={isActive}
                    // isActive={isActive && !item.items}
                    asChild={!item.items}
                    onClick={() => handleIconClick(item)}
                  >
                    {item.items ? (
                      <div className="flex items-center w-full gap-2">
                        {item.icon && <item.icon className="w-3.5 h-3.5 shrink-0" />}
                        {!isCollapsed && (
                          <>
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto w-4 h-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center w-full gap-2">
                        {item.icon && <item.icon className="w-3.5 h-3.5 shrink-0" />}
                        {!isCollapsed && <span>{item.title}</span>}
                      </div>

                      //   <button 
                      //   onClick={() => handleLinkClick(item.url, item.onClick)} 
                      //   className="flex items-center w-full text-left"
                      // >
                      //   {item.icon && (
                      //     <span className="w-5 h-5 flex items-center justify-center shrink-0">
                      //       <item.icon className="w-5 h-5" />
                      //     </span>
                      //   )}
                      //   {!isCollapsed && <span>{item.title}</span>}
                      // </button>
                    )}
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                {item.items && !isCollapsed && (
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items?.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={subIsActive(subItem.url)}
                          >
                            <button
                              onClick={() => handleLinkClick(subItem.url, subItem.onClick)}
                              className="flex items-center w-full text-left"
                            >
                              {subItem.icon && (
                                <span className="w-4 h-4 flex items-center justify-center shrink-0 mr-2">
                                  <subItem.icon className="w-4 h-4" />
                                </span>
                              )}
                              <span>{subItem.title}</span>
                            </button>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                )}
              </SidebarMenuItem>
            </Collapsible>
    )
  }

  return (
    <>
      {orderedGroups.map((group) => (
        <SidebarGroup key={group} className="p-0">
          {group !== "Other" && (
            <SidebarGroupLabel className="h-auto text-[9.5px] font-bold text-slate-600 uppercase tracking-[0.08em] px-2 mb-1.5 mt-2">
              {group}
            </SidebarGroupLabel>
          )}
          <SidebarMenu>{buckets[group].map((item) => renderItem(item))}</SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}

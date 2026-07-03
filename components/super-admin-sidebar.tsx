"use client"

import { Building2, Users, CreditCard, BarChart3, Settings, Database, Zap, HelpCircle, Home, MessageSquare, Ticket, MessageCircle, BookOpen, FileText, Globe } from "lucide-react"
import { usePathname } from "next/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

const data = {
  navMain: [
    {
      title: "Overview",
      items: [
        {
          title: "Dashboard",
          url: "/super-admin/dashboard",
          icon: Home,
        },
        {
          title: "Analytics",
          url: "/super-admin/analytics",
          icon: BarChart3,
        },
      ],
    },
    {
      title: "Management",
      items: [
        {
          title: "Tenants",
          url: "/super-admin/tenants",
          icon: Building2,
        },
        {
          title: "Tenant Map",
          url: "/super-admin/tenant-map",
          icon: Globe,
        },
        {
          title: "Users",
          url: "/super-admin/users",
          icon: Users,
        },
        {
          title: "Leads",
          url: "/super-admin/leads",
          icon: MessageSquare,
        },
        {
          title: "Subscriptions",
          url: "/super-admin/subscriptions",
          icon: CreditCard,
        },
        {
          title: "Coupons",
          url: "/super-admin/coupons",
          icon: Ticket,
        },
        {
          title: "Quotations",
          url: "/super-admin/quotations",
          icon: FileText,
        },
      ],
    },
    {
      title: "Platform",
      items: [
        {
          title: "Features",
          url: "/super-admin/features",
          icon: Zap,
        },
        {
          title: "Pricing",
          url: "/super-admin/pricing",
          icon: CreditCard,
        },
        {
          title: "Database",
          url: "/super-admin/database",
          icon: Database,
        },
        {
          title: "Blogs",
          url: "/super-admin/blogs",
          icon: BookOpen,
        },
      ],
    },
    {
      title: "System",
      items: [
        {
          title: "Settings",
          url: "/super-admin/settings",
          icon: Settings,
        },
        {
          title: "Support",
          url: "/super-admin/support",
          icon: HelpCircle,
        },
        {
          title: "Contacts",
          url: "/super-admin/contacts",
          icon: MessageSquare,
        },
        {
          title: "Feedback",
          url: "/super-admin/feedback",
          icon: MessageCircle,
        },
      ],
    },
  ],
}

export function SuperAdminSidebar() {
  const pathname = usePathname()
  
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-4 py-2">
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shrink-0">
            <Building2 className="size-4" />
          </div>
          <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate font-semibold">Duct Architect</span>
            <span className="truncate text-xs text-muted-foreground">Super Admin</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {data.navMain.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel>{item.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {item.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton 
                      asChild 
                      isActive={pathname === item.url}
                      tooltip={item.title}
                    >
                      <a href={item.url}>
                        <item.icon />
                        <span>{item.title}</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <div className="p-4 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          <p>Duct Architect v2.1.0</p>
          <p>Super Admin Panel</p>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

"use client"

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { SuperAdminSidebar } from "@/components/super-admin-sidebar"
import { SuperAdminHeader } from "@/components/super-admin-header"
import { SuperAdminRouteGuard } from "@/components/super-admin-route-guard" 

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SuperAdminRouteGuard>
      <SidebarProvider>
        <SuperAdminSidebar />
        <SidebarInset>
          <SuperAdminHeader />
          <div className="flex-1 space-y-4 p-8 pt-6">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </SuperAdminRouteGuard>
  )
}

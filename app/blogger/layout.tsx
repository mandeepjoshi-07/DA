"use client"

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { BloggerSidebar } from "@/components/blogger-sidebar"
import { BloggerHeader } from "@/components/blogger-header"
import { BloggerRouteGuard } from "@/components/blogger-route-guard"

export default function BloggerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <BloggerRouteGuard>
      <SidebarProvider>
        <BloggerSidebar />
        <SidebarInset>
          <BloggerHeader />
          <div className="flex-1 space-y-4 p-8 pt-6">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </BloggerRouteGuard>
  )
}
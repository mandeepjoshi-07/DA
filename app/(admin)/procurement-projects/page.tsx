"use client"

import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { UnfulfilledProcurementProjects } from "@/components/dashboard/unfulfilled-procurement-projects"

export default function ProcurementProjectsPage() {
  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Procurement Projects"
        description="View and manage projects with unfulfilled procurement items"
        pageKey="procurement"
      />
      <UnfulfilledProcurementProjects />
    </div>
  )
}


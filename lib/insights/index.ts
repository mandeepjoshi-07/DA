import type { InsightGenerator } from "./types"
import { projectsInsights } from "./projects"
import { enquiriesInsights } from "./enquiries"
import { invoicesInsights } from "./invoices"
import { itemsInsights } from "./items"
import { maintenanceInsights } from "./maintenance"
import { dashboardInsights } from "./dashboard"
import { clientsInsights } from "./clients"
import { suppliersInsights } from "./suppliers"
import { purchaseOrdersInsights } from "./purchase-orders"

// Map page keys → insight generator. Keys match the first segment of the URL,
// so /projects/123 and /projects both land on `projects`.
export const INSIGHT_GENERATORS: Record<string, InsightGenerator> = {
  dashboard:           dashboardInsights,
  projects:            projectsInsights,
  enquiries:           enquiriesInsights,
  invoices:            invoicesInsights,
  items:               itemsInsights,
  inventory:           itemsInsights,
  maintenance:         maintenanceInsights,
  clients:             clientsInsights,
  suppliers:           suppliersInsights,
  "purchase-orders":   purchaseOrdersInsights,
}

export function getGenerator(pageKey: string | null | undefined): InsightGenerator | null {
  if (!pageKey) return null
  return INSIGHT_GENERATORS[pageKey] ?? null
}

export const SUPPORTED_PAGE_KEYS = Object.keys(INSIGHT_GENERATORS)

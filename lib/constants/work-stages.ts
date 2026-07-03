/**
 * Predefined workflow stages for HVAC projects.
 * Single source of truth — imported by project creation routes.
 * IMPORTANT: Never rename or remove existing `name` values.
 * Stage names are stored in the DB and used to determine which stages
 * are "in use" for work-stage permission locking. Only add new entries.
 */
export const PREDEFINED_WORKFLOW_STAGES = [
  {
    title: "Diagram",
    name: "Diagram",
    description: "Upload and manage project diagrams and technical drawings",
    order: 1,
    estimatedDuration: 1,
    status: "pending" as const,
    deliverables: ["Project diagrams", "Technical drawings", "Reference documents"],
  },
  {
    title: "Heat Load Calculation",
    name: "Heat Load Calculation",
    description: "Calculate heating and cooling requirements",
    order: 2,
    estimatedDuration: 3,
    status: "pending" as const,
    deliverables: ["Heat load analysis", "Cooling load calculation", "Equipment sizing recommendations"],
  },
  {
    title: "Pipe Recommendation",
    name: "Pipe Recommendation",
    description: "Recommend pipe sizes for chilled water systems based on Heat Load TR",
    order: 3,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["Pipe size references for Closed, open and TFA headers", "Wastage considerations"],
  },
  {
    title: "Site Survey",
    name: "Site Survey",
    description: "Initial site assessment and measurements",
    order: 4,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["Site measurements", "Existing system assessment", "Access requirements", "Safety considerations"],
  },
  {
    title: "System Type Recommendation",
    name: "System Type Recommendation",
    description: "Recommend appropriate HVAC system type",
    order: 5,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["System type selection", "Equipment specifications", "Efficiency ratings"],
  },
  {
    title: "Equipment Procurement",
    name: "Equipment Procurement",
    description: "Source and order required equipment",
    order: 6,
    estimatedDuration: 7,
    status: "pending" as const,
    deliverables: ["Equipment orders", "Delivery schedules", "Warranty documentation"],
  },
  {
    title: "Ductwork Planning",
    name: "Ductwork Planning",
    description: "Design ductwork layout and specifications",
    order: 7,
    estimatedDuration: 4,
    status: "pending" as const,
    deliverables: ["Ductwork drawings", "Material specifications", "Installation sequence"],
  },
  {
    title: "Ventilation & Fresh Air Planning",
    name: "Ventilation & Fresh Air Planning",
    description: "Plan ventilation and fresh air requirements",
    order: 8,
    estimatedDuration: 3,
    status: "pending" as const,
    deliverables: ["Ventilation calculations", "Fresh air requirements", "Air quality standards"],
  },
  {
    title: "Material Estimation & BoM",
    name: "Material Estimation & BoM",
    description: "Create detailed bill of materials",
    order: 9,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["Bill of materials", "Cost estimates", "Material schedules"],
  },
  {
    title: "Procurement",
    name: "Inventory Management",
    description: "Manage and track project inventory items",
    order: 10,
    estimatedDuration: 3,
    status: "pending" as const,
    deliverables: ["Inventory selection", "Item tracking", "Installation readiness"],
  },
  {
    title: "Installation Management",
    name: "Installation Management",
    description: "Oversee system installation",
    order: 11,
    estimatedDuration: 10,
    status: "pending" as const,
    deliverables: ["Installation progress", "Quality checkpoints", "Safety compliance"],
  },
  {
    title: "System Testing & Balancing",
    name: "System Testing & Balancing",
    description: "Test and balance the HVAC system",
    order: 12,
    estimatedDuration: 3,
    status: "pending" as const,
    deliverables: ["Test results", "Balancing report", "Performance verification"],
  },
  {
    title: "Inspection & Compliance",
    name: "Inspection & Compliance",
    description: "Ensure code compliance and inspections",
    order: 13,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["Inspection reports", "Compliance certificates", "Code verification"],
  },
  {
    title: "Commissioning & Handover",
    name: "Commissioning & Handover",
    description: "Commission system and handover to client",
    order: 14,
    estimatedDuration: 2,
    status: "pending" as const,
    deliverables: ["Commissioning report", "System documentation", "Training materials"],
  },
]

/** All valid stage names (derived from the constant above — always in sync) */
export const ALL_STAGE_NAMES = PREDEFINED_WORKFLOW_STAGES.map((s) => s.name)

/**
 * Given company work-stage settings, returns the stages that should be
 * created for a new project.
 *
 * Rules:
 *  - workStagesEnabled = false  → return [] (no stages at all)
 *  - workStagePermissionEnabled = false OR allowedWorkStages empty → all stages
 *  - workStagePermissionEnabled = true AND allowedWorkStages has items → filter
 *  - hvacType === "Duct" → exclude "Pipe Recommendation" stage
 *  - hvacType === "VRV" | "VRF" | "VRV + Duct" → all stages included
 */
export function getFilteredStages(
  workStagesEnabled: boolean,
  workStagePermissionEnabled: boolean,
  allowedWorkStages: string[] | null | undefined,
  hvacType?: string | null
) {
  if (!workStagesEnabled) return []

  let stages = PREDEFINED_WORKFLOW_STAGES

  if (
    workStagePermissionEnabled &&
    allowedWorkStages &&
    allowedWorkStages.length > 0
  ) {
    stages = stages.filter((s) => allowedWorkStages.includes(s.name))
  }

  // Duct projects don't use Pipe Recommendation (that's a VRV/VRF/chilled-water stage)
  const effectiveHvacType = hvacType || "Duct"
  if (effectiveHvacType === "Duct") {
    stages = stages.filter((s) => s.name !== "Pipe Recommendation")
  }

  return stages
}

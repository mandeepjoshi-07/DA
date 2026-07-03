import { prisma } from "@/lib/db"

export interface PredefinedTemplate {
  name: string
  description: string
  frequency: string
  frequencyDays?: number
  tasks: string[]
  estimatedDuration: number
  priority: string
  type: string
  category: string
}

export const MASTER_TEMPLATES: PredefinedTemplate[] = [
  // AC Systems Templates
  {
    name: "AC System - Monthly Inspection",
    description: "Monthly preventive maintenance for AC systems including filter cleaning, coil inspection, and performance check.",
    frequency: "monthly",
    tasks: [
      "Clean or replace air filters",
      "Inspect evaporator and condenser coils",
      "Check refrigerant levels",
      "Inspect electrical connections",
      "Test thermostat operation",
      "Check drain lines for clogs",
      "Lubricate moving parts",
      "Check system performance and airflow"
    ],
    estimatedDuration: 120,
    priority: "high",
    type: "preventive",
    category: "AC Systems"
  },
  {
    name: "AC System - Quarterly Service",
    description: "Comprehensive quarterly service including deep cleaning, refrigerant check, and system optimization.",
    frequency: "quarterly",
    tasks: [
      "Complete filter replacement",
      "Deep clean evaporator and condenser coils",
      "Check and adjust refrigerant charge",
      "Inspect and tighten all electrical connections",
      "Calibrate thermostat",
      "Clean drain pan and lines",
      "Check compressor operation",
      "Inspect ductwork for leaks",
      "Test safety controls",
      "Performance optimization"
    ],
    estimatedDuration: 240,
    priority: "high",
    type: "preventive",
    category: "AC Systems"
  },
  {
    name: "AC System - Annual Maintenance",
    description: "Annual comprehensive maintenance including system overhaul, efficiency testing, and component replacement.",
    frequency: "yearly",
    tasks: [
      "Complete system inspection",
      "Replace all filters and worn components",
      "Refrigerant leak detection and repair",
      "Compressor service and oil change",
      "Electrical system inspection and upgrade",
      "Ductwork cleaning and sealing",
      "Thermostat calibration and upgrade",
      "Energy efficiency testing",
      "Safety system testing",
      "Documentation and reporting"
    ],
    estimatedDuration: 480,
    priority: "critical",
    type: "preventive",
    category: "AC Systems"
  },

  // Ductwork Templates
  {
    name: "Ductwork - Quarterly Inspection",
    description: "Quarterly inspection of ductwork for leaks, damage, and cleanliness.",
    frequency: "quarterly",
    tasks: [
      "Visual inspection of all ductwork",
      "Check for air leaks and seal if needed",
      "Inspect insulation condition",
      "Check for damage or corrosion",
      "Measure airflow at registers",
      "Inspect dampers and controls",
      "Clean accessible duct sections",
      "Document findings and recommendations"
    ],
    estimatedDuration: 180,
    priority: "medium",
    type: "inspection",
    category: "Ductwork"
  },
  {
    name: "Ductwork - Annual Cleaning",
    description: "Annual deep cleaning and maintenance of ductwork system.",
    frequency: "yearly",
    tasks: [
      "Complete ductwork cleaning",
      "Remove debris and contaminants",
      "Inspect and repair leaks",
      "Replace damaged sections",
      "Re-insulate if needed",
      "Test airflow and balance",
      "Inspect and service dampers",
      "Document system condition"
    ],
    estimatedDuration: 360,
    priority: "high",
    type: "preventive",
    category: "Ductwork"
  },

  // Equipment Templates
  {
    name: "HVAC Equipment - Monthly Check",
    description: "Monthly routine check of HVAC equipment including compressors, fans, and controls.",
    frequency: "monthly",
    tasks: [
      "Visual inspection of equipment",
      "Check compressor operation",
      "Inspect fan motors and belts",
      "Check control systems",
      "Monitor performance metrics",
      "Check for unusual noises or vibrations",
      "Inspect electrical connections",
      "Document equipment status"
    ],
    estimatedDuration: 90,
    priority: "medium",
    type: "inspection",
    category: "Equipment"
  },
  {
    name: "HVAC Equipment - Quarterly Service",
    description: "Quarterly comprehensive service of HVAC equipment.",
    frequency: "quarterly",
    tasks: [
      "Complete equipment inspection",
      "Service compressor and motors",
      "Replace belts and filters",
      "Lubricate moving parts",
      "Calibrate control systems",
      "Check refrigerant systems",
      "Test safety controls",
      "Performance optimization",
      "Document service records"
    ],
    estimatedDuration: 300,
    priority: "high",
    type: "preventive",
    category: "Equipment"
  },

  // Controls Templates
  {
    name: "Control System - Monthly Inspection",
    description: "Monthly inspection and testing of HVAC control systems.",
    frequency: "monthly",
    tasks: [
      "Test thermostat operation",
      "Check sensor calibration",
      "Inspect control wiring",
      "Test safety interlocks",
      "Check programming and schedules",
      "Inspect display and indicators",
      "Test remote access if applicable",
      "Document system status"
    ],
    estimatedDuration: 60,
    priority: "medium",
    type: "inspection",
    category: "Controls"
  },
  {
    name: "Control System - Quarterly Calibration",
    description: "Quarterly calibration and optimization of control systems.",
    frequency: "quarterly",
    tasks: [
      "Calibrate all sensors",
      "Update control programming",
      "Optimize schedules",
      "Test all control functions",
      "Inspect and repair wiring",
      "Update firmware if needed",
      "Test integration with other systems",
      "Document calibration records"
    ],
    estimatedDuration: 180,
    priority: "high",
    type: "preventive",
    category: "Controls"
  },

  // Fittings Templates
  {
    name: "Fittings - Quarterly Inspection",
    description: "Quarterly inspection of HVAC fittings and connections.",
    frequency: "quarterly",
    tasks: [
      "Inspect all fittings and connections",
      "Check for leaks or damage",
      "Tighten loose connections",
      "Replace worn fittings",
      "Check insulation on fittings",
      "Test joint integrity",
      "Document condition and repairs"
    ],
    estimatedDuration: 120,
    priority: "medium",
    type: "inspection",
    category: "Fittings"
  },

  // Insulation Templates
  {
    name: "Insulation - Annual Inspection",
    description: "Annual inspection of insulation condition and effectiveness.",
    frequency: "yearly",
    tasks: [
      "Inspect insulation condition",
      "Check for damage or deterioration",
      "Measure insulation thickness",
      "Test thermal performance",
      "Replace damaged insulation",
      "Check vapor barriers",
      "Document condition and recommendations"
    ],
    estimatedDuration: 180,
    priority: "medium",
    type: "inspection",
    category: "Insulation"
  },

  // Tools Templates
  {
    name: "Tools - Monthly Inspection",
    description: "Monthly inspection and maintenance of tools and equipment.",
    frequency: "monthly",
    tasks: [
      "Inspect tool condition",
      "Check for damage or wear",
      "Clean and lubricate tools",
      "Test tool functionality",
      "Replace worn parts",
      "Calibrate measuring tools",
      "Organize tool storage",
      "Document tool status"
    ],
    estimatedDuration: 60,
    priority: "low",
    type: "inspection",
    category: "Tools"
  },

  // Hardware Templates
  {
    name: "Hardware - Quarterly Inspection",
    description: "Quarterly inspection of hardware components and fasteners.",
    frequency: "quarterly",
    tasks: [
      "Inspect hardware condition",
      "Check for corrosion or damage",
      "Tighten loose fasteners",
      "Replace damaged hardware",
      "Lubricate moving parts",
      "Check mounting integrity",
      "Document findings"
    ],
    estimatedDuration: 90,
    priority: "low",
    type: "inspection",
    category: "Hardware"
  }
]

/**
 * Create master maintenance templates (stored with companyId = null to indicate they are master templates)
 * These templates are shared across all companies
 */
export async function createMasterTemplates(createdBy: string) {
  const createdTemplates = []

  for (const template of MASTER_TEMPLATES) {
    try {
      // Check if master template already exists
      const existing = await prisma.maintenanceTemplate.findFirst({
        where: {
          companyId: null as any,
          name: template.name,
        }
      })

      if (existing) {
        console.log(`Master template "${template.name}" already exists, skipping...`)
        continue
      }

      const created = await prisma.maintenanceTemplate.create({
        data: {
          name: template.name,
          description: template.description,
          frequency: template.frequency,
          frequencyDays: template.frequencyDays || null,
          tasks: JSON.stringify(template.tasks),
          estimatedDuration: template.estimatedDuration,
          priority: template.priority,
          type: template.type,
          companyId: null as any, // Master templates have null companyId
          createdBy,
        }
      })

      createdTemplates.push(created)
      console.log(`Created master template: ${template.name}`)
    } catch (error) {
      console.error(`Error creating master template "${template.name}":`, error)
    }
  }

  return createdTemplates
}

/**
 * Copy master templates to a specific company
 */
export async function copyMasterTemplatesToCompany(companyId: string, createdBy: string) {
  // Get all master templates (where companyId is null)
  const masterTemplates = await prisma.maintenanceTemplate.findMany({
    where: {
      companyId: null as any,
    }
  })

  if (masterTemplates.length === 0) {
    console.log("No master templates found. Please create master templates first.")
    return []
  }

  const copiedTemplates = []

  for (const masterTemplate of masterTemplates) {
    try {
      // Check if template already exists for this company
      const existing = await prisma.maintenanceTemplate.findFirst({
        where: {
          companyId,
          name: masterTemplate.name,
        }
      })

      if (existing) {
        continue
      }

      // Copy master template to company
      const copied = await prisma.maintenanceTemplate.create({
        data: {
          name: masterTemplate.name,
          description: masterTemplate.description,
          frequency: masterTemplate.frequency,
          frequencyDays: masterTemplate.frequencyDays,
          tasks: masterTemplate.tasks,
          estimatedDuration: masterTemplate.estimatedDuration,
          priority: masterTemplate.priority,
          type: masterTemplate.type,
          category: masterTemplate.category,
          companyId,
          createdBy,
        }
      })

      copiedTemplates.push(copied)
    } catch (error) {
      console.error(`Error copying template "${masterTemplate.name}" to company:`, error)
    }
  }

  return copiedTemplates
}


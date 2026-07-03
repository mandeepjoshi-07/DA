import { prisma } from "@/lib/db"

// Default account groups structure (similar to Tally)
const DEFAULT_ACCOUNT_GROUPS = [
  // Assets
  {
    name: "Current Assets",
    code: "CA",
    type: "assets" as const,
    parentName: "Assets",
    children: [
      { name: "Cash and Bank", code: "CB", type: "assets" as const },
      { name: "Accounts Receivable", code: "AR", type: "assets" as const },
      { name: "Inventory", code: "INV", type: "assets" as const },
      { name: "Prepaid Expenses", code: "PE", type: "assets" as const },
    ],
  },
  {
    name: "Fixed Assets",
    code: "FA",
    type: "assets" as const,
    parentName: "Assets",
    children: [
      { name: "Plant and Machinery", code: "PM", type: "assets" as const },
      { name: "Furniture and Fixtures", code: "FF", type: "assets" as const },
      { name: "Vehicles", code: "VEH", type: "assets" as const },
      { name: "Computer Equipment", code: "CE", type: "assets" as const },
    ],
  },
  {
    name: "Investments",
    code: "INV",
    type: "assets" as const,
    parentName: "Assets",
  },
  {
    name: "Loans and Advances (Assets)",
    code: "LAA",
    type: "assets" as const,
    parentName: "Assets",
  },

  // Liabilities
  {
    name: "Current Liabilities",
    code: "CL",
    type: "liabilities" as const,
    parentName: "Liabilities",
    children: [
      { name: "Accounts Payable", code: "AP", type: "liabilities" as const },
      { name: "Short-term Loans", code: "STL", type: "liabilities" as const },
      { name: "Accrued Expenses", code: "AE", type: "liabilities" as const },
      { name: "Tax Payable", code: "TP", type: "liabilities" as const },
    ],
  },
  {
    name: "Long-term Liabilities",
    code: "LTL",
    type: "liabilities" as const,
    parentName: "Liabilities",
    children: [
      { name: "Long-term Loans", code: "LTL", type: "liabilities" as const },
      { name: "Bonds Payable", code: "BP", type: "liabilities" as const },
    ],
  },

  // Income
  {
    name: "Sales",
    code: "SAL",
    type: "income" as const,
    parentName: "Income",
    children: [
      { name: "Product Sales", code: "PS", type: "income" as const },
      { name: "Service Revenue", code: "SR", type: "income" as const },
    ],
  },
  {
    name: "Other Income",
    code: "OI",
    type: "income" as const,
    parentName: "Income",
    children: [
      { name: "Interest Income", code: "II", type: "income" as const },
      { name: "Discount Received", code: "DR", type: "income" as const },
      { name: "Miscellaneous Income", code: "MI", type: "income" as const },
    ],
  },

  // Expenses
  {
    name: "Direct Expenses",
    code: "DE",
    type: "expenses" as const,
    parentName: "Expenses",
    children: [
      { name: "Cost of Goods Sold", code: "COGS", type: "expenses" as const },
      { name: "Purchase", code: "PUR", type: "expenses" as const },
      { name: "Direct Labor", code: "DL", type: "expenses" as const },
    ],
  },
  {
    name: "Indirect Expenses",
    code: "IE",
    type: "expenses" as const,
    parentName: "Expenses",
    children: [
      { name: "Salaries and Wages", code: "SW", type: "expenses" as const },
      { name: "Rent", code: "RENT", type: "expenses" as const },
      { name: "Utilities", code: "UTIL", type: "expenses" as const },
      { name: "Office Supplies", code: "OS", type: "expenses" as const },
      { name: "Travel Expenses", code: "TE", type: "expenses" as const },
      { name: "Marketing Expenses", code: "ME", type: "expenses" as const },
      { name: "Depreciation", code: "DEP", type: "expenses" as const },
      { name: "Interest Expense", code: "IE", type: "expenses" as const },
    ],
  },

  // Capital
  {
    name: "Capital Account",
    code: "CAP",
    type: "capital" as const,
    parentName: "Capital",
  },
  {
    name: "Reserves and Surplus",
    code: "RS",
    type: "capital" as const,
    parentName: "Capital",
  },
]

/**
 * Seed default account groups for a company
 * Creates the standard chart of accounts structure
 */
export async function seedDefaultAccountGroups(companyId: string): Promise<void> {
  try {
    console.log(`Seeding default account groups for company: ${companyId}`)

    // Check if account groups already exist
    const existingGroups = await prisma.accountGroup.findMany({
      where: { companyId, isSystem: true },
    })

    if (existingGroups.length > 0) {
      console.log(`Account groups already exist for company ${companyId}. Skipping seed.`)
      return
    }

    // Create main groups first (Assets, Liabilities, Income, Expenses, Capital)
    const mainGroups = [
      { name: "Assets", code: "ASS", type: "assets" as const },
      { name: "Liabilities", code: "LIAB", type: "liabilities" as const },
      { name: "Income", code: "INC", type: "income" as const },
      { name: "Expenses", code: "EXP", type: "expenses" as const },
      { name: "Capital", code: "CAP", type: "capital" as const },
    ]

    const createdMainGroups: Record<string, string> = {}

    for (const mainGroup of mainGroups) {
      const group = await prisma.accountGroup.create({
        data: {
          name: mainGroup.name,
          code: mainGroup.code,
          type: mainGroup.type,
          companyId,
          isSystem: true,
        },
      })
      createdMainGroups[mainGroup.name] = group.id
    }

    // Create sub-groups
    for (const groupData of DEFAULT_ACCOUNT_GROUPS) {
      const parentId = createdMainGroups[groupData.parentName]

      const subGroup = await prisma.accountGroup.create({
        data: {
          name: groupData.name,
          code: groupData.code,
          type: groupData.type,
          parentId,
          companyId,
          isSystem: true,
        },
      })

      // Create children if any
      if (groupData.children) {
        for (const childData of groupData.children) {
          await prisma.accountGroup.create({
            data: {
              name: childData.name,
              code: childData.code,
              type: childData.type,
              parentId: subGroup.id,
              companyId,
              isSystem: true,
            },
          })
        }
      }
    }

    console.log(`Successfully seeded default account groups for company: ${companyId}`)
  } catch (error) {
    console.error(`Error seeding account groups for company ${companyId}:`, error)
    throw error
  }
}

/**
 * Seed default account groups for all existing companies
 */
export async function seedAccountGroupsForAllCompanies(): Promise<void> {
  try {
    const companies = await prisma.company.findMany({
      select: { id: true, name: true },
    })

    console.log(`Seeding account groups for ${companies.length} companies...`)

    for (const company of companies) {
      try {
        await seedDefaultAccountGroups(company.id)
      } catch (error) {
        console.error(`Failed to seed account groups for company ${company.name} (${company.id}):`, error)
        // Continue with other companies
      }
    }

    console.log("Completed seeding account groups for all companies")
  } catch (error) {
    console.error("Error seeding account groups for all companies:", error)
    throw error
  }
}


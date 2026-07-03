import { MASTER_TEMPLATES, createMasterTemplates, copyMasterTemplatesToCompany } from "../lib/utils/maintenance-template-master"
import { prisma } from "../lib/db"

async function seedMaintenanceTemplates() {
  console.log("Starting maintenance template seeding...")

  try {
    // Step 1: Create or get a system admin user for master templates
    let systemAdmin = await prisma.user.findFirst({
      where: {
        role: "super_admin",
      },
    })

    if (!systemAdmin) {
      // Try to find any admin user
      systemAdmin = await prisma.user.findFirst({
        where: {
          role: {
            in: ["admin", "owner"],
          },
        },
      })
    }

    if (!systemAdmin) {
      console.log("No admin user found. Creating master templates requires at least one admin user.")
      console.log("Master templates will be created with the first available user when companies are created.")
      return
    }

    // Step 2: Create master templates (companyId = null)
    console.log("\nCreating master maintenance templates...")
    const masterTemplates = await createMasterTemplates(systemAdmin.id)
    console.log(`Created ${masterTemplates.length} master templates.`)

    // Step 3: Copy master templates to all existing companies
    console.log("\nCopying master templates to existing companies...")
    const companies = await prisma.company.findMany({
      include: {
        users: {
          where: {
            role: {
              in: ["admin", "owner", "manager"],
            },
          },
          take: 1,
        },
      },
    })

    let totalCopied = 0

    for (const company of companies) {
      const creator = company.users[0]

      if (!creator) {
        console.log(`Skipping company ${company.name} - no admin user found`)
        continue
      }

      const copied = await copyMasterTemplatesToCompany(company.id, creator.id)
      totalCopied += copied.length
      console.log(`Copied ${copied.length} templates to company: ${company.name}`)
    }

    console.log(`\nSeeding completed!`)
    console.log(`- Created ${masterTemplates.length} master templates`)
    console.log(`- Copied templates to ${companies.length} companies (${totalCopied} total copies)`)
  } catch (error) {
    console.error("Error seeding maintenance templates:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Run the seed function
seedMaintenanceTemplates()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })


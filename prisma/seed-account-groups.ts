import { seedAccountGroupsForAllCompanies } from "../lib/utils/account-seed"
import { prisma } from "../lib/db"

async function main() {
  console.log("🌱 Seeding default account groups for all companies...")

  try {
    await seedAccountGroupsForAllCompanies()
    console.log("✅ Account groups seeding completed successfully!")
  } catch (error) {
    console.error("❌ Error seeding account groups:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

main()
  .catch((error) => {
    console.error("Fatal error:", error)
    process.exit(1)
  })


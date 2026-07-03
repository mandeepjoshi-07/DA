import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`po_payments\` (
      \`id\` VARCHAR(191) NOT NULL,
      \`purchaseOrderId\` VARCHAR(191) NOT NULL,
      \`amount\` DECIMAL(12,2) NOT NULL,
      \`paymentDate\` DATETIME(3) NOT NULL,
      \`paymentMethod\` VARCHAR(191) NOT NULL,
      \`referenceNo\` VARCHAR(191) NULL,
      \`notes\` LONGTEXT NULL,
      \`companyId\` VARCHAR(191) NOT NULL,
      \`createdBy\` VARCHAR(191) NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      INDEX \`po_payments_purchaseOrderId_idx\` (\`purchaseOrderId\`),
      INDEX \`po_payments_companyId_idx\` (\`companyId\`),
      CONSTRAINT \`po_payments_purchaseOrderId_fkey\` FOREIGN KEY (\`purchaseOrderId\`) REFERENCES \`purchase_orders\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`po_payments_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  `)
  console.log("✓ po_payments table created successfully")
}

main()
  .catch((e) => { console.error("Error:", e.message); process.exit(1) })
  .finally(() => prisma.$disconnect())

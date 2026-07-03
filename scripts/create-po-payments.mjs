import { createConnection } from "mysql2/promise"

const conn = await createConnection({
  host: "103.195.4.8",
  port: 3306,
  user: "new_ductmaster",
  password: "esh@len$1",
  database: "new_admin_ductmaster",
})

try {
  await conn.execute(`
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
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `)
  console.log("SUCCESS: po_payments table created")
} catch (err) {
  console.error("Error:", err.message, "| errno:", err.errno)
  process.exit(1)
} finally {
  await conn.end()
}

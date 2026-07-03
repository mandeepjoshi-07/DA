const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
async function main() {
  const cols = await prisma.$queryRaw`SHOW COLUMNS FROM leave_applications`
  console.log(cols.map(c => c.Field))
}
main().catch(console.error).finally(() => prisma.$disconnect())

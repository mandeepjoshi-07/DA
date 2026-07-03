const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
async function main() {
  const lt = await prisma.leaveType.findMany({ take: 20 })
  console.log('Leave Types:', JSON.stringify(lt, null, 2))
}
main().catch(console.error).finally(() => prisma.$disconnect())

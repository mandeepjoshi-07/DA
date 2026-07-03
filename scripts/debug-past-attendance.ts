import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function debugPastRecords() {
  const now = new Date()
  const today = now.toISOString().split("T")[0]

  try {
    const openRecords: any[] = await prisma.$queryRawUnsafe(`
      SELECT id, checkIn, date, totalBreakMinutes, status
      FROM attendance
      WHERE checkIn IS NOT NULL AND checkOut IS NULL AND date < ?
    `, today)

    if (openRecords.length > 0) {
      console.log("Found records:", openRecords.map(r => ({id: r.id, date: r.date, checkIn: r.checkIn})))
    } else {
      console.log("No records found.")
    }

  } catch (error) {
    console.error(error)
  } finally {
    await prisma.$disconnect()
  }
}

debugPastRecords()

import { prisma } from "@/lib/db"

async function fixPastRecords() {
  const now = new Date()
  const today = now.toISOString().split("T")[0]

  try {
    const openRecords: any[] = await prisma.$queryRawUnsafe(`
      SELECT id, checkIn, date, totalBreakMinutes, status
      FROM attendance
      WHERE checkIn IS NOT NULL AND checkOut IS NULL AND date < ?
    `, today)

    if (openRecords.length === 0) {
      console.log("No past open records found. Everything is up to date!")
      return
    }

    let updated = 0
    for (const rec of openRecords) {
      const dateObj = typeof rec.date === "string" ? new Date(rec.date) : rec.date;
      const yyyy = dateObj.getUTCFullYear()
      const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0")
      const dd = String(dateObj.getUTCDate()).padStart(2, "0")
      
      const clockOutTime = new Date(`${yyyy}-${mm}-${dd}T18:30:00.000Z`)
      const checkInTime = new Date(rec.checkIn)

      const diffMs = Math.max(clockOutTime.getTime() - checkInTime.getTime(), 0)
      const breakMs = (rec.totalBreakMinutes || 0) * 60000
      const netMs = Math.max(diffMs - breakMs, 0)
      const workHours = Math.round((netMs / 3600000) * 100) / 100
      const status = Math.floor(netMs / 60000) < 240 ? "half_day" : rec.status ?? "present"

      await prisma.$executeRawUnsafe(
        `UPDATE attendance SET checkOut = ?, workHours = ?, status = ?, updatedAt = ? WHERE id = ?`,
        clockOutTime, workHours, status, now, rec.id
      )
      updated++
    }

    console.log(`Successfully updated ${updated} old records to 12:00 AM check-out.`)
  } catch (error) {
    console.error("Failed to update records:", error)
  } finally {
    await prisma.$disconnect()
  }
}

fixPastRecords()

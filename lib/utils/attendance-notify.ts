import { prisma } from "@/lib/db"

const db = prisma as any

/**
 * Send attendance activity notification to all admins of the company
 * action: "clock_in" | "clock_out" | "break_start" | "break_end"
 */
export async function notifyAdminAttendance(
  companyId: string,
  employeeName: string,
  action: "clock_in" | "clock_out" | "break_start" | "break_end",
  excludeUserId?: string,
  employeeRole?: string
) {
  try {
    const messages: Record<string, { title: string; message: string }> = {
      clock_in:    { title: "Employee Clocked In",   message: `${employeeName} has clocked in` },
      clock_out:   { title: "Employee Clocked Out",  message: `${employeeName} has clocked out` },
      break_start: { title: "Employee On Break",     message: `${employeeName} has started a break` },
      break_end:   { title: "Employee Resumed Work", message: `${employeeName} has ended their break` },
    }

    const { title, message } = messages[action]

    // manager's action → notify admin/super_admin only
    // everyone else → notify manager + admin + hr_admin
    const isApplicantManager = ["manager", "admin", "super_admin", "hr_admin"].includes(employeeRole || "")
    const targetRoles = isApplicantManager
      ? "'admin','super_admin'"
      : "'manager','admin','super_admin','hr_admin'"

    const targets: any[] = await db.$queryRawUnsafe(
      `SELECT id FROM users WHERE companyId = ? AND role IN (${targetRoles}) AND isActive = 1`,
      companyId
    )

    if (!targets.length) return

    const now = new Date()
    for (const target of targets) {
      if (excludeUserId && target.id === excludeUserId) continue
      const notifId = `notif_att_${Date.now()}_${Math.random().toString(36).slice(2)}`
      await db.$executeRawUnsafe(
        `INSERT INTO notifications (id, userId, companyId, title, message, type, isRead, createdAt)
         VALUES (?,?,?,?,?,'info',0,?)`,
        notifId, target.id, companyId, title, message, now
      )
    }
  } catch (e) {
    console.error("Attendance notification error:", e)
  }
}

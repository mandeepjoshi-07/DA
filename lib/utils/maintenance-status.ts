type MaintenanceLike = {
  status?: string | null
  scheduledDate?: Date | string | null
}

const CLOSED_STATUSES = new Set(["completed", "cancelled"])

export function startOfLocalDay(date: Date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function getMaintenanceDerivedStatus(record: MaintenanceLike, now: Date = new Date()) {
  const status = record.status || "scheduled"
  const scheduledDate = record.scheduledDate ? new Date(record.scheduledDate) : null
  const dueDay = scheduledDate ? startOfLocalDay(scheduledDate) : null
  const today = startOfLocalDay(now)
  const isClosed = CLOSED_STATUSES.has(status)
  const isOverdue = !!dueDay && dueDay < today && !isClosed
  const daysOverdue = isOverdue && dueDay
    ? Math.max(1, Math.floor((today.getTime() - dueDay.getTime()) / 86400000))
    : 0

  return {
    isOverdue,
    daysOverdue,
    derivedStatus: isOverdue ? "overdue" : status,
    urgencyRank: isOverdue ? 0 : status === "in_progress" ? 1 : status === "scheduled" || status === "pending" ? 2 : 3,
  }
}

export function sortMaintenanceByUrgency<T extends MaintenanceLike>(records: T[]) {
  return [...records].sort((a, b) => {
    const aStatus = getMaintenanceDerivedStatus(a)
    const bStatus = getMaintenanceDerivedStatus(b)
    if (aStatus.urgencyRank !== bStatus.urgencyRank) return aStatus.urgencyRank - bStatus.urgencyRank

    const aDate = a.scheduledDate ? new Date(a.scheduledDate).getTime() : Number.MAX_SAFE_INTEGER
    const bDate = b.scheduledDate ? new Date(b.scheduledDate).getTime() : Number.MAX_SAFE_INTEGER
    return aDate - bDate
  })
}

"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Calendar, ChevronLeft, ChevronRight, Loader2, List } from "lucide-react"
import { maintenanceService, type MaintenanceRecord } from "@/lib/services/maintenance.service"
import { EmptyState } from "@/components/ui/empty-state"
import { useFormatting } from "@/lib/hooks/use-formatting"

type CalendarView = 'month' | 'week' | 'day' | 'events'

interface MaintenanceCalendarProps {
  maintenanceRecords: MaintenanceRecord[]
  onMaintenanceClick: (id: string) => void
  loading?: boolean
}

// Returns theme-aware Tailwind classes for event cards based on priority
function getPriorityCardClasses(priority: string): { bg: string; borderLeft: string; legendBg: string } {
  const color = maintenanceService.getPriorityColor(priority)
  if (color === 'destructive') {
    return { bg: 'bg-red-500/15', borderLeft: 'border-l-red-500', legendBg: 'bg-red-500/20 border-l-red-500' }
  }
  if (color === 'warning') {
    return { bg: 'bg-yellow-500/15', borderLeft: 'border-l-yellow-500', legendBg: 'bg-yellow-500/20 border-l-yellow-500' }
  }
  return { bg: 'bg-blue-500/15', borderLeft: 'border-l-blue-500', legendBg: 'bg-blue-500/20 border-l-blue-500' }
}

export function MaintenanceCalendar({
  maintenanceRecords,
  onMaintenanceClick,
  loading = false,
}: MaintenanceCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<CalendarView>('month')
  const { formatDate } = useFormatting()

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  }

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay()
  }

  const getMaintenanceForDate = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0]
    return maintenanceRecords.filter(record => {
      if (!record.scheduledDate) return false
      const recordDate = new Date(record.scheduledDate).toISOString().split('T')[0]
      return recordDate === dateStr
    })
  }

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev)
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1)
      } else {
        newDate.setMonth(newDate.getMonth() + 1)
      }
      return newDate
    })
  }

  const navigateWeek = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev)
      const daysToAdd = direction === 'prev' ? -7 : 7
      newDate.setDate(newDate.getDate() + daysToAdd)
      return newDate
    })
  }

  const navigateDay = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev)
      const daysToAdd = direction === 'prev' ? -1 : 1
      newDate.setDate(newDate.getDate() + daysToAdd)
      return newDate
    })
  }

  const getWeekStart = (date: Date) => {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day
    return new Date(d.setDate(diff))
  }

  const getWeekEnd = (date: Date) => {
    const weekStart = getWeekStart(date)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    return weekEnd
  }

  const getWeekDays = (date: Date) => {
    const weekStart = getWeekStart(date)
    const days = []
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart)
      day.setDate(weekStart.getDate() + i)
      days.push(day)
    }
    return days
  }

  const renderMonthView = () => {
    const daysInMonth = getDaysInMonth(currentDate)
    const firstDay = getFirstDayOfMonth(currentDate)
    const days = []

    for (let i = 0; i < firstDay; i++) {
      days.push(
        <div key={`empty-${i}`} className="h-24 border border-border bg-muted/20" />
      )
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
      const maintenanceForDay = getMaintenanceForDate(date)
      const isToday = new Date().toDateString() === date.toDateString()

      days.push(
        <div
          key={day}
          className={`h-24 border border-border p-1 overflow-y-auto transition-colors ${
            isToday ? 'bg-primary/10 border-primary/40' : 'hover:bg-muted/50'
          }`}
        >
          <div className={`text-sm font-medium mb-1 ${isToday ? 'text-primary font-bold' : 'text-foreground'}`}>
            {day}
          </div>
          <div className="space-y-1">
            {maintenanceForDay.map(record => {
              const { bg, borderLeft } = getPriorityCardClasses(record.priority)
              return (
                <div
                  key={record.id}
                  className={`text-xs p-1 rounded cursor-pointer hover:opacity-80 transition-opacity border-l-[3px] ${bg} ${borderLeft}`}
                  onClick={() => onMaintenanceClick(record.id)}
                  title={`${record.title} - ${record.equipmentName}`}
                >
                  <div className="font-medium truncate text-foreground">{record.title}</div>
                  <div className="text-muted-foreground truncate">{record.equipmentName}</div>
                  <div className="flex items-center justify-between mt-1">
                    <Badge
                      variant={maintenanceService.getStatusColor(record.status) as any}
                      className="text-xs px-1 py-0"
                    >
                      {record.status}
                    </Badge>
                    <Badge
                      variant={maintenanceService.getPriorityColor(record.priority) as any}
                      className="text-xs px-1 py-0"
                    >
                      {record.priority}
                    </Badge>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    return (
      <div className="grid grid-cols-7 gap-0 border border-border rounded-md overflow-hidden">
        {dayNames.map(day => (
          <div
            key={day}
            className="h-10 border-b border-border bg-muted flex items-center justify-center font-medium text-sm text-muted-foreground"
          >
            {day}
          </div>
        ))}
        {days}
      </div>
    )
  }

  const renderWeekView = () => {
    const weekDays = getWeekDays(currentDate)

    return (
      <div className="grid grid-cols-7 gap-0 border border-border rounded-md overflow-hidden">
        {dayNames.map((day, index) => {
          const date = weekDays[index]
          const isToday = new Date().toDateString() === date.toDateString()
          return (
            <div
              key={day}
              className={`h-12 border-b border-border flex flex-col items-center justify-center font-medium text-sm ${
                isToday ? 'bg-primary/10' : 'bg-muted'
              }`}
            >
              <div className="text-muted-foreground">{day}</div>
              <div className={`text-xs ${isToday ? 'text-primary font-bold' : 'text-foreground'}`}>
                {date.getDate()}
              </div>
            </div>
          )
        })}

        {weekDays.map((date, index) => {
          const maintenanceForDay = getMaintenanceForDate(date)
          const isToday = new Date().toDateString() === date.toDateString()

          return (
            <div
              key={index}
              className={`min-h-[400px] border border-border p-2 overflow-y-auto transition-colors ${
                isToday ? 'bg-primary/10 border-primary/30' : 'hover:bg-muted/50'
              }`}
            >
              <div className="space-y-2">
                {maintenanceForDay.map(record => {
                  const { bg, borderLeft } = getPriorityCardClasses(record.priority)
                  return (
                    <div
                      key={record.id}
                      className={`text-xs p-2 rounded cursor-pointer hover:opacity-80 transition-opacity border-l-[3px] ${bg} ${borderLeft}`}
                      onClick={() => onMaintenanceClick(record.id)}
                      title={`${record.title} - ${record.equipmentName}`}
                    >
                      <div className="font-medium truncate text-foreground">{record.title}</div>
                      <div className="text-muted-foreground truncate text-[10px]">{record.equipmentName}</div>
                      <div className="flex items-center gap-1 mt-1">
                        <Badge
                          variant={maintenanceService.getStatusColor(record.status) as any}
                          className="text-[10px] px-1 py-0"
                        >
                          {record.status}
                        </Badge>
                        <Badge
                          variant={maintenanceService.getPriorityColor(record.priority) as any}
                          className="text-[10px] px-1 py-0"
                        >
                          {record.priority}
                        </Badge>
                      </div>
                    </div>
                  )
                })}
                {maintenanceForDay.length === 0 && (
                  <div className="text-xs text-muted-foreground/50 text-center py-4">No maintenance</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderDayView = () => {
    const maintenanceForDay = getMaintenanceForDate(currentDate)
    const isToday = new Date().toDateString() === currentDate.toDateString()

    return (
      <div className="space-y-4">
        <div className={`p-4 rounded-lg border-2 ${isToday ? 'bg-primary/10 border-primary/40' : 'bg-muted border-border'}`}>
          <div className="text-lg font-semibold mb-2 text-foreground">
            {formatDate(currentDate)}
          </div>
          <div className="text-sm text-muted-foreground">
            {maintenanceForDay.length} maintenance record{maintenanceForDay.length !== 1 ? 's' : ''} scheduled
          </div>
        </div>

        {maintenanceForDay.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No maintenance scheduled"
            description={`No maintenance records found for ${formatDate(currentDate)}.`}
          />
        ) : (
          <div className="space-y-3">
            {maintenanceForDay.map(record => {
              const { bg, borderLeft } = getPriorityCardClasses(record.priority)
              return (
                <div
                  key={record.id}
                  className={`p-4 rounded-lg border cursor-pointer hover:shadow-md transition-shadow border-l-4 ${bg} ${borderLeft}`}
                  onClick={() => onMaintenanceClick(record.id)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-1 text-foreground">{record.title}</h3>
                      <p className="text-sm text-muted-foreground mb-2">{record.equipmentName}</p>
                      {record.equipmentLocation && (
                        <p className="text-xs text-muted-foreground mb-2">Location: {record.equipmentLocation}</p>
                      )}
                      {record.description && (
                        <p className="text-sm text-muted-foreground mb-2">{record.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                      variant={maintenanceService.getStatusColor(record.status) as any}
                      className="text-xs"
                    >
                      {record.status}
                    </Badge>
                    <Badge
                      variant={maintenanceService.getPriorityColor(record.priority) as any}
                      className="text-xs"
                    >
                      {record.priority}
                    </Badge>
                    {record.assignedUser && (
                      <Badge variant="outline" className="text-xs">
                        Assigned: {record.assignedUser.firstName} {record.assignedUser.lastName}
                      </Badge>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const renderEventsView = () => {
    const recordsWithDates = maintenanceRecords.filter(record => record.scheduledDate)
    const sortedRecords = [...recordsWithDates].sort((a, b) => {
      if (!a.scheduledDate || !b.scheduledDate) return 0
      return new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()
    })

    const groupedByDate = sortedRecords.reduce((acc, record) => {
      if (!record.scheduledDate) return acc
      const dateStr = new Date(record.scheduledDate).toISOString().split('T')[0]
      if (!acc[dateStr]) acc[dateStr] = []
      acc[dateStr].push(record)
      return acc
    }, {} as Record<string, MaintenanceRecord[]>)

    if (sortedRecords.length === 0) {
      return (
        <EmptyState
          icon={List}
          title="No maintenance events"
          description="No maintenance records found."
        />
      )
    }

    return (
      <div className="space-y-6">
        {Object.entries(groupedByDate).map(([dateStr, records]) => {
          const date = new Date(dateStr)
          const isToday = new Date().toDateString() === date.toDateString()

          return (
            <div key={dateStr} className="space-y-3">
              <div className={`sticky top-0 z-10 py-2 px-4 rounded-lg font-semibold text-sm ${
                isToday ? 'bg-primary/15 text-primary border border-primary/20' : 'bg-muted text-foreground border border-border'
              }`}>
                {formatDate(date)} ({records.length} event{records.length !== 1 ? 's' : ''})
              </div>
              <div className="space-y-2 pl-4">
                {records.map(record => {
                  const { bg, borderLeft } = getPriorityCardClasses(record.priority)
                  return (
                    <div
                      key={record.id}
                      className={`p-3 rounded-lg border cursor-pointer hover:shadow-md transition-shadow border-l-[3px] ${bg} ${borderLeft}`}
                      onClick={() => onMaintenanceClick(record.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium mb-1 text-foreground">{record.title}</h4>
                          <p className="text-sm text-muted-foreground">{record.equipmentName}</p>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <Badge
                            variant={maintenanceService.getStatusColor(record.status) as any}
                            className="text-xs"
                          >
                            {record.status}
                          </Badge>
                          <Badge
                            variant={maintenanceService.getPriorityColor(record.priority) as any}
                            className="text-xs"
                          >
                            {record.priority}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ]

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  const getDateDisplay = () => {
    switch (view) {
      case 'month':
        return `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`
      case 'week':
        const weekStart = getWeekStart(currentDate)
        const weekEnd = getWeekEnd(currentDate)
        if (weekStart.getMonth() === weekEnd.getMonth()) {
          return `${monthNames[weekStart.getMonth()]} ${weekStart.getDate()} - ${weekEnd.getDate()}, ${weekStart.getFullYear()}`
        } else {
          return `${monthNames[weekStart.getMonth()]} ${weekStart.getDate()} - ${monthNames[weekEnd.getMonth()]} ${weekEnd.getDate()}, ${weekStart.getFullYear()}`
        }
      case 'day':
        return formatDate(currentDate)
      case 'events':
        return 'All Events'
      default:
        return ''
    }
  }

  const handleNavigation = (direction: 'prev' | 'next') => {
    switch (view) {
      case 'month': navigateMonth(direction); break
      case 'week': navigateWeek(direction); break
      case 'day': navigateDay(direction); break
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Maintenance Calendar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        </CardContent>
      </Card>
    )
  }

  const renderViewContent = () => {
    switch (view) {
      case 'month': return renderMonthView()
      case 'week': return renderWeekView()
      case 'day': return renderDayView()
      case 'events': return renderEventsView()
      default: return renderMonthView()
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Maintenance Calendar
            </CardTitle>
          </div>

          {/* View Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 border border-border rounded-md p-1 bg-muted">
              <Button
                variant={view === 'month' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('month')}
                className="h-8"
              >
                Month
              </Button>
              <Button
                variant={view === 'week' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('week')}
                className="h-8"
              >
                Week
              </Button>
              <Button
                variant={view === 'day' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('day')}
                className="h-8"
              >
                Day
              </Button>
              <Button
                variant={view === 'events' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('events')}
                className="h-8"
              >
                Events
              </Button>
            </div>

            {/* Navigation */}
            {view !== 'events' && (
              <div className="flex items-center gap-2 ml-auto">
                <Button variant="outline" size="sm" onClick={() => handleNavigation('prev')}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-lg font-medium min-w-[200px] text-center text-foreground">
                  {getDateDisplay()}
                </span>
                <Button variant="outline" size="sm" onClick={() => handleNavigation('next')}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                {view !== 'day' && (
                  <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())} className="ml-2">
                    Today
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {view !== 'events' && maintenanceRecords.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No maintenance scheduled"
            description="No maintenance records found for the current view."
          />
        ) : (
          renderViewContent()
        )}

        {/* Legend */}
        {view !== 'events' && view !== 'day' && (
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-red-500/20 border-l-2 border-red-500" />
              <span>Critical / High</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-yellow-500/20 border-l-2 border-yellow-500" />
              <span>Medium Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-blue-500/20 border-l-2 border-blue-500" />
              <span>Low Priority</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

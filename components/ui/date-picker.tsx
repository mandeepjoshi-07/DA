"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { cn } from "@/lib/utils"

interface DatePickerProps {
  value?: Date
  onChange: (date: Date | undefined) => void
  disabled?: boolean | ((date: Date) => boolean)
  className?: string
  buttonClassName?: string
  /** If true the trigger button uses w-full layout (default: true) */
  fullWidth?: boolean
}

export function DatePicker({
  value,
  onChange,
  disabled,
  className,
  buttonClassName,
  fullWidth = true,
}: DatePickerProps) {
  const { formatDate, getDatePlaceholder } = usePreferences()
  const [open, setOpen] = React.useState(false)

  const isButtonDisabled = typeof disabled === "boolean" ? disabled : false
  const calendarDisabled = typeof disabled === "function" ? disabled : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={isButtonDisabled}
          className={cn(
            "pl-3 text-left font-normal",
            fullWidth && "w-full",
            !value && "text-muted-foreground",
            buttonClassName,
            className
          )}
        >
          {value ? formatDate(value) : <span>{getDatePlaceholder()}</span>}
          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={(date) => {
            onChange(date)
            setOpen(false)
          }}
          disabled={calendarDisabled}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  )
}

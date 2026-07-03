"use client"

import React, { useState, useRef, useLayoutEffect } from "react"
import { Input } from "@/components/ui/input"
import { Check, Plus } from "lucide-react"

export interface InventoryItem {
  id: string
  name: string
  unit: string
  category: string
}

interface Props {
  value: string
  onChange: (val: string) => void
  onSelectItem?: (item: InventoryItem) => void
  items: InventoryItem[]
  loading?: boolean
  placeholder?: string
}

export function InventoryCombobox({ value, onChange, onSelectItem, items, loading = false, placeholder }: Props) {
  const [inputVal, setInputVal] = useState(value || "")
  const [open, setOpen] = useState(false)
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({})
  const inputRef = useRef<HTMLInputElement>(null)
  const mouseDownOnOption = useRef(false)
  const justSelected = useRef(false)
  // Track last value we set ourselves so we don't re-sync from parent on our own changes
  const lastEmitted = useRef(value || "")

  // Only sync from parent when it's a genuine external change (e.g. category reset)
  // Compare against what we last emitted — if different, parent changed it externally
  if (value !== lastEmitted.current && value !== inputVal) {
    lastEmitted.current = value || ""
    // Direct state mutation during render (safe in React 18 for derived state)
  }

  // Use layout effect to sync when parent resets value externally
  useLayoutEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value || ""
      setInputVal(value || "")
      setOpen(false)
    }
  }, [value])

  const filtered = inputVal.trim().length > 0
    ? items.filter((i) => i.name.toLowerCase().includes(inputVal.trim().toLowerCase()))
    : []

  const hasExactMatch = items.some(
    (i) => i.name.toLowerCase() === inputVal.trim().toLowerCase()
  )
  const showCreate = inputVal.trim().length > 0 && !hasExactMatch

  const calcPosition = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect()
      setDropdownStyle({
        position: "fixed",
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        zIndex: 9999,
      })
    }
  }

  const handleSelect = (item: InventoryItem) => {
    justSelected.current = true
    lastEmitted.current = item.name
    setInputVal(item.name)
    onChange(item.name)
    onSelectItem?.(item)
    setOpen(false)
  }

  const handleFreeText = (text: string) => {
    justSelected.current = true
    lastEmitted.current = text
    setInputVal(text)
    onChange(text)
    setOpen(false)
  }

  return (
    <div className="relative w-full">
      <Input
        ref={inputRef}
        value={inputVal}
        disabled={loading}
        placeholder={loading ? "Loading…" : (placeholder || "Type to search or enter custom")}
        className="bg-background border-border text-foreground w-full"
        onChange={(e) => {
          const v = e.target.value
          lastEmitted.current = v
          setInputVal(v)
          onChange(v)
          calcPosition()
          setOpen(true)
        }}
        onFocus={() => {
          if (justSelected.current) {
            justSelected.current = false
            return
          }
          calcPosition()
          setOpen(true)
        }}
        onBlur={() => {
          if (mouseDownOnOption.current) return
          setOpen(false)
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" || e.key === "Enter") {
            e.preventDefault()
            setOpen(false)
          }
        }}
      />
      {open && (filtered.length > 0 || showCreate) && (
        <div style={dropdownStyle} className="rounded-md border border-border bg-popover shadow-lg">
          {showCreate && (
            <button
              type="button"
              className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm font-medium text-primary hover:bg-accent border-b border-border"
              onMouseDown={() => { mouseDownOnOption.current = true }}
              onMouseUp={() => { mouseDownOnOption.current = false }}
              onClick={() => handleFreeText(inputVal.trim())}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              Use &quot;{inputVal.trim()}&quot;
            </button>
          )}
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground flex items-center gap-2"
              onMouseDown={() => { mouseDownOnOption.current = true }}
              onMouseUp={() => { mouseDownOnOption.current = false }}
              onClick={() => handleSelect(item)}
            >
              <Check className={`h-3.5 w-3.5 shrink-0 ${value === item.name ? "opacity-100 text-primary" : "opacity-0"}`} />
              {item.name}{item.unit ? ` (${item.unit})` : ""}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

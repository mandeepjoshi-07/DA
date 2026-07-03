"use client"

import { Download, FileText, FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { exportToCsv, exportToPdf } from "@/lib/inventory/abc-export"
import type { InventoryItem, AbcClass, AbcSummaryResult } from "@/lib/inventory/abc-analysis"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface ExportButtonProps {
  items: InventoryItem[]
  abcMap: Record<string, AbcClass>
  summary: AbcSummaryResult
  tabName: string
  formatCurrency?: (v: number) => string
}

export function ExportButton({ items, abcMap, summary, tabName, formatCurrency }: ExportButtonProps) {
  const { preferences } = useFormatting()
  const isEmpty = items.length === 0

  function handleCsv() {
    try {
      exportToCsv(items, abcMap, tabName, formatCurrency, preferences?.dateFormat)
      toast.success("Excel exported successfully")
    } catch {
      toast.error("Failed to export Excel")
    }
  }

  function handlePdf() {
    try {
      exportToPdf(items, abcMap, summary, tabName, formatCurrency, preferences?.dateFormat)
      toast.success("PDF exported successfully")
    } catch {
      toast.error("Failed to generate PDF")
    }
  }

  const trigger = (
    <Button
      variant="outline"
      size="sm"
      disabled={isEmpty}
      className="flex items-center gap-2"
    >
      <Download className="h-4 w-4" />
      Export
    </Button>
  )

  if (isEmpty) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent>No items to export</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleCsv} className="flex items-center gap-2 cursor-pointer">
          <FileSpreadsheet className="h-4 w-4 text-green-600" />
          Export Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handlePdf} className="flex items-center gap-2 cursor-pointer">
          <FileText className="h-4 w-4 text-red-600" />
          Export PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

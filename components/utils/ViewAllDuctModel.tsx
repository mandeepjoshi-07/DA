"use client"

import type React from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { X, FileSpreadsheet, Printer } from "lucide-react"
import DuctsList from "./DuctsList"

interface ViewAllDuctsModelProps {
  open: boolean
  handleClose: () => void
  exportExcel: () => void
  handleGeneratePdf: () => void
  Cbunit: string
  ducts: any[]
  reportTemplateRef: React.RefObject<HTMLDivElement>
}

const ViewAllDuctsModel: React.FC<ViewAllDuctsModelProps> = ({
  open,
  handleClose,
  exportExcel,
  handleGeneratePdf,
  Cbunit,
  ducts,
  reportTemplateRef,
}) => {
  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>All Ducts List</DialogTitle>
          <Button variant="ghost" size="icon" onClick={handleClose} className="h-6 w-6 rounded-full">
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        <div className="flex gap-2 mb-4">
          <Button variant="outline" onClick={exportExcel} className="flex items-center gap-2 bg-transparent">
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </Button>
          <Button variant="outline" onClick={handleGeneratePdf} className="flex items-center gap-2 bg-transparent">
            <Printer className="h-4 w-4" />
            Print Preview
          </Button>
        </div>

        <div ref={reportTemplateRef}>
          <DuctsList unitType={Cbunit} ducts={ducts} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ViewAllDuctsModel

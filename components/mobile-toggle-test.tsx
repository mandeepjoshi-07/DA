"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { PanelLeft, X } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"

export function MobileToggleTest() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="p-4">
      <h2 className="text-lg font-semibold mb-4">Mobile Toggle Test</h2>
      
      {/* Toggle Button */}
      <Button
        onClick={() => setIsOpen(true)}
        className="h-9 w-9 md:h-7 md:w-7 transition-all duration-200 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
      >
        <PanelLeft className="h-4 w-4" />
        <span className="sr-only">Toggle Sidebar</span>
      </Button>

      {/* Mobile Sidebar */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent
          side="left"
          className="w-80 bg-sidebar p-0 text-sidebar-foreground border-r shadow-lg"
        >
          <div className="flex h-full w-full flex-col">
            {/* Mobile close button */}
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="text-lg font-semibold">Menu</h2>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Close menu</span>
              </button>
            </div>
            
            {/* Sidebar Content */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-accent">
                  <h3 className="font-medium">Dashboard</h3>
                  <p className="text-sm text-muted-foreground">Main dashboard view</p>
                </div>
                <div className="p-3 rounded-lg bg-accent">
                  <h3 className="font-medium">Projects</h3>
                  <p className="text-sm text-muted-foreground">Manage your projects</p>
                </div>
                <div className="p-3 rounded-lg bg-accent">
                  <h3 className="font-medium">Settings</h3>
                  <p className="text-sm text-muted-foreground">Configure your account</p>
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

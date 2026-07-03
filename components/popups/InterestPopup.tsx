"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Calculator, Zap, Ruler } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"

interface InterestPopupProps {
  isOpen: boolean
  onShowInterest: () => void
  onClose: () => void
}

export function InterestPopup({ isOpen, onShowInterest, onClose }: InterestPopupProps) {
  const router = useRouter();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl p-0 overflow-hidden">
        <div className="flex">
          {/* Left side - Duct Image */}
          <div className="hidden md:block w-1/2 relative">
            <img
              src="/modal.png"
              alt="HVAC Duct System"
              className="w-full h-full object-cover"
              width={500}
              height={400}
            />
            {/* <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/20" /> */}
          </div>

          {/* Right side - Content */}
          <div className="w-full md:w-1/2 p-6">
            <DialogHeader className="text-center md:text-left">
              <div className="mx-auto md:mx-0 mb-4 flex h-16 w-auto items-center justify-center md:justify-start">
                <img
                  src="/logo.png"
                  alt="Duct Architect Logo"
                  className="h-12 w-auto dark:brightness-0 dark:invert"
                  width={120}
                  height={48}
                />
              </div>
              <DialogTitle className="text-left leading-6">Manage your entire HVAC project workflow for free, from design to invoice.</DialogTitle>
              <DialogDescription className="text-left mt-2">
                Our advanced software can help you
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-4">
              <div className="flex items-center gap-3">
                <div className="flex min-h-8 min-w-8 items-center justify-center rounded-full bg-orange-100">
                  <Calculator className="h-4 w-4 text-orange-600" />
                </div>
                <span className="text-sm">Calculate heat load accurately based on room dimensions</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex min-h-8 min-w-8 items-center justify-center rounded-full bg-blue-100">
                  <Zap className="h-4 w-4 text-blue-600" />
                </div>
                <span className="text-sm">Get instant visibility of every worker’s location, status, and tasks using an AI-Powered smart mobile app</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex min-h-8 min-w-8 items-center justify-center rounded-full bg-green-100">
                  <Ruler className="h-4 w-4 text-green-600" />
                </div>
                <span className="text-sm">Track every HVAC project from inquiry to final invoice, all in one place.</span>
              </div>

            </div>

            <div className="flex flex-col gap-2 pt-4">
              <Button
                // onClick={onShowInterest}
                onClick={() => router.push(`/auth/register`)}
                className="w-full"
              >
                Start Building
              </Button>
              <Button
                variant="outline"
                onClick={onClose}
                className="w-full"
              >
                Maybe Later
              </Button>
            </div>
            <p className="text-xs mt-3 text-center text-gray-500">Start your free account in under 2 minutes—no credit card required, upgrade only when you grow.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

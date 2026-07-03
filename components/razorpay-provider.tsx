"use client"

import { useEffect } from "react"
import { loadRazorpayScript } from "@/lib/razorpay-script"

interface RazorpayProviderProps {
  children: React.ReactNode
}

export function RazorpayProvider({ children }: RazorpayProviderProps) {
  useEffect(() => {
    loadRazorpayScript().catch((err) => {
      console.error("Error loading Razorpay script:", err)
    })
  }, [])

  // Always render children immediately — script load is a background side-effect
  return <>{children}</>
}

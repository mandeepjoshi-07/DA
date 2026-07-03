"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { InterestPopup } from "@/components/popups/InterestPopup"
import { ContactForm } from "@/components/popups/ContactForm"

export function FaqCtaWidgets() {
  const router = useRouter()
  const [showInterestPopup, setShowInterestPopup] = useState(false)
  const [showContactForm, setShowContactForm] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShowInterestPopup(true), 2000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Button
          variant="outline"
          className="border-gray-300 text-gray-700 hover:bg-gray-100"
          onClick={() => setShowContactForm(true)}
        >
          Request a Demo
        </Button>
        <Button
          className="bg-blue-600 hover:bg-blue-700 text-white"
          onClick={() => router.push("https://wa.me/919251643282")}
        >
          Contact Sales Team
        </Button>
      </div>

      <InterestPopup
        isOpen={showInterestPopup}
        onShowInterest={() => { setShowInterestPopup(false); setShowContactForm(true) }}
        onClose={() => setShowInterestPopup(false)}
      />
      <ContactForm
        isOpen={showContactForm}
        onClose={() => setShowContactForm(false)}
      />
    </>
  )
}

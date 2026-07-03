"use client"

import { useState, useEffect } from "react"
import { InterestPopup } from "@/components/popups/InterestPopup"
import { ContactForm } from "@/components/popups/ContactForm"

export function BlogPopupWrapper() {
  const [showInterestPopup, setShowInterestPopup] = useState(false)
  const [showContactForm, setShowContactForm] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowInterestPopup(true)
    }, 2000) // Show popup 2 seconds after page load

    return () => clearTimeout(timer)
  }, [])

  const handleShowInterest = () => {
    setShowInterestPopup(false)
    setShowContactForm(true)
  }

  const handleCloseInterestPopup = () => {
    setShowInterestPopup(false)
  }

  const handleCloseContactForm = () => {
    setShowContactForm(false)
  }

  return (
    <>
      <InterestPopup
        isOpen={showInterestPopup}
        onShowInterest={handleShowInterest}
        onClose={handleCloseInterestPopup}
      />

      <ContactForm
        isOpen={showContactForm}
        onClose={handleCloseContactForm}
      />
    </>
  )
}


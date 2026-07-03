"use client"

import { useState, useEffect } from "react"
import { PublicHeader } from "@/components/public-header"
import FreeCalculator from "@/components/calculators/FreeCalculator"
import { ContactForm } from "@/components/popups/ContactForm"
import { InterestPopup } from "@/components/popups/InterestPopup"
import { Button } from "@/components/ui/button"

export default function PublicFreeCalculatorPage() {
  const [showContactForm, setShowContactForm] = useState(false)
  const [showInterestPopup, setShowInterestPopup] = useState(false)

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

  const handleShowContactForm = () => {
    setShowContactForm(true)
  }

  const handleCloseContactForm = () => {
    setShowContactForm(false)
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Structured Data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "HowTo",
                "name": "How to Calculate HVAC Duct Size with Duct Architect's Free Calculator",
                "description": "A three-step process to instantly determine optimal duct dimensions (round or rectangular) based on CFM and friction loss rate.",
                "totalTime": "PT1M",
                "tool": [
                  { "@type": "HowToTool", "name": "Duct Architect Free Duct Sizing Calculator" }
                ],
                "supply": [
                  { "@type": "HowToSupply", "name": "Required Airflow (CFM)" },
                  { "@type": "HowToSupply", "name": "Target Friction Loss Rate (in WG/100ft)" }
                ],
                "step": [
                  {
                    "@type": "HowToStep",
                    "name": "Enter Airflow (CFM)",
                    "text": "Input the total cubic feet per minute required for the space or duct run."
                  },
                  {
                    "@type": "HowToStep",
                    "name": "Set Friction Loss Rate",
                    "text": "Enter your target friction loss rate (e.g., 0.1 in WG/100 ft) to ensure proper air velocity."
                  },
                  {
                    "@type": "HowToStep",
                    "name": "Get Instant Dimensions",
                    "text": "The calculator will instantly provide the ideal round duct diameter and equivalent rectangular duct sizes."
                  }
                ]
              },
              {
                "@type": "FAQPage",
                "mainEntity": [
                  {
                    "@type": "Question",
                    "name": "What is a Duct Size Calculator?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "A Duct Size Calculator is an essential tool used by HVAC contractors and engineers to determine the optimal dimensions for a system's ductwork. Based on key inputs like airflow (CFM) and friction loss, it calculates the required size for both round and rectangular ducts to ensure balanced airflow, peak system performance, and maximum energy efficiency."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "How do you calculate air duct size?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "The most common method for calculating air duct size involves balancing two key factors: Airflow (CFM) and Friction Loss. Airflow represents the volume of air needed for the space, while Friction Loss is the acceptable pressure drop that ensures air moves efficiently without being too noisy or slow. An HVAC duct sizing calculator automates this complex calculation; by simply entering these two values, the tool instantly provides the optimal round and equivalent rectangular duct dimensions required for a balanced and efficient system."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "What is the best friction loss rate for duct sizing?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "For most residential and light commercial HVAC systems in the US, a friction loss rate of 0.1 in. WG per 100 feet is the industry standard for main trunk ducts. For smaller branch runs, a rate closer to 0.08 in. WG is common. Our calculator gives you the flexibility to input the precise rate your project requires."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "How does this calculator handle rectangular vs. round ducts?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Our calculator first determines the ideal round duct diameter for optimal airflow efficiency. It then instantly provides a list of equivalent rectangular duct dimensions (with different width-to-height ratios) that deliver the same performance, giving you the flexibility to adapt to real-world structural constraints on the job site."
                    }
                  }
                ]
              },
              {
                "@type": "SoftwareApplication",
                "name": "Free HVAC Duct Sizing Calculator by Duct Architect",
                "url": "https://ductarchitect.com/free-hvac-duct-size-calculator",
                "operatingSystem": "Web, Mobile",
                "applicationCategory": "http://schema.org/BusinessApplication",
                "offers": {
                  "@type": "Offer",
                  "price": "0",
                  "priceCurrency": "USD",
                  "availability": "http://schema.org/InStock"
                },
                "aggregateRating": {
                  "@type": "AggregateRating",
                  "ratingValue": "4.8",
                  "reviewCount": "250"
                }
              }
            ]
          })
        }}
      />

      <PublicHeader showFreeCalculatorLink={false} />

      <main className="">
        <FreeCalculator />
      </main>

      {/* Popup Components */}
      <InterestPopup
        isOpen={showInterestPopup}
        onShowInterest={handleShowInterest}
        onClose={handleCloseInterestPopup}
      />

      {/* Contact Form Modal */}
      <ContactForm
        isOpen={showContactForm}
        onClose={handleCloseContactForm}
      />

    </div>
  )
}



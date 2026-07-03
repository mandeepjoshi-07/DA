import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contact Duct Architect: HVAC Project Assistance & System Support",
  description: "Contact Duct Architect for consultations, HVAC project support, or system guidance. Our team is ready to help via email, phone, or online form.",
  keywords: "contact duct architect, hvac support, hvac consultation, hvac project assistance",
  openGraph: {
    title: "Contact Duct Architect: HVAC Project Assistance & System Support",
    description: "Contact Duct Architect for consultations, HVAC project support, or system guidance. Our team is ready to help via email, phone, or online form.",
    url: "https://ductarchitect.com/contact",
    siteName: "Duct Architect",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Duct Architect: HVAC Project Assistance & System Support",
    description: "Contact Duct Architect for consultations, HVAC project support, or system guidance. Our team is ready to help via email, phone, or online form.",
  },
  alternates: {
    canonical: "https://ductarchitect.com/contact",
  },
}

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {children}
    </>
  )
}

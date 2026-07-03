import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Free HVAC Size Calculator | Duct Sizing Made Easy",
  description: "Free HVAC duct sizing calculator online. Calculate the right duct size in seconds with Duct Architect Ductulator—simple, accurate, & easy to use. Try it now!",
  keywords: "duct size calculator, hvac size calculator, free hvac duct sizing calculator",
  openGraph: {
    title: "Free HVAC Size Calculator | Duct Sizing Made Easy",
    description: "Free HVAC duct sizing calculator online. Calculate the right duct size in seconds with Duct Architect Ductulator—simple, accurate, & easy to use. Try it now!",
    url: "https://ductarchitect.com/free-hvac-duct-size-calculator",
    siteName: "Duct Architect",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free HVAC Size Calculator | Duct Sizing Made Easy",
    description: "Free HVAC duct sizing calculator online. Calculate the right duct size in seconds with Duct Architect Ductulator—simple, accurate, & easy to use. Try it now!",
  },
  alternates: {
    canonical: "https://ductarchitect.com/free-hvac-duct-size-calculator",
  },
}

export default function FreeCalculatorLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}

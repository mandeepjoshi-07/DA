import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Frequently Asked Questions | Duct Architect",
  description: "Find answers to common questions about Duct Architect's HVAC management platform. Get help with features, pricing, support, and more.",
  keywords: "duct architect faq, hvac software questions, hvac management help, duct architect support",
  openGraph: {
    title: "Frequently Asked Questions | Duct Architect",
    description: "Find answers to common questions about Duct Architect's HVAC management platform. Get help with features, pricing, support, and more.",
    url: "https://ductarchitect.com/faq",
    siteName: "Duct Architect",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Frequently Asked Questions | Duct Architect",
    description: "Find answers to common questions about Duct Architect's HVAC management platform. Get help with features, pricing, support, and more.",
  },
  alternates: {
    canonical: "https://ductarchitect.com/faq",
  },
}

export default function FAQLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}

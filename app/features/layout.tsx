import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Features | Duct Architect – HVAC Project Management Software",
  description: "Explore all features of Duct Architect: heat load calculations, project tracking, invoicing, scheduling, and more for HVAC contractors.",
  alternates: { canonical: "https://ductarchitect.com/features" },
  openGraph: {
    title: "Features | Duct Architect – HVAC Project Management Software",
    description: "Explore all features of Duct Architect: heat load calculations, project tracking, invoicing, scheduling, and more for HVAC contractors.",
    url: "https://ductarchitect.com/features",
    type: "website",
    images: [{ url: "https://ductarchitect.com/assets/og-default.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["https://ductarchitect.com/assets/og-default.jpg"] },
}

export default function FeaturesLayout({ children }: { children: React.ReactNode }) {
  return children
}

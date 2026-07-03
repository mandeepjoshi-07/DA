import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Pricing Plans | Duct Architect",
  description: "Choose the right Duct Architect plan for your HVAC business. Flexible pricing for contractors of all sizes with powerful project management tools.",
  alternates: { canonical: "https://ductarchitect.com/plan" },
  openGraph: {
    title: "Pricing Plans | Duct Architect",
    description: "Choose the right Duct Architect plan for your HVAC business. Flexible pricing for contractors of all sizes with powerful project management tools.",
    url: "https://ductarchitect.com/plan",
    type: "website",
    images: [{ url: "https://ductarchitect.com/assets/og-default.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["https://ductarchitect.com/assets/og-default.jpg"] },
}

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children
}

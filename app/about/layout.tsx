import { Metadata } from "next"

export const metadata: Metadata = {
  title: "About Duct Architect – Innovative HVAC Management Platform",
  description: "Helping HVAC contractors streamline operations, improve efficiency, and grow their businesses with smart HVAC management solutions. Learn more!",
  keywords: "hvac management platform, hvac contractors, hvac business solutions, duct architect about",
  openGraph: {
    title: "About Duct Architect – Innovative HVAC Management Platform",
    description: "Helping HVAC contractors streamline operations, improve efficiency, and grow their businesses with smart HVAC management solutions. Learn more!",
    url: "https://ductarchitect.com/about",
    siteName: "Duct Architect",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "About Duct Architect – Innovative HVAC Management Platform",
    description: "Helping HVAC contractors streamline operations, improve efficiency, and grow their businesses with smart HVAC management solutions. Learn more!",
  },
  alternates: {
    canonical: "https://ductarchitect.com/about",
  },
}

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {/* SEO Schema Markup for About Page */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "AboutPage",
                "name": "About Duct Architect | Our Mission in HVAC Software",
                "url": "https://ductarchitect.com/about",
                "description": "Learn about Duct Architect's story, mission, and the experienced HVAC professionals who founded our all-in-one HVAC project management software.",
                "mainEntity": {
                  "@type": "Corporation",
                  "name": "Duct Architect",
                  "url": "https://ductarchitect.com/",
                  "logo": "https://ductarchitect.com/logo.png",
                  "foundingDate": "2019",
                  "founder": {
                    "@type": "Person",
                    "name": "Rajesh Rolen",
                    "jobTitle": "Founder",
                    "knowsAbout": "HVAC Industry, Field Service Management, Software Development"
                  },
                  "slogan": "The All-in-One HVAC Business Management Platform",
                  "description": "Duct Architect is a leading all-in-one HVAC project management and operations software designed for HVAC contractors across the world. We centralize everything from heat load calculations to project management and invoicing, revolutionizing how HVAC businesses operate."
                }
              },
              {
                "@type": "BreadcrumbList",
                "itemListElement": [
                  {
                    "@type": "ListItem",
                    "position": 1,
                    "name": "Home",
                    "item": "https://ductarchitect.com/"
                  },
                  {
                    "@type": "ListItem",
                    "position": 2,
                    "name": "About Us",
                    "item": "https://ductarchitect.com/about"
                  }
                ]
              },
              {
                "@type": "FAQPage",
                "mainEntity": [
                  {
                    "@type": "Question",
                    "name": "What are the key challenges in managing an HVAC business today?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Today's HVAC businesses often struggle with fragmented operations, manual scheduling, inefficient field service management, inconsistent project tracking, inaccurate calculations, and delays in invoicing. These challenges can lead to reduced profitability, technician inefficiency, and decreased customer satisfaction."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "How can field service management software improve HVAC operations?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Field service management (FSM) software significantly improves HVAC operations by centralizing scheduling, dispatching, and job management. It empowers field technicians with mobile tools for digital work orders, on-site quoting, and payment collection, leading to increased efficiency, faster service delivery, and better communication."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "Why is accurate heat load calculation important for HVAC projects?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Accurate heat load calculation is crucial for optimal HVAC system design, energy efficiency, and customer comfort. Incorrect calculations can lead to oversized or undersized systems, resulting in wasted energy, higher operating costs, frequent breakdowns, and dissatisfied clients."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "Is project management software expensive?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "The cost of project management software can vary significantly. While some enterprise-level solutions can be expensive, many modern platforms offer flexible, tiered pricing based on the number of users and the features you need. The focus should be on the return on investment (ROI), as the software often pays for itself through increased efficiency, reduced operational costs, and higher project profitability. Many providers also offer free trials, allowing you to evaluate the value before committing."
                    }
                  }
                ]
              }
            ]
          })
        }}
      />
      {children}
    </>
  )
}

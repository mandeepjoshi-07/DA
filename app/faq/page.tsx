import { Metadata } from "next"
import Image from "next/image"
import { ChevronDown } from "lucide-react"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { FaqCtaWidgets } from "./faq-cta-widgets"

export const metadata: Metadata = {
  title: "FAQ | Duct Architect",
  description: "Frequently asked questions about Duct Architect HVAC software — pricing, features, scheduling, CRM, and more.",
}

const faqs = [
  {
    question: "Is there free HVAC scheduling software for small businesses?",
    answer: "Yes! Duct Architect offers a free plan that includes essential HVAC scheduling software features. It's perfect for small businesses or solo contractors looking to organize their service calls and dispatch technicians without an initial investment, while also getting access to other core business management tools."
  },
  {
    question: "What should I look for in HVAC service management software for a small business?",
    answer: "For a small business, the best HVAC service management software should be user-friendly, affordable, and scalable. Key features to look for include mobile app access for technicians, easy scheduling and dispatching, integrated invoicing, customer history tracking (CRM), and basic inventory management. Duct Architect's plans are designed to meet these exact needs."
  },
  {
    question: "How does an HVAC service CRM software improve customer relationships?",
    answer: "An HVAC service CRM software is crucial for building customer loyalty. It allows you to track every client's service history, equipment details, and communication logs. This enables personalized service, timely maintenance reminders, and faster issue resolution, leading to happier customers and more repeat business. Duct Architect includes these powerful CRM capabilities in all its plans."
  },
  {
    question: "Is Duct Architect available for HVAC contractors in the United States / Canada / UK?",
    answer: "Yes, Duct Architect is a cloud-based HVAC software available to contractors and service businesses across the United States, Canada, the UK, and many other regions. Our platform is designed to be flexible for various international business needs."
  },
  {
    question: "Does your HVAC software support local tax rates and invoicing for businesses in different states or provinces?",
    answer: "Yes. Duct Architect's invoicing system is designed to be flexible, allowing you to configure local and state-specific tax rates. This ensures your financial reporting is accurate and compliant with the regulations in your specific service area."
  },
  {
    question: "Can Duct Architect scale with my HVAC company as I add more technicians and services?",
    answer: "Definitely. Duct Architect is built for growth. From our free plan for solo operators to our Professional and Enterprise plans for expanding teams, you can easily upgrade your subscription as you add more technicians, increase your job volume, and require more advanced features like comprehensive project management and inventory control."
  }
]

export default function FAQPage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(f => ({
      "@type": "Question",
      "name": f.question,
      "acceptedAnswer": { "@type": "Answer", "text": f.answer }
    }))
  }

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <PublicHeader />

      {/* Hero */}
      <section className="relative py-28 overflow-hidden pt-35">
        <div className="absolute inset-0">
          <Image
            src="/FAQ_img.jpg"
            alt="Frequently asked questions"
            className="w-full h-full object-cover"
            priority
            width={1920}
            height={1080}
            quality={90}
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/60 to-black/65"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h1 className="text-5xl md:text-6xl mb-6">Frequently Asked Questions</h1>
          <p className="text-xl text-blue-100 max-w-3xl mx-auto">
            Find answers to common questions about Duct Architect
          </p>
        </div>
      </section>

      {/* FAQ Content — server-rendered, native <details> accordion */}
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-4">
          {faqs.map((faq, i) => (
            <details
              key={i}
              className="group bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow"
              open={i === 0}
            >
              <summary className="flex items-center justify-between cursor-pointer p-6 list-none">
                <h2 className="text-lg font-semibold text-gray-900 text-left pr-4">
                  {faq.question}
                </h2>
                <ChevronDown className="h-5 w-5 text-gray-500 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-6 pb-6">
                <p className="text-gray-600 leading-relaxed">{faq.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>

      {/* CTA */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="bg-gray-50 rounded-lg p-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Need a Custom Solution?
              </h2>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                We work with large HVAC companies to create custom solutions that fit their unique needs.
                Contact our sales team to discuss volume discounts and enterprise features.
              </p>
              <FaqCtaWidgets />
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}

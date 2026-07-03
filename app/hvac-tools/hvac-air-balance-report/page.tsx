"use client"

import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { CheckCircle, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"

const TypedLink = Link as any

const faqs = [
  {
    q: "What is an HVAC air balance report?",
    a: "An HVAC air balance report documents the measured airflow at each supply and return register in a building, verifying that the HVAC system is delivering the correct amount of conditioned air to each zone as designed.",
  },
  {
    q: "Why is air balancing important?",
    a: "Proper air balancing ensures even temperature distribution, improves energy efficiency, reduces equipment wear, and maintains good indoor air quality throughout the building.",
  },
  {
    q: "Who performs HVAC air balancing?",
    a: "Air balancing is typically performed by certified HVAC technicians or Testing, Adjusting, and Balancing (TAB) professionals after system installation or major modifications.",
  },
  {
    q: "What equipment is needed for air balancing?",
    a: "Common tools include a flow hood (capture hood), anemometer, manometer, and sometimes a pitot tube traverse kit for duct measurements.",
  },
  {
    q: "Is this template free?",
    a: "Yes. The HVAC Air Balance Report Template is completely free to download and use for your HVAC business.",
  },
]

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left bg-white hover:bg-gray-50 transition-colors"
      >
        <span className="font-semibold text-gray-900 text-sm pr-4">{q}</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed bg-white border-t border-gray-100">
          {a}
        </div>
      )}
    </div>
  )
}

export default function HvacAirBalanceReportPage() {
  return (
    <>
      <PublicHeader />
      <main className="bg-white">
        {/* Hero */}
        <section className="bg-gray-50 border-b border-gray-200">
          <div className="max-w-5xl mx-auto px-4 py-14 flex flex-col md:flex-row items-center gap-10">
            <div className="flex-1 min-w-0">
              <p className="text-blue-600 text-xs font-bold tracking-widest uppercase mb-3">
                FREE DOWNLOAD
              </p>
              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight">
                HVAC Air Balance Report<br />Template
              </h1>
              <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-md">
                Our free template lets you create a report quickly and store information about
                customer equipment. Document airflow measurements and system performance
                in a professional format.
              </p>
              <TypedLink href="/auth/register">
                <button className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-7 py-3 rounded-lg transition-colors shadow-md text-sm">
                  DOWNLOAD NOW
                </button>
              </TypedLink>
            </div>
            {/* Mock preview */}
            <div className="flex-shrink-0 w-full max-w-xs md:max-w-sm">
              <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
                <div className="bg-gray-200 flex items-center gap-1.5 px-3 py-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block" />
                </div>
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-blue-100 rounded w-3/4 mb-3" />
                  <div className="grid grid-cols-3 gap-1 mb-2">
                    <div className="h-2 bg-gray-300 rounded col-span-2" />
                    <div className="h-2 bg-gray-200 rounded" />
                  </div>
                  {[1, 2, 3, 4, 5, 6].map((r) => (
                    <div key={r} className="grid grid-cols-4 gap-1">
                      <div className="h-2 bg-gray-100 rounded col-span-2" />
                      <div className="h-2 bg-blue-50 rounded" />
                      <div className="h-2 bg-green-50 rounded" />
                    </div>
                  ))}
                  <div className="border-t border-gray-100 pt-2 mt-2">
                    <div className="h-2 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 py-3 text-xs text-gray-500 flex items-center gap-1 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600">Home</TypedLink>
          <span>»</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC</TypedLink>
          <span>»</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC Templates and Calculators</TypedLink>
          <span>»</span>
          <span className="text-gray-700">HVAC Air Balance Report</span>
        </div>

        {/* Features */}
        <section className="py-12 px-4 max-w-5xl mx-auto">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 text-center mb-8">
            Document Airflow Like a Pro
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: "Customizable", desc: "Add your company branding and customer details to every report." },
              { label: "Easy to Use", desc: "Fill in airflow readings and the template handles the formatting." },
              { label: "Print Ready", desc: "Generate a clean PDF report to hand off to clients on the job site." },
              { label: "Fully Organized", desc: "Track supply, return, and exhaust readings in one structured document." },
            ].map((f) => (
              <div key={f.label} className="flex flex-col items-start gap-1">
                <div className="flex items-center gap-1.5 mb-1">
                  <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span className="font-bold text-sm text-gray-900">{f.label}:</span>
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What's Included */}
        <section className="py-12 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-10">
              What's Included in the Template
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: "Project Information",
                  items: [
                    "Project name, address, and date",
                    "Client and contractor details",
                    "System type and equipment model",
                    "Technician and certification info",
                  ],
                },
                {
                  title: "Airflow Measurements",
                  items: [
                    "Supply register CFM readings",
                    "Return grille CFM readings",
                    "Design vs. actual airflow comparison",
                    "Exhaust/transfer airflow data",
                  ],
                },
                {
                  title: "System Summary",
                  items: [
                    "Total supply and return CFM totals",
                    "System balance pass/fail indication",
                    "Notes and adjustment records",
                    "Technician sign-off section",
                  ],
                },
              ].map((section) => (
                <div key={section.title} className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-bold text-gray-900 mb-4 text-sm">{section.title}</h3>
                  <ul className="space-y-2">
                    {section.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-gray-600">
                        <CheckCircle className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="py-10 px-4">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-0 rounded-xl overflow-hidden shadow-md">
            <div className="bg-blue-700 flex items-center justify-center p-8 md:w-1/3">
              <div className="text-white text-center">
                <div className="text-5xl font-bold mb-1">⚖</div>
                <p className="text-xs opacity-80 mt-2">Air Balance Reports</p>
              </div>
            </div>
            <div className="bg-blue-900 flex-1 p-8 flex flex-col justify-center">
              <p className="text-blue-300 text-xs font-bold tracking-widest uppercase mb-2">
                14-DAY FREE TRIAL
              </p>
              <h3 className="text-white text-xl font-bold mb-1">
                Go beyond templates with Duct Architect
              </h3>
              <p className="text-blue-200 text-xs mb-5">
                Create, store, and share air balance reports digitally. No credit card required.
              </p>
              <TypedLink href="/auth/register">
                <button className="inline-flex items-center gap-2 bg-yellow-400 hover:bg-yellow-500 text-gray-900 font-bold px-6 py-2.5 rounded text-sm transition-colors w-fit">
                  START FREE TRIAL
                </button>
              </TypedLink>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-12 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {faqs.map((f) => (
                <FaqItem key={f.q} q={f.q} a={f.a} />
              ))}
            </div>
          </div>
        </section>

        {/* SEO Content */}
        <section className="py-12 px-4">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              How to Use the HVAC Air Balance Report Template
            </h2>
            <p className="text-gray-600 leading-relaxed mb-4 text-sm">
              An air balance report is one of the most important deliverables an HVAC contractor can provide.
              It proves that the system was commissioned correctly and that every room in the building receives
              the designed airflow. Without a proper air balance, even the most expensive HVAC system can
              lead to hot and cold spots, high energy bills, and unhappy customers.
            </p>
            <p className="text-gray-600 leading-relaxed mb-4 text-sm">
              Our free HVAC Air Balance Report Template is designed to make the documentation process
              as simple as possible. Enter your measured CFM values at each register, and the template
              compares them against your design values to show you where adjustments are needed.
            </p>
            <h3 className="text-lg font-bold text-gray-900 mb-3 mt-6">
              Steps to Complete an Air Balance Report
            </h3>
            <ol className="space-y-3 text-sm text-gray-600 leading-relaxed list-decimal pl-5">
              <li>Fill in the project information including the building address and system details.</li>
              <li>Measure the airflow at every supply register using a flow hood or anemometer.</li>
              <li>Record return grille and exhaust fan readings.</li>
              <li>Compare measured values to the design specifications from the mechanical drawings.</li>
              <li>Note any adjustments made to dampers or registers to achieve balance.</li>
              <li>Have the technician sign off and deliver the completed report to the client.</li>
            </ol>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}

"use client"

import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { CheckCircle, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"

const TypedLink = Link as any

const faqs = [
  { q: "What is an HVAC service report?", a: "An HVAC service report documents the work performed during a service visit, including equipment inspected, issues found, repairs made, and recommendations for future maintenance." },
  { q: "Why do HVAC technicians need service reports?", a: "Service reports provide a professional record of work completed, help build customer trust, support warranty claims, and create a maintenance history for the equipment." },
  { q: "Can I use this template on mobile?", a: "Yes. The template works across Excel and Google Sheets, making it accessible from any device including phones and tablets on the job site." },
  { q: "Is this template free to download?", a: "Yes. The HVAC Service Report Template is completely free to download and use for your HVAC business." },
]

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-5 py-4 text-left bg-white hover:bg-gray-50 transition-colors">
        <span className="font-semibold text-gray-900 text-sm pr-4">{q}</span>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />}
      </button>
      {open && <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed bg-white border-t border-gray-100">{a}</div>}
    </div>
  )
}

export default function HvacServiceReportTemplatePage() {
  return (
    <>
      <PublicHeader />
      <main className="bg-white">
        {/* Hero */}
        <section className="bg-gray-50 border-b border-gray-200">
          <div className="max-w-5xl mx-auto px-4 py-14 flex flex-col md:flex-row items-center gap-10">
            <div className="flex-1 min-w-0">
              <p className="text-blue-600 text-xs font-bold tracking-widest uppercase mb-3">FREE DOWNLOAD</p>
              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight">
                HVAC Service Report<br />Template
              </h1>
              <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-md">
                Create a professional service report you can share with customers and use on the jobsite. Document every service visit with a clear, structured format.
              </p>
              <TypedLink href="/auth/register">
                <button className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-7 py-3 rounded-lg transition-colors shadow-md text-sm">
                  DOWNLOAD NOW
                </button>
              </TypedLink>
            </div>
            {/* Mock preview */}
            <div className="flex-shrink-0 w-full max-w-sm md:max-w-md">
              <div className="rounded-2xl overflow-hidden shadow-2xl border border-gray-200 bg-white">
                <div className="bg-gray-800 px-4 py-2.5 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                  <span className="ml-3 text-gray-400 text-xs">HVAC-Service-Report.xlsx</span>
                </div>
                <div className="bg-blue-700 px-5 py-3">
                  <div className="text-white font-bold text-sm">HVAC Service Report</div>
                  <div className="text-blue-200 text-xs mt-0.5">Field Technician Template</div>
                </div>
                <div className="grid grid-cols-2 bg-gray-100 border-b border-gray-200 text-xs font-semibold text-gray-500 px-2">
                  <div className="px-2 py-2">Field</div>
                  <div className="px-2 py-2">Details</div>
                </div>
                {[
                  { label: "Customer Name", value: "ABC Corp" },
                  { label: "Technician", value: "John D." },
                  { label: "Date of Service", value: "2026-03-24" },
                  { label: "Equipment Model", value: "Carrier 50XC" },
                  { label: "Issue Found", value: "Low refrigerant" },
                  { label: "Action Taken", value: "Recharge R-410A" },
                ].map((row, i) => (
                  <div key={row.label} className={`grid grid-cols-2 border-b border-gray-100 text-xs px-2 ${i % 2 === 1 ? "bg-blue-50" : "bg-white"}`}>
                    <div className="px-2 py-2 text-gray-700">{row.label}</div>
                    <div className="px-2 py-2 font-semibold text-blue-700">{row.value}</div>
                  </div>
                ))}
                <div className="px-5 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs text-gray-400">Duct Architect — Free Template</span>
                  <span className="text-xs text-green-600 font-semibold">✓ Excel & Google Sheets</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 pt-4 pb-2 text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600">Home</TypedLink>
          <span>/</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC Tools</TypedLink>
          <span>/</span>
          <span className="text-gray-600 font-medium">HVAC Service Report Template</span>
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-16 pt-6 space-y-12">
          {/* Overview */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">Free HVAC Service Report Template (Excel Download)</h2>
            <p className="text-gray-600 text-sm leading-relaxed mb-4">
              The <strong>HVAC Service Report Template</strong> is designed for HVAC technicians to document service visits professionally. It allows contractors to record equipment details, issues found, repairs performed, and follow-up recommendations.
            </p>
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-5">
              <h3 className="font-bold text-gray-900 text-sm mb-3">Template Features</h3>
              <ul className="space-y-2">
                {["Customer and job site information fields", "Equipment details and model tracking", "Issue diagnosis and action taken sections", "Parts used and labor time tracking", "Customer signature field for approval"].map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                    <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* What is */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">What Is an HVAC Service Report?</h2>
            <p className="text-gray-600 text-sm leading-relaxed mb-3">
              An HVAC service report is a document completed by a technician after finishing a service call. It records all work performed, equipment inspected, and any follow-up actions required.
            </p>
            <p className="text-gray-600 text-sm leading-relaxed mb-4">A professional service report helps HVAC businesses:</p>
            <ul className="space-y-2 mb-4">
              {["Build customer trust and professionalism", "Maintain accurate equipment service history", "Support warranty and insurance claims", "Improve communication between technicians and customers", "Create a paper trail for billing and compliance"].map(item => (
                <li key={item} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* What to include */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">What to Include in an HVAC Service Report</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {[
                { title: "Customer Information", items: ["Customer name and contact details", "Service address", "Job reference number"] },
                { title: "Equipment Details", items: ["Equipment make, model, and serial number", "Installation date", "Warranty status"] },
                { title: "Service Details", items: ["Date and time of service", "Technician name", "Work performed description"] },
                { title: "Parts & Follow-up", items: ["Parts replaced with part numbers", "Labor time recorded", "Recommendations for future service"] },
              ].map(section => (
                <div key={section.title} className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                  <h3 className="font-bold text-blue-900 text-sm mb-2">{section.title}</h3>
                  <ul className="space-y-1">
                    {section.items.map(item => (
                      <li key={item} className="text-xs text-blue-800 flex items-start gap-1.5">
                        <span className="w-1 h-1 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* CTA */}
          <section className="bg-gray-900 rounded-2xl p-8 text-center">
            <h2 className="text-white text-2xl font-bold mb-2">Ready to professionalise your service visits?</h2>
            <p className="text-gray-400 text-sm mb-6">Use Duct Architect to manage HVAC projects, service reports, and customer records in one place.</p>
            <TypedLink href="/auth/register">
              <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-3 rounded-lg text-sm transition-colors">
                Start Free Account
              </button>
            </TypedLink>
          </section>

          {/* FAQ */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {faqs.map(f => <FaqItem key={f.q} q={f.q} a={f.a} />)}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  )
}

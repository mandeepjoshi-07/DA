"use client"

import { useState } from "react"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, ChevronRight, CheckCircle } from "lucide-react"

const TypedLink = Link as any

const tabs = [
  "Set Up Your Invoice",
  "List Your Charges",
  "Finalize and Send",
  "Go Pro",
]

const tabContent = [
  {
    heading: "Brand Your Invoice Header",
    body: `Go to the "Company and Client Information" tab. Fill in your business details and all the specific job info, like the Technician Name and Invoice #.`,
    bullets: [
      "Add your company logo, name, and contact details to establish your professional brand.",
      "Fill in your client's name and address for a clear job record.",
      "Assign a unique Invoice #, Date, and Technician to the job for organized tracking.",
    ],
  },
  {
    heading: "List Every Charge Clearly",
    body: "Move to the line items section and add all the services and parts for the job. Be specific — clear line items prevent billing disputes.",
    bullets: [
      "Add a line for Labor with the quantity of hours and your hourly rate.",
      "Add each part or material as a separate line with QTY and unit price.",
      "Include any diagnostic fee, trip charge, or service call fee as its own line.",
    ],
  },
  {
    heading: "Review, Calculate and Send",
    body: "The template auto-calculates subtotals, tax, and totals. Review everything before sending to your client.",
    bullets: [
      "Double-check all charges and quantities before finalising.",
      "Add any applicable tax rate — the template handles the math.",
      "Export as PDF and email directly to your customer, or print for on-site delivery.",
    ],
  },
  {
    heading: "Go Pro with Duct Architect",
    body: "Upgrade to Duct Architect for automated invoicing, payment tracking, and full job management — all in one place.",
    bullets: [
      "Send professional invoices in seconds directly from the app.",
      "Get paid faster with online payment links attached to every invoice.",
      "Track unpaid invoices and follow up automatically.",
    ],
  },
]

const moreTemplates = [
  "Commercial HVAC Preventive Maintenance Checklist Template",
  "HVAC Safety Checklist Template",
  "HVAC Service Call Checklist Template",
  "HVAC Work Order Template",
  "HVAC Maintenance Contract Template",
  "HVAC Air Balance Report Template",
]

export default function HVACInvoiceTemplatePage() {
  const [activeTab, setActiveTab] = useState(0)
  const [email, setEmail] = useState("")
  const [carouselIndex, setCarouselIndex] = useState(0)
  const visibleCount = 4

  const handleStartTrial = (e: React.FormEvent) => {
    e.preventDefault()
    if (email) {
      window.location.href = `/auth/register?email=${encodeURIComponent(email)}`
    }
  }

  const prevCarousel = () =>
    setCarouselIndex((i) => Math.max(0, i - 1))
  const nextCarousel = () =>
    setCarouselIndex((i) => Math.min(moreTemplates.length - visibleCount, i + 1))

  return (
    <>
      <PublicHeader />
      <main className="bg-white">

        {/* Hero Section */}
        <section className="border-b border-gray-100">
          <div className="max-w-5xl mx-auto px-4 py-10 flex flex-col md:flex-row items-center gap-10">
            {/* Left */}
            <div className="flex-1 min-w-0">
              <p className="text-blue-600 text-xs font-bold tracking-widest uppercase mb-2">
                FREE DOWNLOAD
              </p>
              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight">
                HVAC Invoice Template
              </h1>
              <p className="text-gray-600 text-sm mb-6 leading-relaxed max-w-md">
                Create clear, professional invoices. Our free template helps you detail your services,
                look professional, and get paid faster.
              </p>
              <TypedLink href="/auth/register">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-2 text-sm rounded">
                  DOWNLOAD NOW
                </Button>
              </TypedLink>
            </div>

            {/* Right — mock laptop */}
            <div className="flex-shrink-0 w-full max-w-xs md:max-w-sm">
              <div className="bg-gray-100 rounded-xl shadow-lg overflow-hidden border border-gray-200">
                <div className="bg-gray-200 flex items-center gap-1.5 px-3 py-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block" />
                </div>
                <div className="bg-white p-4 space-y-1.5">
                  <div className="h-4 bg-blue-100 rounded w-1/2 mb-2" />
                  <div className="h-2.5 bg-gray-200 rounded w-full" />
                  <div className="h-2.5 bg-gray-200 rounded w-5/6" />
                  <div className="h-2.5 bg-gray-200 rounded w-4/6" />
                  <div className="mt-3 border-t border-gray-100 pt-3 space-y-1.5">
                    {[1,2,3,4,5].map((r) => (
                      <div key={r} className="flex gap-2">
                        <div className="h-2 bg-gray-100 rounded flex-1" />
                        <div className="h-2 bg-gray-100 rounded w-10" />
                        <div className="h-2 bg-blue-100 rounded w-12" />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end mt-3">
                    <div className="h-3 bg-blue-200 rounded w-20" />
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
          <span className="text-gray-700">HVAC Invoice Template</span>
        </div>

        {/* Feature Pills */}
        <section className="py-10 px-4 max-w-5xl mx-auto">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 text-center mb-8">
            Built to Save Time and Look Professional
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: "Customizable", desc: "Personalize by adding your branding and customer information." },
              { label: "Easy to Use", desc: "Focus more on the job and less on paperwork. Simply fill in the blanks." },
              { label: "Print Ready", desc: "Download, print, and share your professional, auto-populated template." },
              { label: "Works Anywhere", desc: "Use the simple printable form at the office or on the jobsite." },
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

        {/* Guide Tabs Section */}
        <section className="py-10 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <p className="text-xs font-bold tracking-widest text-gray-400 uppercase text-center mb-2">
              GET PAID FASTER
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-8">
              A Pro's Guide to HVAC Invoicing
            </h2>

            {/* Tab Buttons */}
            <div className="flex flex-wrap gap-2 mb-8">
              {tabs.map((tab, i) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(i)}
                  className={`px-4 py-2 rounded text-sm font-semibold transition-colors ${
                    activeTab === i
                      ? "bg-gray-900 text-white"
                      : "bg-white text-gray-700 border border-gray-200 hover:border-gray-400"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Mock Invoice Preview — left, takes more space */}
              <div className="w-full md:flex-1 bg-white rounded-lg border border-gray-200 shadow-md p-5 space-y-3 min-h-[260px]">
                {/* Header row */}
                <div className="flex justify-between items-start mb-2">
                  <div className="space-y-1.5">
                    <div className="h-3 bg-blue-200 rounded w-32" />
                    <div className="h-2 bg-gray-200 rounded w-24" />
                    <div className="h-2 bg-gray-200 rounded w-20" />
                  </div>
                  <div className="space-y-1.5 text-right">
                    <div className="h-3 bg-gray-300 rounded w-20 ml-auto" />
                    <div className="h-2 bg-gray-200 rounded w-16 ml-auto" />
                    <div className="h-2 bg-gray-200 rounded w-14 ml-auto" />
                  </div>
                </div>
                {/* Client info */}
                <div className="border-t border-gray-100 pt-3 flex gap-8">
                  <div className="space-y-1.5 flex-1">
                    <div className="h-2 bg-gray-300 rounded w-16" />
                    <div className="h-2 bg-gray-100 rounded w-28" />
                    <div className="h-2 bg-gray-100 rounded w-24" />
                    <div className="h-2 bg-gray-100 rounded w-20" />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <div className="h-2 bg-gray-300 rounded w-16" />
                    <div className="h-2 bg-gray-100 rounded w-28" />
                    <div className="h-2 bg-gray-100 rounded w-24" />
                  </div>
                </div>
                {/* Line items table */}
                <div className="border-t border-gray-100 pt-3">
                  <div className="flex gap-2 mb-2">
                    <div className="h-2 bg-gray-300 rounded flex-[3]" />
                    <div className="h-2 bg-gray-300 rounded flex-1" />
                    <div className="h-2 bg-gray-300 rounded flex-1" />
                    <div className="h-2 bg-gray-300 rounded flex-1" />
                  </div>
                  {[1,2,3,4,5].map((r) => (
                    <div key={r} className="flex gap-2 mb-1.5">
                      <div className="h-2 bg-gray-100 rounded flex-[3]" />
                      <div className="h-2 bg-gray-100 rounded flex-1" />
                      <div className="h-2 bg-gray-100 rounded flex-1" />
                      <div className="h-2 bg-blue-100 rounded flex-1" />
                    </div>
                  ))}
                </div>
                {/* Total row */}
                <div className="border-t border-gray-200 pt-2 flex justify-end gap-3 items-center">
                  <div className="h-2 bg-gray-300 rounded w-14" />
                  <div className="h-3 bg-blue-300 rounded w-16" />
                </div>
              </div>

              {/* Text Content — right, fixed width */}
              <div className="w-full md:w-72 flex-shrink-0">
                <h3 className="text-lg font-bold text-gray-900 mb-3">
                  {tabContent[activeTab].heading}
                </h3>
                <p className="text-sm text-gray-600 mb-4 leading-relaxed">
                  {tabContent[activeTab].body}
                </p>
                <ul className="space-y-4">
                  {tabContent[activeTab].bullets.map((b, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-700 leading-relaxed">
                      <span className="text-blue-600 mt-0.5 flex-shrink-0">•</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="py-10 px-4">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-4 rounded-xl overflow-hidden shadow-md">
            {/* Left image panel */}
            <div className="bg-blue-700 flex items-center justify-center p-8 md:w-1/3">
              <div className="text-white text-center">
                <div className="text-4xl font-bold mb-1">T</div>
                <p className="text-xs opacity-80">FREE templates and calculators</p>
              </div>
            </div>
            {/* Right CTA */}
            <div className="bg-blue-900 flex-1 p-8 flex flex-col justify-center">
              <p className="text-blue-300 text-xs font-bold tracking-widest uppercase mb-2">
                14-DAY FREE TRIAL
              </p>
              <h3 className="text-white text-xl font-bold mb-1">
                Tools like this are just the start
              </h3>
              <p className="text-blue-200 text-xs mb-5">
                See how Duct Architect works for you. No credit card required.
              </p>
              <form onSubmit={handleStartTrial} className="flex gap-0 max-w-sm">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-r-none h-10 text-sm bg-white border-0 focus-visible:ring-0"
                />
                <Button
                  type="submit"
                  className="rounded-l-none h-10 bg-yellow-400 hover:bg-yellow-500 text-gray-900 font-bold text-xs px-4 whitespace-nowrap"
                >
                  START FREE TRIAL
                </Button>
              </form>
            </div>
          </div>
        </section>

        {/* More Templates Carousel */}
        <section className="py-10 px-4 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-6">More templates</h2>
            <div className="relative">
              <div className="overflow-hidden">
                <div
                  className="flex gap-4 transition-transform duration-300"
                  style={{ transform: `translateX(-${carouselIndex * (100 / visibleCount)}%)` }}
                >
                  {moreTemplates.map((t) => (
                    <TypedLink
                      key={t}
                      href={`/hvac-tools/${t.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")}`}
                      className="flex-shrink-0 w-1/2 md:w-1/4 group"
                      style={{ minWidth: "calc(25% - 12px)" }}
                    >
                      <div className="bg-gray-100 rounded-lg h-28 mb-2 flex items-center justify-center group-hover:bg-blue-50 transition-colors border border-gray-200">
                        <svg viewBox="0 0 60 60" className="w-10 h-10 opacity-40" fill="none">
                          <rect x="8" y="4" width="34" height="44" rx="2" stroke="#333" strokeWidth="2" fill="none"/>
                          <rect x="14" y="12" width="22" height="2" rx="1" fill="#333"/>
                          <rect x="14" y="18" width="16" height="2" rx="1" fill="#333"/>
                          <rect x="14" y="24" width="22" height="2" rx="1" fill="#333"/>
                          <rect x="14" y="30" width="14" height="2" rx="1" fill="#333"/>
                        </svg>
                      </div>
                      <p className="text-xs font-semibold text-gray-800 group-hover:text-blue-600 leading-snug">
                        {t}
                        <span className="inline-block ml-1 text-gray-400 text-xs">ⓘ</span>
                      </p>
                    </TypedLink>
                  ))}
                </div>
              </div>
              {/* Carousel controls */}
              <div className="flex justify-center items-center gap-4 mt-6">
                <button
                  onClick={prevCarousel}
                  disabled={carouselIndex === 0}
                  className="p-1.5 rounded-full border border-gray-300 hover:border-gray-500 disabled:opacity-30 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {moreTemplates.slice(0, moreTemplates.length - visibleCount + 1).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCarouselIndex(i)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      carouselIndex === i ? "bg-gray-800" : "bg-gray-300"
                    }`}
                  />
                ))}
                <button
                  onClick={nextCarousel}
                  disabled={carouselIndex >= moreTemplates.length - visibleCount}
                  className="p-1.5 rounded-full border border-gray-300 hover:border-gray-500 disabled:opacity-30 transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonial */}
        <section className="py-10 px-4 bg-gray-900">
          <div className="max-w-3xl mx-auto text-center">
            <p className="text-white text-xl md:text-2xl font-bold italic mb-4">
              "We use Duct Architect every day and we would be lost without it."
            </p>
            <p className="text-yellow-400 text-xs font-bold uppercase tracking-widest">
              DAVID C | NEWMAN HEAT AND AIR, INC.
            </p>
          </div>
        </section>

        {/* SEO Content */}
        <section className="py-12 px-4">
          <div className="max-w-3xl mx-auto prose prose-sm prose-gray">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              How to Create an HVAC Invoice That Gets You Paid Faster
            </h2>
            <p className="text-gray-600 leading-relaxed mb-4">
              In the HVAC industry, an invoice is more than just a bill; it's the final piece of communication
              that proves your professionalism. A clear, detailed, and accurate invoice builds customer trust,
              justifies your charges for complex repairs, and, most importantly, helps you get paid on time.
              A confusing or handwritten invoice, on the other hand, can lead to questions, payment delays,
              and disputes, all of which hurt your cash flow and reputation.
            </p>
            <p className="text-gray-600 leading-relaxed mb-6">
              A professional HVAC invoice template is the best way to ensure your billing is always consistent
              and clear. It provides a standardized format that includes all the critical details, from your
              license number to an itemized list of parts and labor. This guide will walk you through how to
              create an effective invoice and how to streamline your entire billing process to improve your cash flow.
            </p>

            <h3 className="text-lg font-bold text-gray-900 mb-3">
              What to Include in a Professional HVAC Invoice
            </h3>
            <p className="text-gray-600 leading-relaxed mb-4">
              A winning HVAC invoice is detailed and leaves no room for questions. It should contain all the
              information a customer needs to understand their service and pay their bill.
            </p>
            <ul className="space-y-3 text-gray-600 text-sm leading-relaxed">
              <li>
                <span className="font-bold text-gray-800">Your Company Information:</span>{" "}
                Your invoice must feature your company name, logo, address, and contact information.
              </li>
              <li>
                <span className="font-bold text-gray-800">Client and Job Details:</span>{" "}
                Include the full name of the client, the address of the property, a unique invoice #, and the date.
              </li>
              <li>
                <span className="font-bold text-gray-800">Technician Name:</span>{" "}
                Listing the technician who performed the work adds accountability and a personal touch.
              </li>
              <li>
                <span className="font-bold text-gray-800">Itemized Charges:</span>{" "}
                This is the most important part. Your invoice needs a clear, itemized table to list:
                <ol className="list-decimal pl-5 mt-2 space-y-1">
                  <li>Labor: A line item for "Labor" with the QTY of hours and your UNIT PRICE (hourly rate).</li>
                  <li>Materials: A separate line item for every single part (e.g., "ignitor", "Capacitor") with its QTY and unit price.</li>
                </ol>
              </li>
            </ul>
          </div>
        </section>

      </main>
    </>
  )
}

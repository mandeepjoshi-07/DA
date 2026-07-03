"use client"

import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { CheckCircle, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"

const TypedLink = Link as any

const faqs = [
  {
    q: "What is an HVAC maintenance contract?",
    a: "An HVAC maintenance contract is a service agreement between an HVAC company and a customer that outlines scheduled preventive maintenance visits, covered services, response times, and pricing over a set period.",
  },
  {
    q: "Why should HVAC companies offer maintenance contracts?",
    a: "Maintenance contracts provide predictable recurring revenue, reduce equipment failures, build long-term customer relationships, and give your business a steady workload throughout the year.",
  },
  {
    q: "What should be included in an HVAC maintenance contract?",
    a: "A solid maintenance contract should include the scope of services, visit frequency, response time guarantees, equipment covered, pricing, payment terms, cancellation policy, and technician signature.",
  },
  {
    q: "How often should HVAC maintenance be performed?",
    a: "Most residential systems should be serviced at least twice a year — once before the cooling season and once before the heating season. Commercial systems may require more frequent visits.",
  },
  {
    q: "Is this template free?",
    a: "Yes. The HVAC Maintenance Contract Template is completely free to download and customize for your business.",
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

const tabs = ["Contract Details", "Services Covered", "Terms & Pricing", "Go Pro"]

const tabContent = [
  {
    heading: "Set Up Your Contract Header",
    body: "Fill in your company and customer information to create a professional, branded maintenance agreement.",
    bullets: [
      "Add your company name, logo, address, and license number.",
      "Enter the customer's name, property address, and contact details.",
      "Assign a unique contract number and start date for easy tracking.",
    ],
  },
  {
    heading: "Define the Services Included",
    body: "Be specific about what is covered in each maintenance visit to avoid disputes and set clear expectations.",
    bullets: [
      "List all inspection and cleaning tasks included in each visit.",
      "Specify which parts or consumables (filters, belts) are included.",
      "Note any services that are excluded and require separate billing.",
    ],
  },
  {
    heading: "Set Your Pricing and Terms",
    body: "Clear payment terms and cancellation policies protect your business and help customers understand the value.",
    bullets: [
      "Set the contract duration — monthly, semi-annual, or annual.",
      "Define payment schedule: upfront, quarterly, or monthly installments.",
      "Include your cancellation policy and renewal terms.",
    ],
  },
  {
    heading: "Manage Contracts with Duct Architect",
    body: "Upgrade to Duct Architect to automate your maintenance contracts, track renewals, and schedule visits automatically.",
    bullets: [
      "Send digital contracts for e-signature in seconds.",
      "Get automatic reminders for upcoming maintenance visits.",
      "Track all active contracts and renewal dates in one dashboard.",
    ],
  },
]

export default function HvacMaintenanceContractTemplatePage() {
  const [activeTab, setActiveTab] = useState(0)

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
                HVAC Maintenance Contract<br />Template
              </h1>
              <p className="text-gray-600 text-sm leading-relaxed mb-6 max-w-md">
                Create and track your maintenance contracts quickly with our template built for
                HVAC companies. Build recurring revenue and keep customers for life.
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
                  <div className="h-4 bg-blue-100 rounded w-2/3 mb-3" />
                  <div className="h-2 bg-gray-200 rounded w-full" />
                  <div className="h-2 bg-gray-200 rounded w-5/6" />
                  <div className="border-t border-gray-100 pt-2 mt-2 space-y-1.5">
                    {[1, 2, 3, 4].map((r) => (
                      <div key={r} className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-sm bg-blue-100 flex-shrink-0" />
                        <div className="h-2 bg-gray-100 rounded flex-1" />
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-gray-100 pt-2 mt-2">
                    <div className="h-2 bg-gray-200 rounded w-3/4 mb-1" />
                    <div className="h-2 bg-gray-200 rounded w-1/2" />
                  </div>
                  <div className="flex justify-between mt-3">
                    <div className="h-3 bg-gray-200 rounded w-20" />
                    <div className="h-3 bg-blue-200 rounded w-16" />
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
          <span className="text-gray-700">HVAC Maintenance Contract Template</span>
        </div>

        {/* Features */}
        <section className="py-12 px-4 max-w-5xl mx-auto">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 text-center mb-8">
            Win More Recurring Service Agreements
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: "Customizable", desc: "Add your branding, services, and pricing to match your business." },
              { label: "Professional", desc: "Present a polished contract that builds trust with customers." },
              { label: "Print Ready", desc: "Print or export as PDF to sign with customers on-site." },
              { label: "Easy to Track", desc: "Organize renewals and visit schedules with a clear structure." },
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

        {/* Guide Tabs */}
        <section className="py-10 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <p className="text-xs font-bold tracking-widest text-gray-400 uppercase text-center mb-2">
              BUILD RECURRING REVENUE
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 text-center mb-8">
              A Guide to HVAC Maintenance Contracts
            </h2>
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
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Mock preview */}
              <div className="w-full md:flex-1 bg-white rounded-lg border border-gray-200 shadow-md p-5 space-y-3 min-h-[260px]">
                <div className="flex justify-between items-start mb-2">
                  <div className="space-y-1.5">
                    <div className="h-3 bg-blue-200 rounded w-32" />
                    <div className="h-2 bg-gray-200 rounded w-24" />
                  </div>
                  <div className="h-3 bg-gray-300 rounded w-20" />
                </div>
                <div className="border-t border-gray-100 pt-3 space-y-2">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <div key={r} className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-sm bg-blue-100 flex-shrink-0" />
                      <div className="h-2 bg-gray-100 rounded flex-1" />
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-100 pt-3 space-y-1.5">
                  <div className="flex justify-between">
                    <div className="h-2 bg-gray-200 rounded w-24" />
                    <div className="h-2 bg-blue-100 rounded w-16" />
                  </div>
                  <div className="flex justify-between">
                    <div className="h-2 bg-gray-200 rounded w-20" />
                    <div className="h-2 bg-blue-100 rounded w-14" />
                  </div>
                </div>
                <div className="border-t border-gray-100 pt-3 flex gap-4">
                  <div className="h-2 bg-gray-300 rounded w-28" />
                  <div className="h-2 bg-gray-300 rounded w-24" />
                </div>
              </div>
              {/* Text */}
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
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-0 rounded-xl overflow-hidden shadow-md">
            <div className="bg-blue-700 flex items-center justify-center p-8 md:w-1/3">
              <div className="text-white text-center">
                <div className="text-5xl font-bold mb-1">📋</div>
                <p className="text-xs opacity-80 mt-2">Maintenance Contracts</p>
              </div>
            </div>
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
              Why HVAC Maintenance Contracts Are the Key to Recurring Revenue
            </h2>
            <p className="text-gray-600 leading-relaxed mb-4 text-sm">
              For HVAC contractors, one of the best ways to build a stable business is to develop a
              strong base of maintenance contract customers. Unlike one-off service calls, a maintenance
              contract guarantees you revenue every year and keeps you in front of the customer so you're
              the first call when something breaks.
            </p>
            <p className="text-gray-600 leading-relaxed mb-4 text-sm">
              Our free HVAC Maintenance Contract Template gives you a professional starting point.
              Customize it with your services, pricing, and terms, then present it to customers
              after every service visit to turn one-time customers into long-term accounts.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}

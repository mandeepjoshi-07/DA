"use client"

import { useState } from "react"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { CheckCircle, ChevronDown, ChevronUp } from "lucide-react"
import { Input } from "@/components/ui/input"

const TypedLink = Link as any

const faqs = [
  {
    q: "What is markup vs. margin?",
    a: "Markup is the percentage added to your cost to arrive at the selling price. Margin is the percentage of the selling price that is profit. A 50% markup on a $100 cost gives a $150 price — which is a 33% margin.",
  },
  {
    q: "What markup do HVAC contractors use?",
    a: "HVAC contractors typically use a markup of 50% to 100% on parts and materials. Labor markups vary depending on overhead and market rates. Always calculate based on your specific costs.",
  },
  {
    q: "How do I convert margin to markup?",
    a: "Markup = Margin / (1 - Margin). For example, a 30% margin = 0.30 / 0.70 = 42.9% markup.",
  },
  {
    q: "How do I convert markup to margin?",
    a: "Margin = Markup / (1 + Markup). For example, a 50% markup = 0.50 / 1.50 = 33.3% margin.",
  },
  {
    q: "Why does markup matter for HVAC businesses?",
    a: "Using the correct markup ensures every job covers your costs and generates the profit margin you need. Underpricing jobs because of miscalculated markup is one of the most common reasons HVAC businesses struggle financially.",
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

function formatCurrency(val: number) {
  return val.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
}

function fmt(val: number, decimals = 2) {
  return isFinite(val) ? val.toFixed(decimals) : "—"
}

export default function MarkupCalculatorPage() {
  const [mode, setMode] = useState<"cost-to-price" | "margin-to-markup" | "markup-to-margin">(
    "cost-to-price"
  )

  // Mode 1: cost + markup → selling price
  const [cost, setCost] = useState("")
  const [markup, setMarkup] = useState("")

  // Mode 2: target margin → required markup
  const [targetMargin, setTargetMargin] = useState("")

  // Mode 3: markup → margin
  const [knownMarkup, setKnownMarkup] = useState("")

  const costNum = parseFloat(cost) || 0
  const markupNum = parseFloat(markup) || 0
  const sellingPrice = costNum * (1 + markupNum / 100)
  const grossProfit = sellingPrice - costNum
  const marginFromMarkup = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0

  const targetMarginNum = parseFloat(targetMargin) || 0
  const markupFromMargin =
    targetMarginNum < 100 ? targetMarginNum / (100 - targetMarginNum) * 100 : 0

  const knownMarkupNum = parseFloat(knownMarkup) || 0
  const marginFromKnownMarkup = (knownMarkupNum / (100 + knownMarkupNum)) * 100

  return (
    <>
      <PublicHeader />
      <main className="bg-white">
        {/* Hero */}
        <section className="bg-gray-50 border-b border-gray-200">
          <div className="max-w-5xl mx-auto px-4 py-14 text-center">
            <p className="text-blue-600 text-xs font-bold tracking-widest uppercase mb-3">
              FREE CALCULATOR
            </p>
            <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight">
              Markup Calculator
            </h1>
            <p className="text-gray-600 text-sm leading-relaxed mb-2 max-w-lg mx-auto">
              Discover what to charge and find your markup percentage based on your target profit
              margin. Built for HVAC contractors who want to price jobs correctly every time.
            </p>
          </div>
        </section>

        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 py-3 text-xs text-gray-500 flex items-center gap-1 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600">Home</TypedLink>
          <span>»</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC Tools</TypedLink>
          <span>»</span>
          <span className="text-gray-700">Markup Calculator</span>
        </div>

        {/* Calculator */}
        <section className="py-10 px-4">
          <div className="max-w-3xl mx-auto">
            {/* Mode Tabs */}
            <div className="flex flex-wrap gap-2 mb-8">
              {[
                { key: "cost-to-price", label: "Cost → Selling Price" },
                { key: "margin-to-markup", label: "Margin → Markup" },
                { key: "markup-to-margin", label: "Markup → Margin" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setMode(tab.key as typeof mode)}
                  className={`px-4 py-2 rounded text-sm font-semibold transition-colors ${
                    mode === tab.key
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-600 border border-gray-200 hover:border-gray-400"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {mode === "cost-to-price" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-5">
                  <h2 className="font-bold text-gray-900 text-lg">Enter Your Numbers</h2>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Cost / Cost Price ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 350"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Markup (%)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 50"
                      value={markup}
                      onChange={(e) => setMarkup(e.target.value)}
                      className="h-11"
                    />
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6 space-y-4">
                  <h2 className="font-bold text-gray-900 text-lg mb-2">Results</h2>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Cost</span>
                      <span className="font-semibold">{formatCurrency(costNum)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Markup ({fmt(markupNum, 1)}%)</span>
                      <span className="font-semibold text-green-600">+ {formatCurrency(grossProfit)}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-3 flex justify-between font-bold text-base">
                      <span>Selling Price</span>
                      <span className="text-blue-600">{formatCurrency(sellingPrice)}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-3 flex justify-between text-xs text-gray-500">
                      <span>Equivalent Margin</span>
                      <span className="font-semibold text-gray-700">{fmt(marginFromMarkup, 1)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === "margin-to-markup" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-5">
                  <h2 className="font-bold text-gray-900 text-lg">Enter Your Target Margin</h2>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Target Profit Margin (%)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 30"
                      value={targetMargin}
                      onChange={(e) => setTargetMargin(e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-gray-400 mt-1">Enter a value less than 100%</p>
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6">
                  <h2 className="font-bold text-gray-900 text-lg mb-6">Required Markup</h2>
                  <div className="text-center py-4">
                    <p className="text-xs text-gray-500 mb-2">To achieve a {targetMarginNum}% margin, use a markup of:</p>
                    <div className="bg-blue-600 text-white rounded-xl py-6 px-4 mt-3">
                      <p className="text-4xl font-extrabold">{fmt(markupFromMargin, 1)}%</p>
                      <p className="text-xs opacity-80 mt-2">Markup Percentage</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === "markup-to-margin" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-5">
                  <h2 className="font-bold text-gray-900 text-lg">Enter Your Markup</h2>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Markup Percentage (%)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 50"
                      value={knownMarkup}
                      onChange={(e) => setKnownMarkup(e.target.value)}
                      className="h-11"
                    />
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6">
                  <h2 className="font-bold text-gray-900 text-lg mb-6">Equivalent Margin</h2>
                  <div className="text-center py-4">
                    <p className="text-xs text-gray-500 mb-2">
                      A {knownMarkupNum}% markup is equivalent to a margin of:
                    </p>
                    <div className="bg-blue-600 text-white rounded-xl py-6 px-4 mt-3">
                      <p className="text-4xl font-extrabold">{fmt(marginFromKnownMarkup, 1)}%</p>
                      <p className="text-xs opacity-80 mt-2">Profit Margin</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Reference Table */}
            <div className="mt-10 bg-gray-50 rounded-xl border border-gray-200 p-6">
              <h3 className="font-bold text-gray-900 mb-4 text-sm">Markup vs. Margin Reference Table</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 text-gray-500 font-semibold">Markup %</th>
                      <th className="text-right py-2 text-gray-500 font-semibold">Margin %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[25, 33, 50, 67, 100, 150, 200].map((m) => {
                      const margin = (m / (100 + m)) * 100
                      return (
                        <tr key={m} className="border-b border-gray-100">
                          <td className="py-2 text-gray-700">{m}%</td>
                          <td className="py-2 text-right font-semibold text-gray-900">
                            {margin.toFixed(1)}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-10 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 text-center mb-8">
              Price Every HVAC Job with Confidence
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { label: "Avoid Underpricing", desc: "Know exactly what markup you need to hit your profit targets." },
                { label: "Convert Instantly", desc: "Switch between markup and margin calculations in one click." },
                { label: "Reference Table", desc: "Use the built-in reference table for quick lookups on the job." },
                { label: "Always Accurate", desc: "No more guessing — use precise formulas every time you price a job." },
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
          </div>
        </section>

        {/* CTA Banner */}
        <section className="py-10 px-4">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-0 rounded-xl overflow-hidden shadow-md">
            <div className="bg-blue-700 flex items-center justify-center p-8 md:w-1/3">
              <div className="text-white text-center">
                <div className="text-5xl font-bold mb-1">💰</div>
                <p className="text-xs opacity-80 mt-2">Markup Calculator</p>
              </div>
            </div>
            <div className="bg-blue-900 flex-1 p-8 flex flex-col justify-center">
              <p className="text-blue-300 text-xs font-bold tracking-widest uppercase mb-2">
                14-DAY FREE TRIAL
              </p>
              <h3 className="text-white text-xl font-bold mb-1">
                Build better quotes with Duct Architect
              </h3>
              <p className="text-blue-200 text-xs mb-5">
                Price every job to hit your profit targets. No credit card required.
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
      </main>
      <Footer />
    </>
  )
}

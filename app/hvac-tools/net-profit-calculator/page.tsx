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
    q: "What is net profit?",
    a: "Net profit is the amount of money left over after all expenses — including cost of goods sold, overhead, wages, taxes, and other costs — have been deducted from total revenue.",
  },
  {
    q: "What is a good net profit margin for HVAC?",
    a: "A healthy net profit margin for HVAC businesses typically ranges from 10% to 15%. High-performing HVAC companies can achieve 15% to 20% or more.",
  },
  {
    q: "How do I increase my net profit margin?",
    a: "You can improve your net profit margin by increasing prices, reducing overhead costs, improving technician efficiency, adding recurring revenue through maintenance contracts, and upselling higher-margin services.",
  },
  {
    q: "What is the difference between gross profit and net profit?",
    a: "Gross profit is revenue minus the direct cost of services (labor and materials). Net profit is revenue minus ALL expenses, including overhead, marketing, insurance, and taxes.",
  },
  {
    q: "How do I calculate the revenue needed to hit my net profit goal?",
    a: "Divide your desired net profit by your net profit margin percentage. For example, if you want $50,000 net profit at a 10% margin, you need $500,000 in revenue.",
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
  return val.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

function formatPct(val: number) {
  return val.toFixed(1) + "%"
}

export default function NetProfitCalculatorPage() {
  // Mode 1: given revenue & expenses, find net profit
  // Mode 2: given desired net profit & margin, find required revenue
  const [mode, setMode] = useState<"from-revenue" | "from-goal">("from-revenue")

  // Mode 1 inputs
  const [revenue, setRevenue] = useState("")
  const [cogs, setCogs] = useState("")
  const [overhead, setOverhead] = useState("")
  const [taxes, setTaxes] = useState("")

  // Mode 2 inputs
  const [desiredProfit, setDesiredProfit] = useState("")
  const [targetMargin, setTargetMargin] = useState("")

  // Mode 1 results
  const revenueNum = parseFloat(revenue.replace(/,/g, "")) || 0
  const cogsNum = parseFloat(cogs.replace(/,/g, "")) || 0
  const overheadNum = parseFloat(overhead.replace(/,/g, "")) || 0
  const taxesNum = parseFloat(taxes.replace(/,/g, "")) || 0
  const totalExpenses = cogsNum + overheadNum + taxesNum
  const netProfit = revenueNum - totalExpenses
  const netMargin = revenueNum > 0 ? (netProfit / revenueNum) * 100 : 0
  const grossProfit = revenueNum - cogsNum
  const grossMargin = revenueNum > 0 ? (grossProfit / revenueNum) * 100 : 0

  // Mode 2 results
  const desiredProfitNum = parseFloat(desiredProfit.replace(/,/g, "")) || 0
  const targetMarginNum = parseFloat(targetMargin) || 0
  const requiredRevenue =
    targetMarginNum > 0 ? desiredProfitNum / (targetMarginNum / 100) : 0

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
              Net Profit Calculator
            </h1>
            <p className="text-gray-600 text-sm leading-relaxed mb-2 max-w-lg mx-auto">
              Calculate how much revenue you need to achieve your net profit goal, or find out
              exactly how profitable your HVAC business is right now.
            </p>
          </div>
        </section>

        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 py-3 text-xs text-gray-500 flex items-center gap-1 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600">Home</TypedLink>
          <span>»</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC Tools</TypedLink>
          <span>»</span>
          <span className="text-gray-700">Net Profit Calculator</span>
        </div>

        {/* Calculator */}
        <section className="py-10 px-4">
          <div className="max-w-3xl mx-auto">
            {/* Mode Toggle */}
            <div className="flex rounded-lg overflow-hidden border border-gray-200 mb-8 w-fit">
              <button
                onClick={() => setMode("from-revenue")}
                className={`px-5 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "from-revenue"
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                Calculate Net Profit
              </button>
              <button
                onClick={() => setMode("from-goal")}
                className={`px-5 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "from-goal"
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                Calculate Required Revenue
              </button>
            </div>

            {mode === "from-revenue" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Inputs */}
                <div className="space-y-5">
                  <h2 className="font-bold text-gray-900 text-lg">Enter Your Numbers</h2>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Total Revenue ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 500000"
                      value={revenue}
                      onChange={(e) => setRevenue(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Cost of Goods Sold / Direct Costs ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 200000"
                      value={cogs}
                      onChange={(e) => setCogs(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Overhead / Operating Expenses ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 150000"
                      value={overhead}
                      onChange={(e) => setOverhead(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Taxes ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 25000"
                      value={taxes}
                      onChange={(e) => setTaxes(e.target.value)}
                      className="h-11"
                    />
                  </div>
                </div>

                {/* Results */}
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6 space-y-4">
                  <h2 className="font-bold text-gray-900 text-lg mb-4">Your Results</h2>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Revenue</span>
                      <span className="font-semibold text-gray-900">{formatCurrency(revenueNum)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Expenses</span>
                      <span className="font-semibold text-red-600">- {formatCurrency(totalExpenses)}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-3">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">Gross Profit</span>
                        <span className="font-semibold text-gray-900">{formatCurrency(grossProfit)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-400">
                        <span>Gross Margin</span>
                        <span>{formatPct(grossMargin)}</span>
                      </div>
                    </div>
                    <div className="border-t border-gray-200 pt-3">
                      <div
                        className={`flex justify-between text-base font-bold ${
                          netProfit >= 0 ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        <span>Net Profit</span>
                        <span>{formatCurrency(netProfit)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-400 mt-1">
                        <span>Net Margin</span>
                        <span
                          className={
                            netMargin >= 10
                              ? "text-green-600 font-semibold"
                              : netMargin >= 0
                              ? "text-yellow-600 font-semibold"
                              : "text-red-600 font-semibold"
                          }
                        >
                          {formatPct(netMargin)}
                        </span>
                      </div>
                    </div>
                  </div>
                  {revenueNum > 0 && (
                    <div
                      className={`mt-4 p-3 rounded-lg text-xs font-medium ${
                        netMargin >= 10
                          ? "bg-green-50 text-green-700 border border-green-200"
                          : netMargin >= 0
                          ? "bg-yellow-50 text-yellow-700 border border-yellow-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {netMargin >= 15
                        ? "Excellent! Your net margin is above 15% — your business is highly profitable."
                        : netMargin >= 10
                        ? "Good. Your net margin is healthy. Most HVAC businesses target 10–15%."
                        : netMargin >= 0
                        ? "Your margins are tight. Look for ways to reduce overhead or increase prices."
                        : "Your business is operating at a loss. Review your pricing and expenses immediately."}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Inputs */}
                <div className="space-y-5">
                  <h2 className="font-bold text-gray-900 text-lg">Enter Your Goal</h2>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Desired Net Profit ($)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 75000"
                      value={desiredProfit}
                      onChange={(e) => setDesiredProfit(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Target Net Profit Margin (%)
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 12"
                      value={targetMargin}
                      onChange={(e) => setTargetMargin(e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Typical HVAC net margins: 10–15%
                    </p>
                  </div>
                </div>

                {/* Results */}
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6">
                  <h2 className="font-bold text-gray-900 text-lg mb-6">Required Revenue</h2>
                  <div className="text-center py-4">
                    <p className="text-xs text-gray-500 mb-2">To earn</p>
                    <p className="text-2xl font-bold text-gray-900 mb-1">
                      {formatCurrency(desiredProfitNum)}
                    </p>
                    <p className="text-xs text-gray-500 mb-4">
                      at a {targetMarginNum}% net margin, you need:
                    </p>
                    <div className="bg-blue-600 text-white rounded-xl py-5 px-4">
                      <p className="text-xs font-semibold opacity-80 mb-1">Total Revenue Needed</p>
                      <p className="text-3xl font-extrabold">
                        {requiredRevenue > 0 ? formatCurrency(requiredRevenue) : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Features */}
        <section className="py-10 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 text-center mb-8">
              Understand Your HVAC Business Profitability
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { label: "Know Your Numbers", desc: "Understand exactly where your revenue goes after every expense." },
                { label: "Set Revenue Goals", desc: "Work backwards from your profit goal to set your monthly revenue targets." },
                { label: "Benchmark Performance", desc: "Compare your margins against healthy HVAC industry averages." },
                { label: "Make Better Decisions", desc: "Use profit data to decide on pricing, hiring, and overhead reductions." },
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
                <div className="text-5xl font-bold mb-1">📈</div>
                <p className="text-xs opacity-80 mt-2">Net Profit Calculator</p>
              </div>
            </div>
            <div className="bg-blue-900 flex-1 p-8 flex flex-col justify-center">
              <p className="text-blue-300 text-xs font-bold tracking-widest uppercase mb-2">
                14-DAY FREE TRIAL
              </p>
              <h3 className="text-white text-xl font-bold mb-1">
                Track profitability with Duct Architect
              </h3>
              <p className="text-blue-200 text-xs mb-5">
                See real-time profit reports for every job. No credit card required.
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

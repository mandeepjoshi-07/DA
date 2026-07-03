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
    q: "What is labor burden?",
    a: "Labor burden is the total cost of employing a worker beyond their base wage, including payroll taxes, workers' compensation, health insurance, paid time off, and other benefits.",
  },
  {
    q: "What is a typical labor burden rate for HVAC?",
    a: "Labor burden for HVAC technicians typically adds 25% to 40% on top of the base wage. A technician earning $25/hr may actually cost the company $32–$35/hr when burden is included.",
  },
  {
    q: "Why do HVAC companies need to calculate labor cost accurately?",
    a: "Underestimating labor costs is one of the most common mistakes in HVAC pricing. If you only account for the technician's hourly rate and ignore burden, you will consistently underprice your jobs and lose money.",
  },
  {
    q: "What costs should I include in labor burden?",
    a: "Labor burden includes: FICA/payroll taxes (~7.65%), federal and state unemployment taxes, workers' compensation insurance, general liability (portion), health insurance, paid time off, and any retirement contributions.",
  },
  {
    q: "How do I calculate the billable hourly rate for a technician?",
    a: "Add the hourly wage plus all burden costs to get the true hourly cost. Then divide by your billable utilization rate (typically 65–80% of paid hours) to get the minimum billable rate before profit markup.",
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

export default function LaborCostCalculatorPage() {
  const [hourlyWage, setHourlyWage] = useState("")
  const [hoursPerWeek, setHoursPerWeek] = useState("")
  const [weeksPerYear, setWeeksPerYear] = useState("50")
  const [payrollTaxPct, setPayrollTaxPct] = useState("7.65")
  const [workersCompPct, setWorkersCompPct] = useState("4")
  const [healthInsurance, setHealthInsurance] = useState("")
  const [otherBurden, setOtherBurden] = useState("")
  const [billableUtilization, setBillableUtilization] = useState("75")

  const wageNum = parseFloat(hourlyWage) || 0
  const hoursNum = parseFloat(hoursPerWeek) || 0
  const weeksNum = parseFloat(weeksPerYear) || 50
  const payrollTaxNum = parseFloat(payrollTaxPct) || 0
  const workersCompNum = parseFloat(workersCompPct) || 0
  const healthNum = parseFloat(healthInsurance) || 0
  const otherNum = parseFloat(otherBurden) || 0
  const utilizationNum = parseFloat(billableUtilization) || 75

  const annualHours = hoursNum * weeksNum
  const annualWage = wageNum * annualHours
  const payrollTaxAnnual = annualWage * (payrollTaxNum / 100)
  const workersCompAnnual = annualWage * (workersCompNum / 100)
  const healthAnnual = healthNum * 12
  const otherAnnual = otherNum * 12

  const totalBurden = payrollTaxAnnual + workersCompAnnual + healthAnnual + otherAnnual
  const totalLaborCost = annualWage + totalBurden
  const burdenRate = annualWage > 0 ? (totalBurden / annualWage) * 100 : 0
  const trueCostPerHour = annualHours > 0 ? totalLaborCost / annualHours : 0

  const billableHours = annualHours * (utilizationNum / 100)
  const minimumBillableRate = billableHours > 0 ? totalLaborCost / billableHours : 0

  const hasValues = wageNum > 0 && hoursNum > 0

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
              Labor Cost Calculator
            </h1>
            <p className="text-gray-600 text-sm leading-relaxed mb-2 max-w-lg mx-auto">
              Find the total and hourly labor cost with total labor burden for any HVAC project.
              Price your technician time correctly and stop leaving money on the table.
            </p>
          </div>
        </section>

        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 py-3 text-xs text-gray-500 flex items-center gap-1 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600">Home</TypedLink>
          <span>»</span>
          <TypedLink href="/hvac-tools" className="hover:text-blue-600">HVAC Tools</TypedLink>
          <span>»</span>
          <span className="text-gray-700">Labor Cost Calculator</span>
        </div>

        {/* Calculator */}
        <section className="py-10 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Inputs */}
              <div>
                <h2 className="font-bold text-gray-900 text-lg mb-5">Technician Details</h2>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Hourly Wage ($)
                      </label>
                      <Input
                        type="number"
                        placeholder="e.g. 28"
                        value={hourlyWage}
                        onChange={(e) => setHourlyWage(e.target.value)}
                        className="h-11"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Hours / Week
                      </label>
                      <Input
                        type="number"
                        placeholder="e.g. 40"
                        value={hoursPerWeek}
                        onChange={(e) => setHoursPerWeek(e.target.value)}
                        className="h-11"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Weeks Worked / Year
                    </label>
                    <Input
                      type="number"
                      placeholder="e.g. 50"
                      value={weeksPerYear}
                      onChange={(e) => setWeeksPerYear(e.target.value)}
                      className="h-11"
                    />
                  </div>

                  <div className="border-t border-gray-100 pt-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                      Labor Burden
                    </p>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Payroll Tax (%)
                          </label>
                          <Input
                            type="number"
                            placeholder="7.65"
                            value={payrollTaxPct}
                            onChange={(e) => setPayrollTaxPct(e.target.value)}
                            className="h-10 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Workers' Comp (%)
                          </label>
                          <Input
                            type="number"
                            placeholder="4"
                            value={workersCompPct}
                            onChange={(e) => setWorkersCompPct(e.target.value)}
                            className="h-10 text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Health Insurance ($/mo)
                          </label>
                          <Input
                            type="number"
                            placeholder="e.g. 400"
                            value={healthInsurance}
                            onChange={(e) => setHealthInsurance(e.target.value)}
                            className="h-10 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Other Benefits ($/mo)
                          </label>
                          <Input
                            type="number"
                            placeholder="e.g. 100"
                            value={otherBurden}
                            onChange={(e) => setOtherBurden(e.target.value)}
                            className="h-10 text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-100 pt-4">
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Billable Utilization Rate (%)
                    </label>
                    <Input
                      type="number"
                      placeholder="75"
                      value={billableUtilization}
                      onChange={(e) => setBillableUtilization(e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      % of paid hours that are billable to customers (typically 65–80%)
                    </p>
                  </div>
                </div>
              </div>

              {/* Results */}
              <div>
                <h2 className="font-bold text-gray-900 text-lg mb-5">Labor Cost Breakdown</h2>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6 space-y-3">
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Annual Hours</span>
                      <span className="font-semibold">{annualHours.toLocaleString()} hrs</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Annual Base Wage</span>
                      <span className="font-semibold">{formatCurrency(annualWage)}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-2 mt-2">
                      <p className="text-xs font-semibold text-gray-500 mb-2">Burden Breakdown</p>
                      <div className="space-y-1.5 text-xs text-gray-600">
                        <div className="flex justify-between">
                          <span>Payroll Tax</span>
                          <span>{formatCurrency(payrollTaxAnnual)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Workers' Comp</span>
                          <span>{formatCurrency(workersCompAnnual)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Health Insurance</span>
                          <span>{formatCurrency(healthAnnual)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Other Benefits</span>
                          <span>{formatCurrency(otherAnnual)}</span>
                        </div>
                        <div className="flex justify-between font-semibold text-gray-700 border-t border-gray-200 pt-1 mt-1">
                          <span>Total Burden</span>
                          <span>{formatCurrency(totalBurden)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-200 pt-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Burden Rate</span>
                      <span
                        className={`font-bold ${
                          burdenRate > 40
                            ? "text-orange-600"
                            : "text-gray-900"
                        }`}
                      >
                        {hasValues ? burdenRate.toFixed(1) + "%" : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">True Cost / Hour</span>
                      <span className="font-bold text-gray-900">
                        {hasValues ? formatCurrency(trueCostPerHour) : "—"}
                      </span>
                    </div>
                    <div className="bg-blue-600 text-white rounded-xl p-4 mt-2">
                      <p className="text-xs font-semibold opacity-80 mb-1">
                        Minimum Billable Rate
                      </p>
                      <p className="text-2xl font-extrabold">
                        {hasValues ? formatCurrency(minimumBillableRate) + "/hr" : "—"}
                      </p>
                      <p className="text-xs opacity-70 mt-1">
                        At {utilizationNum}% utilization — before profit markup
                      </p>
                    </div>
                  </div>

                  {hasValues && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700">
                      <strong>Reminder:</strong> This is your breakeven rate. Add your markup
                      (use the Markup Calculator) to arrive at your final billable rate.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-10 px-4 bg-gray-50 border-t border-gray-100">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 text-center mb-8">
              Stop Guessing. Start Pricing Labor Correctly.
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { label: "Full Burden", desc: "Include all payroll taxes, insurance, and benefits in your labor cost." },
                { label: "Per-Technician", desc: "Calculate accurate costs for each technician based on their pay rate." },
                { label: "Utilization Rate", desc: "Account for non-billable hours to find the true minimum billable rate." },
                { label: "Instant Results", desc: "See your true labor cost update in real time as you enter your numbers." },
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
                <div className="text-5xl font-bold mb-1">⏱</div>
                <p className="text-xs opacity-80 mt-2">Labor Cost Calculator</p>
              </div>
            </div>
            <div className="bg-blue-900 flex-1 p-8 flex flex-col justify-center">
              <p className="text-blue-300 text-xs font-bold tracking-widest uppercase mb-2">
                14-DAY FREE TRIAL
              </p>
              <h3 className="text-white text-xl font-bold mb-1">
                Track job costs with Duct Architect
              </h3>
              <p className="text-blue-200 text-xs mb-5">
                See real labor costs per job and protect your margins. No credit card required.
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

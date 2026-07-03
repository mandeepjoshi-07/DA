"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import Link from "next/link"

const TypedLink = Link as any

const IC = "currentColor"

const templates = [
  {
    title: "HVAC Invoice Template",
    description: "Create and invoice your customers easily with a template built for google sheets and excel.",
    href: "/hvac-tools/hvac-invoice-template",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="10" y="8" width="45" height="58" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <rect x="18" y="20" width="29" height="4" rx="1" fill={IC}/>
        <rect x="18" y="30" width="20" height="3" rx="1" fill={IC}/>
        <rect x="18" y="38" width="29" height="3" rx="1" fill={IC}/>
        <rect x="18" y="46" width="29" height="3" rx="1" fill={IC}/>
        <rect x="30" y="54" width="17" height="5" rx="1" fill={IC}/>
        <circle cx="62" cy="58" r="13" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M55 58h14M62 51v14" stroke={IC} strokeWidth="2.5" strokeLinecap="round"/>
        <rect x="56" y="65" width="12" height="4" rx="1" fill={IC}/>
      </svg>
    ),
  },
  {
    title: "HVAC Service Report Template",
    description: "Create a professional service report you can share with customers and use on the jobsite.",
    href: "/hvac-tools/hvac-service-report-template",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="8" y="12" width="50" height="38" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <rect x="16" y="22" width="20" height="3" rx="1" fill={IC}/>
        <path d="M16 32 Q26 24 36 32 Q46 40 56 32" stroke={IC} strokeWidth="2" fill="none"/>
        <circle cx="36" cy="32" r="4" stroke={IC} strokeWidth="2" fill="none"/>
        <rect x="8" y="50" width="50" height="5" rx="1" fill={IC}/>
        <rect x="20" y="58" width="26" height="10" rx="1" stroke={IC} strokeWidth="2" fill="none"/>
      </svg>
    ),
  },
  {
    title: "HVAC Air Balance Report",
    description: "Our free template lets you create a report quickly and store information about customer equipment.",
    href: "/hvac-tools/hvac-air-balance-report",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <circle cx="36" cy="36" r="24" stroke={IC} strokeWidth="2.5" fill="none"/>
        <circle cx="36" cy="36" r="8" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M36 12v8M36 52v8M12 36h8M52 36h8" stroke={IC} strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M20 20l6 6M46 46l6 6M20 52l6-6M46 26l6-6" stroke={IC} strokeWidth="2" strokeLinecap="round"/>
        <rect x="52" y="50" width="20" height="26" rx="2" stroke={IC} strokeWidth="2" fill="none"/>
        <rect x="56" y="54" width="12" height="3" rx="1" fill={IC}/>
        <rect x="56" y="60" width="12" height="3" rx="1" fill={IC}/>
        <rect x="56" y="66" width="8" height="3" rx="1" fill={IC}/>
      </svg>
    ),
  },
  {
    title: "HVAC Maintenance Contract Template",
    description: "Create and track your maintenance contracts quickly with our template built for HVAC companies.",
    href: "/hvac-tools/hvac-maintenance-contract-template",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="10" y="8" width="42" height="54" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <rect x="18" y="18" width="26" height="3" rx="1" fill={IC}/>
        <rect x="18" y="26" width="20" height="3" rx="1" fill={IC}/>
        <rect x="18" y="34" width="26" height="3" rx="1" fill={IC}/>
        <rect x="18" y="42" width="16" height="3" rx="1" fill={IC}/>
        <rect x="46" y="46" width="24" height="24" rx="2" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M52 55h12M52 61h8" stroke={IC} strokeWidth="2" strokeLinecap="round"/>
        <path d="M50 50l4 4-4 4" stroke={IC} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
]

const calculators = [
  {
    title: "HVAC Load Calculator",
    description: "Determine the HVAC equipment size needed for a residential or commercial building.",
    href: "/hvac-tools/hvac-load-calculator-template",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <circle cx="40" cy="40" r="22" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M40 18 A22 22 0 0 1 62 40" stroke={IC} strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M62 40 A22 22 0 0 1 40 62" stroke={IC} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 3"/>
        <path d="M40 62 A22 22 0 0 1 18 40" stroke={IC} strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M18 40 A22 22 0 0 1 40 18" stroke={IC} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 3"/>
        <rect x="28" y="28" width="24" height="24" rx="2" stroke={IC} strokeWidth="2" fill="none"/>
        <path d="M34 40h12M40 34v12" stroke={IC} strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    title: "Net profit calculator",
    description: "Calculate how much revenue you need to achieve your net profit goal.",
    href: "/hvac-tools/net-profit-calculator",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="8" y="10" width="50" height="42" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M16 44 L26 30 L36 38 L46 20 L56 28" stroke={IC} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        <circle cx="50" cy="44" r="12" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M50 38v6l4 3" stroke={IC} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    title: "Markup calculator",
    description: "Discover what to charge and find your markup percentage based on your target profit margin.",
    href: "/hvac-tools/markup-calculator",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="10" y="8" width="42" height="54" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M22 28 L38 44M38 28 L22 44" stroke={IC} strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="22" cy="28" r="3" fill={IC}/>
        <circle cx="38" cy="44" r="3" fill={IC}/>
        <circle cx="22" cy="44" r="3" fill={IC}/>
        <circle cx="38" cy="28" r="3" fill={IC}/>
        <path d="M18 52h26" stroke={IC} strokeWidth="2" strokeLinecap="round"/>
        <path d="M54 50 L62 56 L70 44" stroke={IC} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    title: "Labor cost calculator",
    description: "Find the total and hourly labor cost with total labor burden for any HVAC project.",
    href: "/hvac-tools/labor-cost-calculator",
    icon: (
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 mx-auto mb-4">
        <rect x="10" y="16" width="40" height="52" rx="3" stroke={IC} strokeWidth="2.5" fill="none"/>
        <rect x="16" y="24" width="12" height="12" rx="1" stroke={IC} strokeWidth="2" fill="none"/>
        <rect x="32" y="24" width="12" height="4" rx="1" fill={IC}/>
        <rect x="32" y="32" width="8" height="4" rx="1" fill={IC}/>
        <rect x="16" y="42" width="28" height="3" rx="1" fill={IC}/>
        <rect x="16" y="50" width="20" height="3" rx="1" fill={IC}/>
        <circle cx="58" cy="50" r="14" stroke={IC} strokeWidth="2.5" fill="none"/>
        <path d="M58 42v8l5 3" stroke={IC} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
]


// ─── Resources data ───────────────────────────────────────────────────────────
const resources = [
  {
    title: "How to estimate HVAC load for residential buildings",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=220&fit=crop",
    href: "/blog",
  },
  {
    title: "Manual J calculation: A complete guide for HVAC contractors",
    image: "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=400&h=220&fit=crop",
    href: "/blog",
  },
  {
    title: "Top HVAC tools every contractor needs in 2025",
    image: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400&h=220&fit=crop",
    href: "/blog",
  },
  {
    title: "How to grow your HVAC business with the right software",
    image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=220&fit=crop",
    href: "/blog",
  },
  {
    title: "HVAC duct sizing: What every engineer should know",
    image: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=400&h=220&fit=crop",
    href: "/blog",
  },
]

// ─── Testimonials data ────────────────────────────────────────────────────────
const testimonials = [
  {
    quote: "Duct Architect has completely transformed how I design HVAC systems. The load calculator saves me hours on every project.",
    name: "Rajesh M.",
    company: "CoolAir HVAC Solutions",
    location: "Mumbai, India",
  },
  {
    quote: "The free templates are incredibly useful. I downloaded the HVAC Load Calculator template and it was exactly what I needed for quick estimations.",
    name: "David K.",
    company: "ProTech Mechanical",
    location: "Dallas, TX",
  },
  {
    quote: "Best HVAC design software I've used. The duct sizing calculator is accurate and the interface is easy to use.",
    name: "Ahmed S.",
    company: "Gulf HVAC Engineering",
    location: "Dubai, UAE",
  },
  {
    quote: "I recommend Duct Architect to every HVAC contractor I know. It speeds up the estimation process significantly.",
    name: "Carlos R.",
    company: "SunBelt HVAC Co.",
    location: "Phoenix, AZ",
  },
]

// ─── Resources Carousel ───────────────────────────────────────────────────────
function ResourcesCarousel() {
  const [idx, setIdx] = useState(0)
  const perPage = 3
  const total = resources.length
  const maxIdx = total - perPage

  const prev = () => setIdx((i) => Math.max(i - 1, 0))
  const next = () => setIdx((i) => Math.min(i + 1, maxIdx))
  const visible = resources.slice(idx, idx + perPage)
  const dotCount = maxIdx + 1

  return (
    <div>
      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {visible.map((r, i) => (
          <TypedLink
            key={i}
            href={r.href}
            className="bg-white dark:bg-card rounded-2xl overflow-hidden shadow-sm border border-gray-100 dark:border-border hover:shadow-xl hover:-translate-y-1 hover:border-blue-100 dark:hover:border-blue-500/50 transition-all duration-200 group"
          >
            <div className="overflow-hidden">
              <img
                src={r.image}
                alt={r.title}
                className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="p-5 border-t-2 border-transparent group-hover:border-blue-500 transition-colors">
              <h3 className="font-bold text-gray-900 dark:text-foreground text-sm leading-snug mb-4 line-clamp-2">{r.title}</h3>
              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 text-xs font-semibold group-hover:gap-2 transition-all">
                Learn More <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </TypedLink>
        ))}
      </div>

      {/* Dots + Arrows in one row */}
      <div className="flex items-center justify-between mt-8 px-1">
        <div className="flex gap-2">
          {Array.from({ length: dotCount }).map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={`rounded-full transition-all duration-200 ${
                i === idx ? "w-6 h-2.5 bg-blue-600 dark:bg-blue-500" : "w-2.5 h-2.5 bg-gray-300 dark:bg-muted-foreground/40 hover:bg-gray-400 dark:hover:bg-muted-foreground/60"
              }`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={prev}
            disabled={idx === 0}
            className="w-9 h-9 rounded-full bg-white dark:bg-card shadow-md border border-gray-200 dark:border-border flex items-center justify-center disabled:opacity-30 hover:bg-blue-50 dark:hover:bg-blue-500/10 hover:border-blue-400 transition"
          >
            <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-muted-foreground" />
          </button>
          <button
            onClick={next}
            disabled={idx >= maxIdx}
            className="w-9 h-9 rounded-full bg-white dark:bg-card shadow-md border border-gray-200 dark:border-border flex items-center justify-center disabled:opacity-30 hover:bg-blue-50 dark:hover:bg-blue-500/10 hover:border-blue-400 transition"
          >
            <ChevronRight className="w-4 h-4 text-gray-600 dark:text-muted-foreground" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Testimonials Carousel ────────────────────────────────────────────────────
function TestimonialsCarousel() {
  const [idx, setIdx] = useState(0)
  const total = testimonials.length

  const prev = () => setIdx((i) => (i - 1 + total) % total)
  const next = () => setIdx((i) => (i + 1) % total)
  const t = testimonials[idx]

  return (
    <div>
      {/* Card */}
      <div className="relative bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-8 md:p-10">
        {/* Large quote mark */}
        <div className="absolute top-6 left-8 text-blue-400/30 text-8xl font-serif leading-none select-none">"</div>

        <div className="relative z-10 flex flex-col md:flex-row gap-8 items-start md:items-center">
          {/* Avatar */}
          <div className="flex-shrink-0">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-xl">
                {t.name.charAt(0)}
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1">
            <p className="text-white text-base md:text-lg leading-relaxed mb-5 italic">
              "{t.quote}"
            </p>
            <div className="flex items-center gap-3">
              <div>
                <div className="text-white font-bold text-sm">{t.name}</div>
                <div className="text-blue-300 text-xs font-medium">{t.company}</div>
                <div className="text-blue-400/70 text-xs mt-0.5">{t.location}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls row */}
      <div className="flex items-center justify-between mt-6 px-1">
        {/* Dots */}
        <div className="flex gap-2">
          {testimonials.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={`rounded-full transition-all duration-200 ${
                i === idx ? "w-6 h-2.5 bg-blue-400" : "w-2.5 h-2.5 bg-white/25 hover:bg-white/40"
              }`}
            />
          ))}
        </div>

        {/* Arrows */}
        <div className="flex gap-2">
          <button
            onClick={prev}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center transition"
          >
            <ChevronLeft className="w-4 h-4 text-white" />
          </button>
          <button
            onClick={next}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center transition"
          >
            <ChevronRight className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function HVACToolsPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState(false)

  const handleStartTrial = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError(true)
      return
    }
    setEmailError(false)
    router.push(`/auth/register?email=${encodeURIComponent(email.trim())}`)
  }

  return (
    <>
      <PublicHeader />

      <main className="bg-white dark:bg-background">
        {/* Hero Section */}
        <section className="py-16 text-center px-4">
          <p className="text-sm font-semibold text-gray-500 dark:text-muted-foreground tracking-widest uppercase mb-3">
            HVAC TOOLS
          </p>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-foreground mb-4 leading-tight">
            Free HVAC templates and<br />calculators
          </h1>
          <p className="text-gray-500 dark:text-muted-foreground text-base md:text-lg max-w-xl mx-auto mb-8">
            Try out these free HVAC templates and calculators from Duct Architect to help take
            your business to the next level.
          </p>
          <form onSubmit={handleStartTrial} className="flex flex-col items-center gap-1.5 max-w-md mx-auto">
            <div className="flex w-full gap-0">
              <Input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(false) }}
                className={`rounded-r-none border-r-0 h-12 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 ${emailError ? "border-red-400 bg-red-50" : ""}`}
              />
              <Button
                type="submit"
                className="rounded-l-none h-12 px-6 bg-blue-600 hover:bg-blue-700 text-white font-bold tracking-wide text-sm whitespace-nowrap"
              >
                Start today
              </Button>
            </div>
            {emailError && (
              <p className="text-red-500 text-xs self-start pl-1">Please enter a valid email address.</p>
            )}
          </form>
        </section>

        {/* Templates Section */}
        <section className="py-12 px-4 max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-foreground text-center mb-10">
            Download a free template for HVAC businesses
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {templates.map((item) => (
              <TypedLink
                key={item.title}
                href={item.href}
                className="flex flex-col items-center text-center group"
              >
                <div className="group-hover:opacity-70 transition-opacity text-gray-700 dark:text-slate-400">
                  {item.icon}
                </div>
                <h3 className="font-bold text-gray-900 dark:text-foreground text-sm mb-2">{item.title}</h3>
                <p className="text-gray-500 dark:text-muted-foreground text-xs leading-relaxed">{item.description}</p>
              </TypedLink>
            ))}
          </div>
        </section>

        {/* Calculators Section */}
        <section className="py-12 px-4 max-w-5xl mx-auto border-t border-gray-100 dark:border-border">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-foreground text-center mb-10">
            HVAC calculators
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {calculators.map((item) => (
              <TypedLink
                key={item.title}
                href={item.href}
                className="flex flex-col items-center text-center group"
              >
                <div className="group-hover:opacity-70 transition-opacity text-gray-700 dark:text-slate-400">
                  {item.icon}
                </div>
                <h3 className="font-bold text-gray-900 dark:text-foreground text-sm mb-2">{item.title}</h3>
                <p className="text-gray-500 dark:text-muted-foreground text-xs leading-relaxed">{item.description}</p>
              </TypedLink>
            ))}
          </div>
        </section>

        {/* ── Resources Section ─────────────────────────────────── */}
        <section className="py-20 px-6 bg-gray-50 dark:bg-muted/20 border-t border-gray-100 dark:border-border">
          <div className="max-w-5xl mx-auto">
            <p className="text-xs font-bold tracking-widest text-blue-600 dark:text-blue-400 uppercase text-center mb-3">
              LEARN FROM THE PROS
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-foreground text-center mb-4">
              Resources
            </h2>
            <p className="text-gray-500 dark:text-muted-foreground text-sm text-center max-w-lg mx-auto mb-12 leading-relaxed">
              There are a lot of options out there, and it can be tough to know which one is right for
              your business. That's why we've put together this list of articles and expert advice on the subject.
            </p>
            <ResourcesCarousel />
          </div>
        </section>

        {/* ── Testimonials Section ──────────────────────────────── */}
        <section className="py-20 px-6 bg-gradient-to-br from-[#0a1628] via-[#0f1f3d] to-[#0a1628]">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-extrabold text-white text-center mb-3">
              Here's what our Pros have to say
            </h2>
            <p className="text-blue-300 text-sm text-center mb-12">They love us, isn't it obvious?</p>
            <TestimonialsCarousel />
          </div>
        </section>

      </main>
      <Footer />
    </>
  )
}

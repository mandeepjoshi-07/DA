"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicHeader } from "@/components/public-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HvacTemplateDownloadModal } from "@/components/hvac-tools/HvacTemplateDownloadModal";
import {
  ChevronDown,
  ChevronUp,
  Download,
  CheckCircle,
  Zap,
  Settings,
  Monitor,
  FileSpreadsheet,
} from "lucide-react";

const TypedLink = Link as any;

const faqs = [
  {
    q: "What is HVAC load calculation?",
    a: "HVAC load calculation determines the heating or cooling capacity required to maintain indoor comfort in a building. It analyzes factors such as building size, insulation, windows, climate conditions, and occupancy.",
  },
  {
    q: "What is Manual J calculation?",
    a: "Manual J is a standardized HVAC calculation method developed by the Air Conditioning Contractors of America (ACCA). It determines the exact heating and cooling requirements of residential buildings.",
  },
  {
    q: "What factors affect HVAC load estimation?",
    a: "Several factors influence HVAC load calculation, including building size, insulation quality, window placement, sun exposure, occupancy, appliances, and outdoor climate conditions.",
  },
  {
    q: "Can HVAC load be calculated using Excel?",
    a: "Yes. HVAC load estimation can be performed using spreadsheets that apply calculation formulas to building data. Many contractors use Excel templates to perform quick load estimates before selecting HVAC equipment.",
  },
  {
    q: "What is ACCA Manual S?",
    a: "ACCA Manual S is an HVAC design standard used for selecting heating and cooling equipment based on the load calculations produced by Manual J.",
  },
  {
    q: "How accurate are HVAC load calculator templates?",
    a: "Templates can provide useful load estimates, but they rely on simplified assumptions. For precise HVAC system design, professionals often use specialized HVAC design software or detailed Manual J calculations.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-5 text-left font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
      >
        <span>{q}</span>
        {open ? (
          <ChevronUp className="w-5 h-5 text-blue-500 flex-shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-6 pb-5 text-gray-600 leading-relaxed border-t border-gray-100 pt-4 text-sm">
          {a}
        </div>
      )}
    </div>
  );
}

function CtaBanner() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [emailError, setEmailError] = useState(false);

  const handleSignUp = () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError(true);
      return;
    }
    setEmailError(false);
    const params = new URLSearchParams({ email: email.trim() });
    if (company.trim()) params.set("company", company.trim());
    router.push(`/auth/register?${params.toString()}`);
  };

  return (
    <div className="rounded-2xl overflow-hidden shadow-lg flex flex-col md:flex-row my-12">
      <div className="bg-blue-600 flex items-center justify-center p-10 md:w-52 flex-shrink-0">
        <div className="text-center text-white">
          <FileSpreadsheet className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <p className="text-xs font-semibold opacity-80 leading-tight">
            FREE templates
            <br />
            and calculators
          </p>
        </div>
      </div>
      <div className="bg-[#0f2557] flex-1 p-8 md:p-10">
        <p className="text-yellow-400 text-xs font-bold tracking-widest uppercase mb-2">
          Get Free Account Now
        </p>
        <h3 className="text-white text-2xl font-bold mb-2">
          Estimate HVAC Loads in Minutes
        </h3>
        <p className="text-blue-200 text-sm mb-6 leading-relaxed">
          Get instant access to the HVAC load calculator template with a free
          account. No credit card required.
        </p>
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-col sm:flex-row gap-2 items-stretch">
          
            <Input
              type="email"
              placeholder="Enter your email *"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(false); }}
              onKeyDown={(e) => e.key === "Enter" && handleSignUp()}
              className={`h-11 text-sm bg-white border-0 focus-visible:ring-0 rounded-lg flex-1 min-w-0 ${emailError ? "ring-2 ring-red-400" : ""}`}
            />
              <Input
              placeholder="Company Name"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="h-11 text-sm bg-white border-0 focus-visible:ring-0 rounded-lg sm:w-44 flex-shrink-0"
            />
            <Button
              onClick={handleSignUp}
              className="h-11 bg-yellow-400 hover:bg-yellow-300 text-gray-900 font-bold text-sm px-6 rounded-lg whitespace-nowrap flex-shrink-0"
            >
              Free Account Now →
            </Button>
          </div>
          {emailError && (
            <p className="text-red-300 text-xs pl-1">Please enter a valid email address.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function DarkCtaBanner() {
  return (
    <div className="my-12 rounded-2xl overflow-hidden bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 p-10 md:p-14 text-center shadow-xl">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-600 mb-5">
        <Zap className="w-7 h-7 text-white" />
      </div>
      <h3 className="text-white text-2xl md:text-3xl font-bold mb-3">
        Ready to Take Your HVAC Design Beyond Spreadsheets?
      </h3>
      <p className="text-gray-300 text-base mb-8 max-w-xl mx-auto leading-relaxed">
        Use Duct Architect to automate HVAC load calculations, design duct
        systems, and manage projects with powerful HVAC software tools.
      </p>
      <TypedLink href="/auth/register">
        <Button className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-10 py-3 text-base rounded-lg">
          Start Free Account
        </Button>
      </TypedLink>
    </div>
  );
}

function FeatureCards() {
  const items = [
    {
      icon: <CheckCircle className="w-7 h-7 text-green-500" />,
      title: "Ready To Use",
      desc: "Pre-built templates save time and simplify data management.",
      color: "green",
    },
    {
      icon: <Settings className="w-7 h-7 text-blue-500" />,
      title: "Customizable",
      desc: "Easily modify to suit your specific needs and preferences.",
      color: "blue",
    },
    {
      icon: <Monitor className="w-7 h-7 text-purple-500" />,
      title: "Compatible",
      desc: "Works across Excel and Google Sheets for flexible access.",
      color: "purple",
    },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 my-10">
      {items.map((it) => (
        <div
          key={it.title}
          className="border border-gray-200 rounded-2xl p-7 text-center hover:shadow-md transition-shadow bg-white"
        >
          <div className="flex justify-center mb-4">{it.icon}</div>
          <h4
            className={`font-bold mb-2 text-base ${it.color === "green" ? "text-green-600" : it.color === "blue" ? "text-blue-600" : "text-purple-600"}`}
          >
            {it.title}
          </h4>
          <p className="text-sm text-gray-500 leading-relaxed">{it.desc}</p>
        </div>
      ))}
    </div>
  );
}

function AccurateLoadCards() {
  const items = [
    {
      icon: <Zap className="w-6 h-6 text-blue-600" />,
      title: "Accurate Load Estimation",
      desc: "Estimate heating and cooling capacity using Manual J–based HVAC load calculations designed for contractors and engineers.",
    },
    {
      icon: <CheckCircle className="w-6 h-6 text-blue-600" />,
      title: "Built for HVAC Professionals",
      desc: "Organize building data, occupancy details, and environmental factors in one place to simplify HVAC system sizing and planning.",
    },
    {
      icon: <Settings className="w-6 h-6 text-blue-600" />,
      title: "Easy to Edit & Expand",
      desc: "Customize the Excel template to match your project requirements, building specifications, or calculation preferences.",
    },
    {
      icon: <Monitor className="w-6 h-6 text-blue-600" />,
      title: "Works with Excel & Google Sheets",
      desc: "Use the HVAC load calculator template across Excel or Google Sheets for flexible access anywhere.",
    },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 my-10">
      {items.map((it) => (
        <div
          key={it.title}
          className="flex gap-4 p-6 border border-gray-200 rounded-2xl bg-white hover:shadow-md transition-shadow"
        >
          <div className="flex-shrink-0 w-11 h-11 bg-blue-50 rounded-xl flex items-center justify-center">
            {it.icon}
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-1">{it.title}</h4>
            <p className="text-sm text-gray-500 leading-relaxed">{it.desc}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Prose section wrapper ────────────────────────────────────────────────────
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="py-8 border-b border-gray-100 last:border-0">
      <h2 className="text-2xl font-bold text-gray-900 mb-5">{title}</h2>
      {children}
    </section>
  );
}

function BulletList({
  items,
  color = "blue",
}: {
  items: string[];
  color?: "blue" | "red" | "green";
}) {
  const dot: Record<string, string> = {
    blue: "bg-blue-500",
    red: "bg-red-400",
    green: "bg-green-500",
  };
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li
          key={item}
          className="flex gap-3 items-start text-gray-600 text-sm leading-relaxed"
        >
          <span
            className={`flex-shrink-0 w-1.5 h-1.5 rounded-full ${dot[color]} mt-2`}
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function HvacLoadCalculatorTemplatePage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <PublicHeader />
      <HvacTemplateDownloadModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />

      <main className="bg-white">
        {/* Breadcrumb */}
        <div className="max-w-5xl mx-auto px-4 pt-4 pb-2 text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
          <TypedLink href="/" className="hover:text-blue-600 transition-colors">
            Home
          </TypedLink>
          <span>/</span>
          <TypedLink
            href="/hvac-tools"
            className="hover:text-blue-600 transition-colors"
          >
            HVAC Tools
          </TypedLink>
          <span>/</span>
          <span className="text-gray-600 font-medium">
            HVAC Load Calculator Template
          </span>
        </div>

        {/* ══ BODY CONTENT ══════════════════════════════════════════════════════ */}
        <div className="max-w-5xl mx-auto px-4 pb-16">

          {/* ── Hero overview: text left + spreadsheet right ── */}
          <section className="py-10 border-b border-gray-100">
            <div className="flex flex-col md:flex-row gap-10 items-center">

              {/* Left — text */}
              <div className="flex-1 min-w-0">
                <p className="text-blue-600 text-xs font-bold tracking-widest uppercase mb-3">
                  FREE DOWNLOAD
                </p>
                <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight">
                  Free HVAC Load Calculator Template
                  <span className="block text-xl font-semibold text-gray-500 mt-1">(Excel Download)</span>
                </h1>
                <p className="text-gray-600 leading-relaxed mb-4">
                  The <strong className="text-gray-900">HVAC Load Calculator Template</strong> is
                  designed to simplify the early stages of HVAC system planning. It allows contractors
                  and engineers to calculate approximate heating and cooling loads by entering key
                  building parameters.
                </p>
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 mb-5">
                  <p className="font-bold text-gray-900 mb-3 text-sm">Template Features</p>
                  <div className="space-y-2.5">
                    {[
                      "Editable with built-in Manual J–based load estimation logic",
                      "Organized input fields for building characteristics",
                      "Quick calculation of heating and cooling capacity requirements",
                    ].map((f) => (
                      <div key={f} className="flex gap-3 items-center">
                        <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
                        <span className="text-sm text-gray-700">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-gray-500 text-sm mb-6 leading-relaxed">
                  This spreadsheet helps professionals estimate equipment capacity before moving to
                  advanced HVAC design tools.
                </p>
                <button
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-xl transition-colors text-sm shadow-md shadow-blue-100"
                >
                  <Download className="w-4 h-4" />
                  Download the Free HVAC Load Calculator Template
                </button>
              </div>

              {/* Right — spreadsheet mock */}
              <div className="flex-shrink-0 w-full max-w-xs md:max-w-sm">
                <div className="rounded-2xl overflow-hidden shadow-2xl border border-gray-200 bg-white">
                  {/* Title bar */}
                  <div className="bg-gray-800 px-4 py-2.5 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                    <span className="ml-3 text-gray-400 text-xs">HVAC-Load-Calculator.xlsx</span>
                  </div>
                  {/* Spreadsheet */}
                  <div className="bg-white overflow-hidden">
                    <div className="bg-blue-700 px-5 py-3">
                      <div className="text-white font-bold text-sm">HVAC Load Calculator</div>
                      <div className="text-blue-200 text-xs mt-0.5">Manual J Estimation Template</div>
                    </div>
                    <div className="grid grid-cols-4 bg-gray-100 border-b border-gray-200 text-xs font-semibold text-gray-500 px-2">
                      <div className="px-2 py-2 col-span-2">Parameter</div>
                      <div className="px-2 py-2 text-center">Value</div>
                      <div className="px-2 py-2 text-center">Unit</div>
                    </div>
                    {[
                      { label: "Floor Area",       value: "2,500",  unit: "sq ft",   alt: false },
                      { label: "Ceiling Height",   value: "9",      unit: "ft",      alt: true  },
                      { label: "Insulation R-Val", value: "R-19",   unit: "—",       alt: false },
                      { label: "No. of Windows",   value: "12",     unit: "pcs",     alt: true  },
                      { label: "Occupants",        value: "4",      unit: "persons", alt: false },
                      { label: "Climate Zone",     value: "Zone 4", unit: "—",       alt: true  },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className={`grid grid-cols-4 border-b border-gray-100 text-xs px-2 ${row.alt ? "bg-blue-50" : "bg-white"}`}
                      >
                        <div className="px-2 py-2 col-span-2 text-gray-700">{row.label}</div>
                        <div className="px-2 py-2 text-center font-semibold text-blue-700">{row.value}</div>
                        <div className="px-2 py-2 text-center text-gray-400">{row.unit}</div>
                      </div>
                    ))}
                    <div className="bg-blue-700 grid grid-cols-4 px-2">
                      <div className="px-2 py-2.5 col-span-2 text-white font-bold text-xs">Estimated Cooling Load</div>
                      <div className="px-2 py-2.5 text-center text-yellow-300 font-extrabold text-sm">62,500</div>
                      <div className="px-2 py-2.5 text-center text-blue-200 text-xs font-medium">BTU</div>
                    </div>
                    <div className="px-5 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-xs text-gray-400">Duct Architect — Free Template</span>
                      <span className="text-xs text-green-600 font-semibold">✓ Excel & Sheets</span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </section>

          <div className="max-w-4xl">
          {/* What Is HVAC Load Calculation */}
          <Section title="What Is HVAC Load Calculation?">
            <p className="text-gray-600 leading-relaxed mb-4">
              HVAC load calculation determines the amount of heating or cooling
              required to maintain comfortable indoor temperatures within a
              building.
            </p>
            <p className="text-gray-600 leading-relaxed mb-5">
              The calculation analyzes building characteristics such as floor
              area, insulation quality, windows, occupancy, and climate
              conditions to determine the HVAC capacity needed to maintain
              indoor comfort.
            </p>
            <div className="bg-gray-50 rounded-xl p-6">
              <p className="font-semibold text-gray-800 mb-4">
                Accurate load calculation helps HVAC professionals:
              </p>
              <BulletList
                items={[
                  "Select properly sized equipment",
                  "Improve energy efficiency",
                  "Maintain stable indoor temperatures",
                  "Avoid oversized or undersized systems",
                ]}
              />
            </div>
            <p className="text-gray-500 text-sm mt-4 leading-relaxed">
              Incorrect load estimation can lead to poor humidity control,
              increased energy consumption, and reduced system performance.
            </p>
          </Section>

          {/* What Is Manual J */}
          <Section title="What Is Manual J Calculation?">
            <p className="text-gray-600 leading-relaxed mb-4">
              <strong className="text-gray-900">Manual J</strong> is an
              industry-standard method used to determine the heating and cooling
              load requirements of residential buildings.
            </p>
            <p className="text-gray-600 leading-relaxed mb-4">
              Developed by the{" "}
              <strong className="text-gray-900">
                Air Conditioning Contractors of America (ACCA)
              </strong>
              , Manual J analyzes factors such as:
            </p>
            <BulletList
              items={[
                "Building size and layout",
                "Insulation levels",
                "Window types and placement",
                "Climate conditions",
                "Occupancy patterns",
              ]}
            />
            <p className="text-gray-600 leading-relaxed mt-5 mb-4">
              Manual J works together with other HVAC design standards:
            </p>
            <div className="space-y-3">
              {[
                {
                  tag: "Manual S",
                  desc: "Equipment selection based on calculated loads",
                },
                {
                  tag: "Manual D",
                  desc: "Duct system design and airflow distribution",
                },
              ].map((s) => (
                <div key={s.tag} className="flex gap-3 items-start">
                  <span className="flex-shrink-0 bg-blue-100 text-blue-700 text-xs font-bold px-2.5 py-1 rounded-md">
                    {s.tag}
                  </span>
                  <span className="text-sm text-gray-600 leading-relaxed pt-0.5">
                    {s.desc}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-gray-500 text-sm mt-5 leading-relaxed">
              Together, these standards help ensure HVAC systems operate
              efficiently and maintain consistent indoor comfort.
            </p>
          </Section>

          {/* CTA Banner */}
          <CtaBanner />

          {/* How HVAC Load Is Calculated */}
          <Section title="How HVAC Load Is Calculated">
            <p className="text-gray-600 leading-relaxed mb-7">
              HVAC load estimation involves analyzing multiple building factors
              that influence heat gain or heat loss.
            </p>
            <div className="space-y-6">
              {[
                {
                  step: 1,
                  title: "Measure Building Area",
                  body: "Determine the total square footage of the building or individual rooms. Ceiling height also affects the required HVAC capacity because larger air volumes require more cooling or heating.",
                },
                {
                  step: 2,
                  title: "Evaluate Insulation Quality",
                  body: "Insulation levels determine how quickly heat enters or leaves the building. Well-insulated structures require less HVAC capacity compared to poorly insulated buildings.",
                },
                {
                  step: 3,
                  title: "Analyze Sun Exposure and Windows",
                  body: "Windows, glass surfaces, and direct sunlight significantly increase heat gain. Buildings with large windows or strong sun exposure may require higher cooling capacity.",
                },
                {
                  step: 4,
                  title: "Consider Occupancy and Internal Heat Sources",
                  body: "People, appliances, and lighting generate heat inside a building. These internal heat sources must be considered during HVAC load estimation.",
                },
                {
                  step: 5,
                  title: "Estimate HVAC Capacity",
                  body: "Using the building data collected in earlier steps, contractors estimate the total BTU capacity required to maintain comfortable indoor conditions.",
                },
              ].map((s) => (
                <div key={s.step} className="flex gap-5">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm shadow-sm shadow-blue-200">
                    {s.step}
                  </div>
                  <div className="pt-1.5">
                    <h4 className="font-bold text-gray-900 mb-1.5">
                      Step {s.step}: {s.title}
                    </h4>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {s.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Calculation Example */}
          <Section title="HVAC Load Calculation Example">
            <p className="text-gray-600 leading-relaxed mb-4">
              Consider a residential house with the following characteristics:
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {[
                { label: "Floor Area", value: "2,500 sq ft" },
                { label: "Windows", value: "12" },
                { label: "Exterior Doors", value: "3" },
                { label: "Occupants", value: "4" },
              ].map((d) => (
                <div
                  key={d.label}
                  className="bg-blue-50 rounded-xl p-4 text-center"
                >
                  <div className="text-xl font-extrabold text-blue-700">
                    {d.value}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">{d.label}</div>
                </div>
              ))}
            </div>
            <div className="bg-gray-900 rounded-xl p-6 text-sm font-mono text-green-400 mb-4">
              <p className="text-gray-400 mb-2"># Base load estimation</p>
              <p>Base load = 2,500 × 25 BTU</p>
              <p className="text-white font-bold mt-1">= 62,500 BTU</p>
              <p className="text-gray-400 mt-3 text-xs font-sans">
                Estimated total (with occupancy, windows, doors) ≈ 75,000–80,000
                BTU
              </p>
            </div>
            <p className="text-gray-500 text-xs leading-relaxed">
              While simplified formulas help provide quick estimates, accurate
              HVAC design usually requires detailed Manual J calculations or
              specialized HVAC software.
            </p>
          </Section>

          {/* Heat Load Fundamentals */}
          <Section title="Heat Load Fundamentals in HVAC Systems">
            <p className="text-gray-600 leading-relaxed mb-6">
              HVAC heat load consists of two main components.
            </p>
            <div className="grid md:grid-cols-2 gap-5 items-stretch">
              {/* Sensible Heat */}
              <div className="flex flex-col border border-orange-200 rounded-2xl overflow-hidden">
                <div className="bg-orange-50 px-6 pt-6 pb-4 flex items-center gap-3 border-b border-orange-100">
                  <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-extrabold text-base">S</span>
                  </div>
                  <h4 className="font-bold text-gray-900 text-base">Sensible Heat</h4>
                </div>
                <div className="flex-1 px-6 py-5">
                  <p className="text-sm text-gray-600 leading-relaxed mb-4">
                    Heat that directly changes the <strong>air temperature</strong> inside a space.
                  </p>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Examples</p>
                  <div className="space-y-2.5">
                    {["Heat entering through walls and windows", "Solar heat gain", "Heat from appliances"].map((item) => (
                      <div key={item} className="flex gap-2.5 items-start">
                        <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-orange-400 mt-1.5" />
                        <span className="text-sm text-gray-600">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Latent Heat */}
              <div className="flex flex-col border border-blue-200 rounded-2xl overflow-hidden">
                <div className="bg-blue-50 px-6 pt-6 pb-4 flex items-center gap-3 border-b border-blue-100">
                  <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-extrabold text-base">L</span>
                  </div>
                  <h4 className="font-bold text-gray-900 text-base">Latent Heat</h4>
                </div>
                <div className="flex-1 px-6 py-5">
                  <p className="text-sm text-gray-600 leading-relaxed mb-4">
                    Heat associated with <strong>moisture in the air</strong>. It affects indoor humidity levels and must be removed during cooling.
                  </p>
                  <div className="bg-blue-50 rounded-xl px-4 py-3">
                    <p className="text-xs text-blue-700 leading-relaxed">
                      An HVAC system must handle <strong>both sensible and latent heat loads</strong> to maintain comfortable indoor conditions.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {/* Load Calculation Formula */}
          <Section title="HVAC Load Calculation Formula">
            <p className="text-gray-600 leading-relaxed mb-6">
              HVAC load estimation uses practical formulas to determine how much
              heating or cooling capacity a building requires.
            </p>
            <div className="grid md:grid-cols-2 gap-5 items-stretch">
              {/* Basic formula */}
              <div className="flex flex-col bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-6 text-white">
                <p className="text-blue-200 text-xs font-bold uppercase tracking-widest mb-3">
                  Basic Estimation Formula
                </p>
                <div className="bg-white/10 border border-white/20 rounded-xl px-5 py-4 font-mono text-white text-base font-semibold mb-4 tracking-wide">
                  BTU = Floor Area × Cooling Factor
                </div>
                <div className="mt-auto bg-white/10 rounded-xl px-4 py-3">
                  <p className="text-xs text-blue-100 mb-1">Example calculation:</p>
                  <p className="text-sm font-mono text-white">2,000 sq ft × 25 BTU/sq ft</p>
                  <p className="text-lg font-extrabold text-yellow-300 mt-1">= 50,000 BTU</p>
                </div>
              </div>

              {/* Heat transfer formula */}
              <div className="flex flex-col bg-gray-50 border border-gray-200 rounded-2xl p-6">
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-3">
                  Heat Transfer Formula
                </p>
                <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 font-mono text-gray-900 text-base font-semibold mb-5 tracking-wide shadow-sm">
                  Q = U × A × ΔT
                </div>
                <div className="mt-auto space-y-2.5">
                  {[
                    { var: "Q", desc: "Heat transfer rate" },
                    { var: "U", desc: "Heat transfer coefficient of material" },
                    { var: "A", desc: "Surface area through which heat flows" },
                    { var: "ΔT", desc: "Temperature difference (indoor vs outdoor)" },
                  ].map((v) => (
                    <div key={v.var} className="flex gap-3 items-start">
                      <span className="flex-shrink-0 bg-gray-900 text-white text-xs font-bold font-mono px-2 py-0.5 rounded min-w-[28px] text-center">
                        {v.var}
                      </span>
                      <span className="text-sm text-gray-600">{v.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* How Template Works */}
          <Section title="How the HVAC Load Calculator Template Works">
            <p className="text-gray-600 leading-relaxed mb-6">
              The HVAC Load Calculator Template helps organize building data and
              perform quick load estimation using a structured spreadsheet
              format.
            </p>
            <div className="bg-gray-50 rounded-2xl p-7">
              <p className="font-semibold text-gray-800 mb-5">
                Typical workflow:
              </p>
              <div className="space-y-4">
                {[
                  "Enter building dimensions and room sizes",
                  "Provide insulation and climate information",
                  "Add window and door data",
                  "Input occupancy and equipment heat loads",
                  "Calculate estimated HVAC load capacity",
                ].map((step, i) => (
                  <div key={i} className="flex gap-4 items-start">
                    <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="text-sm text-gray-700 pt-0.5">{step}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-gray-600 text-sm mt-5 leading-relaxed">
              The spreadsheet then applies built-in formulas to estimate cooling
              and heating requirements in BTUs, allowing contractors to quickly
              evaluate HVAC sizing before selecting equipment.
            </p>
          </Section>

          {/* Dark CTA */}
          <DarkCtaBanner />

          {/* Limitations */}
          <Section title="Limitations of HVAC Spreadsheet Templates">
            <p className="text-gray-600 leading-relaxed mb-5">
              Although templates are useful for early planning, they have
              several limitations.
            </p>
            <div className="bg-red-50 border border-red-100 rounded-2xl p-6">
              <p className="font-semibold text-gray-800 mb-4">
                Spreadsheet calculations:
              </p>
              <BulletList
                color="red"
                items={[
                  "Require manual data entry",
                  "May not account for all environmental variables",
                  "Cannot simulate airflow distribution",
                  "Lack automated HVAC system modeling",
                ]}
              />
            </div>
            <p className="text-gray-500 text-sm mt-4 leading-relaxed">
              For complex HVAC projects, professionals often use dedicated HVAC
              design software to perform detailed calculations and system
              planning.
            </p>
          </Section>

          {/* Accurate Load Cards */}
          <AccurateLoadCards />

          {/* Upgrade Section */}
          <Section title="Upgrade to Automated HVAC Design Software">
            <p className="text-gray-600 leading-relaxed mb-5">
              While Excel templates are helpful for quick load estimation,
              modern HVAC projects benefit from integrated design software.
            </p>
            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-7 mb-6">
              <p className="font-semibold text-gray-800 mb-4">
                Duct Architect helps contractors and engineers:
              </p>
              <BulletList
                color="green"
                items={[
                  "Automate HVAC load calculations",
                  "Design duct systems and airflow distribution",
                  "Manage HVAC projects from planning to installation",
                  "Improve system efficiency and accuracy",
                ]}
              />
            </div>
            <TypedLink href="/auth/register">
              <Button className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-3 rounded-xl">
                Start Free Trial — No Credit Card Required
              </Button>
            </TypedLink>
          </Section>

          {/* Feature Cards */}
          <FeatureCards />

          {/* FAQ */}
          <Section title="Frequently Asked Questions">
            <div className="space-y-3">
              {faqs.map((faq) => (
                <FaqItem key={faq.q} q={faq.q} a={faq.a} />
              ))}
            </div>
          </Section>
          </div>{/* end max-w-4xl */}
        </div>
      </main>
    </>
  );
}

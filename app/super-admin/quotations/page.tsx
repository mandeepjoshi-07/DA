"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Download, RefreshCw } from "lucide-react"
import { generateQuotationPDF, type QuotationData } from "@/lib/utils/quotation-pdf-client"
import api from "@/lib/axios"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface ApiFeature {
  id: string
  name: string
  enabled: boolean
}

export default function QuotationsPage() {
  const { formatDate } = useFormatting()
  const [quoteDate, setQuoteDate] = useState(() => formatDate(new Date().toISOString()))
  const [preparedBy, setPreparedBy] = useState("Duct Architect Sales Team")
  const [website, setWebsite] = useState("www.ductarchitect.com")
  const [support, setSupport] = useState("sales@ductarchitect.in")

  const [companyName, setCompanyName] = useState("")
  const [contactPerson, setContactPerson] = useState("")
  const [email, setEmail] = useState("")

  // All features from API + which ones are selected for the PDF
  const [allFeatures, setAllFeatures] = useState<ApiFeature[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [featuresLoading, setFeaturesLoading] = useState(true)

  const [monthlyBasic, setMonthlyBasic] = useState("")
  const [monthlyPro, setMonthlyPro] = useState("")
  const [monthlyEnt, setMonthlyEnt] = useState("")

  const [annualBasic, setAnnualBasic] = useState("")
  const [annualPro, setAnnualPro] = useState("")
  const [annualEnt, setAnnualEnt] = useState("")

  const [plansLoading, setPlansLoading] = useState(true)
  const [gstNumber, setGstNumber] = useState("08AAJCM3613P1Z1")
  const [generating, setGenerating] = useState(false)

  const fetchPlans = async () => {
    setPlansLoading(true)
    try {
      const res = await api.get("/api/super-admin/plans")
      const json = res.data
      const plans: any[] = Array.isArray(json) ? json : (json.data || [])

      const formatInr = (price: number, cycle: string) => {
        const formatted = new Intl.NumberFormat("en-IN").format(price)
        return `${formatted} / ${cycle === "monthly" ? "month" : "year"}`
      }

      const getInr = (plan: any) =>
        Number(plan.pricing?.find((p: any) => p.currency === "INR")?.price || 0)

      // Sort by sortOrder to get Basic(0), Professional(1), Enterprise(2)
      const monthly = plans
        .filter((p: any) => p.billingCycle === "monthly")
        .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      const yearly = plans
        .filter((p: any) => p.billingCycle === "yearly")
        .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

      // Try name match first, fall back to position
      const findPlan = (list: any[], name: string, index: number) =>
        list.find((p: any) => p.name?.toLowerCase().includes(name.toLowerCase())) ?? list[index]

      const mBasic = findPlan(monthly, "basic", 0); if (mBasic) setMonthlyBasic(formatInr(getInr(mBasic), "monthly"))
      const mPro = findPlan(monthly, "professional", 1); if (mPro) setMonthlyPro(formatInr(getInr(mPro), "monthly"))
      const mEnt = findPlan(monthly, "enterprise", 2); if (mEnt) setMonthlyEnt(formatInr(getInr(mEnt), "monthly"))

      const yBasic = findPlan(yearly, "basic", 0); if (yBasic) setAnnualBasic(formatInr(getInr(yBasic), "yearly"))
      const yPro = findPlan(yearly, "professional", 1); if (yPro) setAnnualPro(formatInr(getInr(yPro), "yearly"))
      const yEnt = findPlan(yearly, "enterprise", 2); if (yEnt) setAnnualEnt(formatInr(getInr(yEnt), "yearly"))
    } catch {
      // leave fields empty so user can fill manually
    } finally {
      setPlansLoading(false)
    }
  }

  const fetchFeatures = async () => {
    setFeaturesLoading(true)
    try {
      const res = await fetch("/api/super-admin/features?limit=100&enabled=true")
      if (!res.ok) throw new Error("Failed")
      const json = await res.json()
      const features: ApiFeature[] = (json.data || []).map((f: any) => ({
        id: f.id,
        name: f.name,
        enabled: f.enabled,
      }))
      setAllFeatures(features)
      // Select all by default
      setSelectedIds(new Set(features.map(f => f.id)))
    } catch {
      setAllFeatures([])
    } finally {
      setFeaturesLoading(false)
    }
  }

  useEffect(() => {
    fetchFeatures()
    fetchPlans()
  }, [])

  const toggleFeature = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDownload = async () => {
    setGenerating(true)
    try {
      const selectedFeatureNames = allFeatures
        .filter(f => selectedIds.has(f.id))
        .map(f => f.name)

      const data: QuotationData = {
        quoteDate,
        preparedBy,
        website,
        support,
        companyName,
        contactPerson,
        email,
        features: selectedFeatureNames,
        monthlyPrices: { basic: monthlyBasic, professional: monthlyPro, enterprise: monthlyEnt },
        annualPrices: { basic: annualBasic, professional: annualPro, enterprise: annualEnt },
        gstNumber,
      }
      await generateQuotationPDF(data)
    } finally {
      setGenerating(false)
    }
  }

  const selectedCount = selectedIds.size

  return (
    <div className="w-full p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Generate Quotation</h1>
          <p className="text-muted-foreground text-sm">Fill in the details and download the PDF quotation.</p>
        </div>
        <Button onClick={handleDownload} disabled={generating} className="gap-2">
          <Download className="w-4 h-4" />
          {generating ? "Generating..." : "Download PDF"}
        </Button>
      </div>

      {/* FROM + TO side by side */}
      <div className="grid grid-cols-2 gap-5">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">From — Sender Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Quote Date</Label>
              <Input value={quoteDate} onChange={e => setQuoteDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Prepared By</Label>
              <Input value={preparedBy} onChange={e => setPreparedBy(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Website</Label>
              <Input value={website} onChange={e => setWebsite(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Support Email</Label>
              <Input value={support} onChange={e => setSupport(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">To — Client Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Company Name</Label>
              <Input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="e.g. OPT COOL" />
            </div>
            <div className="space-y-1">
              <Label>Contact Person</Label>
              <Input value={contactPerson} onChange={e => setContactPerson(e.target.value)} />
            </div>
            <div className="space-y-1 col-span-2">
              <Label>Email</Label>
              <Input value={email} onChange={e => setEmail(e.target.value)} type="email" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Feature Highlights — from Feature Management */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Feature Highlights
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {featuresLoading
                  ? "Loading features..."
                  : `${selectedCount} of ${allFeatures.length} selected — these will appear in the PDF`}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={fetchFeatures} disabled={featuresLoading} className="gap-1 text-muted-foreground">
              <RefreshCw className={`w-3.5 h-3.5 ${featuresLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {featuresLoading ? (
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-9 rounded border bg-muted animate-pulse" />
              ))}
            </div>
          ) : allFeatures.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No features found. Add features in{" "}
              <a href="/super-admin/features" className="underline text-primary">Feature Management</a>.
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {allFeatures.map(feat => {
                const selected = selectedIds.has(feat.id)
                return (
                  <button
                    key={feat.id}
                    onClick={() => toggleFeature(feat.id)}
                    className={`flex items-center justify-between gap-1 rounded border px-2.5 py-2 text-sm text-left transition-colors
                      ${selected
                        ? "bg-primary/10 border-primary/40 text-primary font-medium"
                        : "bg-muted/30 border-border text-muted-foreground line-through"
                      }`}
                  >
                    <span className="truncate">{feat.name}</span>
                    <span className={`shrink-0 w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-bold
                      ${selected ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground"}`}>
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          <div className="flex gap-2 mt-3 pt-3 border-t">
            <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set(allFeatures.map(f => f.id)))}>
              Select All
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set())}>
              Deselect All
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Monthly + Annual prices side by side */}
      <div className="grid grid-cols-2 gap-5">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Monthly Subscription Prices (INR)</CardTitle>
              <Button variant="ghost" size="sm" onClick={fetchPlans} disabled={plansLoading} className="gap-1 h-7 px-2 text-xs">
                <RefreshCw className={`w-3 h-3 ${plansLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Basic</Label>
              <Input value={monthlyBasic} onChange={e => setMonthlyBasic(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 1,990 / month"} disabled={plansLoading} />
            </div>
            <div className="space-y-1">
              <Label>Professional</Label>
              <Input value={monthlyPro} onChange={e => setMonthlyPro(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 4,790 / month"} disabled={plansLoading} />
            </div>
            <div className="space-y-1">
              <Label>Enterprise</Label>
              <Input value={monthlyEnt} onChange={e => setMonthlyEnt(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 11,990 / month"} disabled={plansLoading} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Annual Subscription Prices (INR)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Basic</Label>
              <Input value={annualBasic} onChange={e => setAnnualBasic(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 21,890 / year"} disabled={plansLoading} />
            </div>
            <div className="space-y-1">
              <Label>Professional</Label>
              <Input value={annualPro} onChange={e => setAnnualPro(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 52,690 / year"} disabled={plansLoading} />
            </div>
            <div className="space-y-1">
              <Label>Enterprise</Label>
              <Input value={annualEnt} onChange={e => setAnnualEnt(e.target.value)} placeholder={plansLoading ? "Loading..." : "e.g. 1,31,890 / year"} disabled={plansLoading} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* GST */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Authorization Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1 max-w-xs">
            <Label>GST Number</Label>
            <Input value={gstNumber} onChange={e => setGstNumber(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pb-6">
        <Button onClick={handleDownload} disabled={generating} size="lg" className="gap-2">
          <Download className="w-4 h-4" />
          {generating ? "Generating..." : "Download PDF"}
        </Button>
      </div>
    </div>
  )
}

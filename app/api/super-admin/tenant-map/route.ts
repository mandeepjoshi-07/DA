import type { NextRequest } from "next/server"
import { requireSuperAdmin } from "@/lib/auth"
import { prisma } from "@/lib/db"

// Map a few common currencies to a default ISO-2 country when taxCountry
// isn't set on the company. Best-effort fallback only.
const CURRENCY_TO_COUNTRY: Record<string, string> = {
  USD: "US",
  CAD: "CA",
  GBP: "GB",
  EUR: "EU",
  INR: "IN",
  AUD: "AU",
  JPY: "JP",
  CNY: "CN",
  AED: "AE",
  SAR: "SA",
  SGD: "SG",
  CHF: "CH",
  BRL: "BR",
  MXN: "MX",
  ZAR: "ZA",
  NZD: "NZ",
}

// Normalize a country string (full name or 2-letter code) to a stable key.
// Returns { code, name } where code is uppercase and name is presentable.
function normalizeCountry(raw: string | null | undefined, currency: string | null | undefined): { code: string; name: string } {
  let value = (raw || "").trim()
  if (!value) {
    const fromCurrency = currency ? CURRENCY_TO_COUNTRY[currency.toUpperCase()] : null
    if (fromCurrency) value = fromCurrency
  }
  if (!value) return { code: "UNKNOWN", name: "Unknown" }

  const upper = value.toUpperCase()
  // 2-letter ISO codes — keep as-is.
  if (/^[A-Z]{2}$/.test(upper)) {
    const NAMES: Record<string, string> = {
      US: "United States",
      CA: "Canada",
      GB: "United Kingdom",
      UK: "United Kingdom",
      IN: "India",
      AU: "Australia",
      JP: "Japan",
      CN: "China",
      AE: "United Arab Emirates",
      SA: "Saudi Arabia",
      SG: "Singapore",
      CH: "Switzerland",
      DE: "Germany",
      FR: "France",
      BR: "Brazil",
      MX: "Mexico",
      ZA: "South Africa",
      NZ: "New Zealand",
      EU: "European Union",
    }
    return { code: upper, name: NAMES[upper] ?? upper }
  }
  // Otherwise treat as country name.
  return { code: upper, name: value.charAt(0).toUpperCase() + value.slice(1) }
}

export async function GET(request: NextRequest) {
  const authResult = await requireSuperAdmin(request)
  if (authResult instanceof Response) return authResult

  try {
    const tenants = await prisma.company.findMany({
      select: {
        id: true,
        name: true,
        taxCountry: true,
        currency: true,
        city: true,
        state: true,
        status: true,
        subscriptionPlan: true,
        createdAt: true,
        users: {
          select: { firstName: true, lastName: true, email: true, role: true },
          where: { role: "admin" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    })

    // Aggregate by country.
    const byCountry = new Map<
      string,
      {
        code: string
        name: string
        count: number
        tenants: Array<{
          id: string
          name: string
          city: string | null
          state: string | null
          status: string | null
          subscriptionPlan: string | null
          createdAt: Date
        }>
      }
    >()

    for (const t of tenants) {
      const { code, name } = normalizeCountry(t.taxCountry, t.currency)
      if (!byCountry.has(code)) {
        byCountry.set(code, { code, name, count: 0, tenants: [] })
      }
      const bucket = byCountry.get(code)!
      bucket.count += 1
      const adminUser = t.users[0] ?? null
      bucket.tenants.push({
        id: t.id,
        name: t.name?.trim() || "",
        city: t.city,
        state: t.state,
        status: t.status,
        subscriptionPlan: t.subscriptionPlan,
        createdAt: t.createdAt,
        adminName: adminUser
          ? `${adminUser.firstName} ${adminUser.lastName}`.trim()
          : null,
        adminEmail: adminUser?.email ?? null,
      })
    }

    const countries = Array.from(byCountry.values()).sort((a, b) => b.count - a.count)
    const totalTenants = tenants.length
    const knownTenants = countries
      .filter((c) => c.code !== "UNKNOWN")
      .reduce((sum, c) => sum + c.count, 0)

    return Response.json({
      success: true,
      data: {
        totalTenants,
        knownTenants,
        unknownTenants: totalTenants - knownTenants,
        countries,
      },
    })
  } catch (error: any) {
    console.error("tenant-map GET error:", error)
    return Response.json(
      {
        success: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to load tenant map"
            : error?.message || "Failed",
      },
      { status: 500 }
    )
  }
}

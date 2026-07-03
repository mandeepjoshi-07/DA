import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { getGenerator, SUPPORTED_PAGE_KEYS } from "@/lib/insights"
import type { CachedInsights } from "@/lib/insights/types"

const ONE_DAY_MS = 24 * 60 * 60 * 1000

function cacheKey(companyId: string, pageKey: string): string {
  return `insights:${companyId}:${pageKey}`
}

function fallbackMessages(pageKey: string): string[] {
  switch (pageKey) {
    case "projects":
      return [
        "Your projects workspace is loaded. Use filters to drill into recent activity.",
        "Tip: tag projects with priority to surface what matters first.",
      ]
    case "enquiries":
      return [
        "Track every enquiry from new to converted right here.",
        "Tip: filter by priority + assignee to spot leads that need a human now.",
      ]
    case "invoices":
      return [
        "Issue, send, and collect — your billing pulse lives on this page.",
        "Tip: bulk-upload invoices to save typing on a busy month.",
      ]
    case "items":
    case "inventory":
      return [
        "Your catalog at a glance — categories, stock levels, alerts.",
        "Tip: items with SKU codes are easier to receive and track.",
      ]
    case "maintenance":
      return [
        "Stay ahead of service schedules and overdue tasks here.",
        "Tip: a maintenance template auto-schedules recurring service for serviceable items.",
      ]
    case "clients":
      return [
        "Your client directory — every relationship in one place.",
        "Tip: click the folder icon next to a client to jump straight to their projects.",
      ]
    case "users":
      return [
        "Manage who has access to your workspace and what they can do.",
        "Tip: set custom permissions per user when their role doesn't fit a default.",
      ]
    case "suppliers":
      return [
        "Your supplier book — track lead times, PO history, and contacts.",
        "Tip: add multiple contacts per supplier so messages don't get lost.",
      ]
    case "purchase-orders":
      return [
        "From purchase order to receiving — track procurement end-to-end.",
        "Tip: filter by status to focus on POs awaiting delivery.",
      ]
    case "receiving":
      return [
        "Log incoming stock, attach proof of delivery, and reconcile with POs.",
        "Tip: receiving updates inventory levels automatically.",
      ]
    case "stock-out":
      return [
        "Track which items left the warehouse for which projects.",
        "Tip: stock-out items appear under the project's installed equipment for maintenance scheduling.",
      ]
    case "procurement-projects":
      return [
        "Plan and execute procurement against active projects here.",
        "Tip: procurement templates speed up similar projects.",
      ]
    case "accounts":
      return [
        "Your books — vouchers, ledgers, banking, and statutory compliance.",
        "Tip: regular reconciliation catches issues before month-end.",
      ]
    case "payments":
      return [
        "Track every payment in and out, by method and by client.",
        "Tip: filter by date range to reconcile a specific period.",
      ]
    case "billing":
    case "subscription":
      return [
        "Manage your DuctArchitect subscription and plan.",
        "Tip: yearly billing plans save you over monthly.",
      ]
    case "hrms":
      return [
        "People operations — employees, attendance, leaves, and payroll.",
        "Tip: assign HRMS roles to control what each employee can see.",
      ]
    case "attendance":
      return [
        "See who clocked in, when, and where.",
        "Tip: GPS-validated attendance keeps location-sensitive workflows honest.",
      ]
    case "tracking":
      return [
        "Live associate tracking on the map.",
        "Tip: location radius per office decides what counts as 'on-site.'",
      ]
    case "notifications":
      return [
        "Every alert and update — categorized by criticality.",
        "Tip: critical and high notifications surface what truly needs you.",
      ]
    case "settings":
      return [
        "Tune your workspace — preferences, branding, defaults, and integrations.",
        "Tip: set your unit system once and every calculator inherits it.",
      ]
    case "profile":
      return [
        "Your profile, security settings, and notification preferences.",
        "Tip: keep your phone number current for OTP recovery.",
      ]
    case "ai-sql":
      return [
        "Ask questions in plain English — your data answers back.",
        "Tip: be specific. \"Top 5 clients by revenue this year\" works better than \"clients\".",
      ]
    case "calculator":
    case "premium-calculator":
    case "heat-load-calculator":
      return [
        "Run HVAC calculations with project-aware defaults.",
        "Tip: save calculations to a project so the team can reference them later.",
      ]
    case "cad-ductwork":
      return [
        "Design and document ductwork directly inside DuctArchitect.",
        "Tip: layout drawings can be attached to projects for the install crew.",
      ]
    case "recommendations":
      return [
        "Equipment recommendations based on your load and budget.",
        "Tip: AI explanations adapt to your single-unit vs multi-unit constraints.",
      ]
    case "reports":
      return [
        "Cross-cut reports across your operations.",
        "Tip: export to Excel for stakeholder-friendly summaries.",
      ]
    case "operations":
      return [
        "Day-to-day operations dashboard — work sessions, location logs, and tasks.",
      ]
    case "dashboard":
    default:
      return [
        "Welcome to your command center.",
        "Tip: most list pages let you search by client name too.",
      ]
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user?.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const pageKey = (searchParams.get("page") || "dashboard").toLowerCase()
    const force = searchParams.get("force") === "1"

    const generator = getGenerator(pageKey)
    if (!generator) {
      // Page has no dedicated generator yet — return static helpful messages
      // so the ribbon still shows something useful instead of nothing.
      return NextResponse.json({
        success: true,
        data: {
          page: pageKey,
          messages: fallbackMessages(pageKey),
          cached: false,
          supported: SUPPORTED_PAGE_KEYS,
        },
      })
    }

    const ctx = { prisma, companyId: user.companyId }
    const key = cacheKey(user.companyId, pageKey)

    // Read existing cache
    let cached: CachedInsights | null = null
    try {
      const row = await prisma.systemSetting.findUnique({ where: { key } })
      if (row) {
        try {
          cached = JSON.parse(row.value) as CachedInsights
        } catch {
          cached = null
        }
      }
    } catch (e) {
      console.error("insights cache read failed:", e)
    }

    // Decide: serve cache or regenerate?
    if (!force && cached) {
      const age = Date.now() - new Date(cached.generatedAt).getTime()
      if (age < ONE_DAY_MS) {
        const sig = await generator.signature(ctx)
        if (sig === cached.signature) {
          return NextResponse.json({
            success: true,
            data: {
              page: pageKey,
              messages: cached.messages,
              cached: true,
              generatedAt: cached.generatedAt,
            },
          })
        }
      }
    }

    // Regenerate. If either signature or compute throws (e.g. the underlying
    // table is missing a column), fall back to a tiny generic set so the
    // ribbon still has something to show — better than a 500 + hidden ribbon.
    let signature = ""
    let messages: string[] = []
    try {
      signature = await generator.signature(ctx)
    } catch (e) {
      console.error(`insights signature failed for ${pageKey}:`, e)
      signature = `error:${Date.now()}`
    }
    try {
      messages = await generator.compute(ctx)
    } catch (e) {
      console.error(`insights compute failed for ${pageKey}:`, e)
      messages = fallbackMessages(pageKey)
    }
    if (messages.length === 0) {
      messages = fallbackMessages(pageKey)
    }

    const fresh: CachedInsights = {
      generatedAt: new Date().toISOString(),
      signature,
      messages,
    }

    // Persist cache (best-effort — don't fail the request if write fails).
    // The system_settings.value column is VARCHAR(191) on this DB, which is
    // too small for full insight payloads. Skip the cache write if the JSON
    // exceeds that length so we don't spam Prisma errors.
    try {
      const payload = JSON.stringify(fresh)
      if (payload.length > 191) {
        // Cache too large for current schema — silently skip and continue.
        // The route still returns the freshly-computed messages.
        return NextResponse.json({
          success: true,
          data: {
            page: pageKey,
            messages: fresh.messages,
            cached: false,
            generatedAt: fresh.generatedAt,
          },
        })
      }
      await prisma.systemSetting.upsert({
        where: { key },
        create: {
          key,
          value: payload,
          description: `AI page insights cache for ${pageKey}`,
          category: "insights",
          isEditable: false,
        },
        update: { value: payload },
      })
    } catch (e) {
      console.error("insights cache write failed:", e)
    }

    return NextResponse.json({
      success: true,
      data: {
        page: pageKey,
        messages: fresh.messages,
        cached: false,
        generatedAt: fresh.generatedAt,
      },
    })
  } catch (error: any) {
    console.error("Insights GET error:", error)
    return NextResponse.json(
      {
        success: false,
        error: process.env.NODE_ENV === "production" ? "Failed to load insights" : (error?.message || "Failed"),
      },
      { status: 500 }
    )
  }
}

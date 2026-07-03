# Baseline Core Web Vitals — ductarchitect.com

**Run date:** 2026-05-12 (baseline before Sprint 2)
**Origin:** `https://ductarchitect.com`
**Data sources:** PageSpeed Insights API (lab, Lighthouse 13) + Chrome UX Report API (field, p75 over 28-day window 2026-04-13 → 2026-05-10)
**Raw responses:** `baseline-metrics-2026-05-10.json` (7.1 MB)

Thresholds — Google Web Vitals 2025:
- LCP: ✅ ≤2.5s · ⚠️ 2.5–4.0s · 🔴 >4.0s
- INP: ✅ ≤200ms · ⚠️ 200–500ms · 🔴 >500ms
- CLS: ✅ ≤0.1 · ⚠️ 0.1–0.25 · 🔴 >0.25

## Lab metrics (PageSpeed Insights / Lighthouse)

INP is a **field-only metric** — Lighthouse lab does not produce it (shown as `lab —`). Refer to the CrUX table below for field INP.

| URL | Strategy | LCP | INP | CLS | TBT | FCP | Perf | SEO |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 8.33s 🔴 | lab — | 0.000 ✅ | 623ms | 1.35s | 50 | 100 |
| `/` | desktop | 1.16s ✅ | lab — | 0.000 ✅ | 805ms | 424ms | 62 | 100 |
| `/features` | mobile | 8.78s 🔴 | lab — | 0.000 ✅ | 320ms | 1.35s | 60 | 100 |
| `/features` | desktop | 1.93s ✅ | lab — | 0.000 ✅ | 1.10s | 321ms | 56 | 100 |
| `/plan` | mobile | 11.18s 🔴 | lab — | 0.021 ✅ | 230ms | 4.80s | 55 | 100 |
| `/plan` | desktop | 1.29s ✅ | lab — | 0.170 ⚠️ | 426ms | 321ms | 62 | 100 |
| `/blog` | mobile | 13.58s 🔴 | lab — | 0.000 ✅ | 402ms | 1.35s | 59 | 100 |
| `/blog` | desktop | 2.99s ⚠️ | lab — | 0.000 ✅ | 477ms | 321ms | 60 | 100 |
| `/blog/hvac-system-design-trends-smart-systems-airflow-design` | mobile | 17.52s 🔴 | lab — | 0.000 ✅ | 264ms | 1.36s | 65 | 92 |
| `/blog/hvac-system-design-trends-smart-systems-airflow-design` | desktop | 3.28s ⚠️ | lab — | 0.001 ✅ | 295ms | 321ms | 69 | 92 |

## Field metrics (Chrome UX Report — origin-level p75, 28-day rolling)

Origin-level CrUX aggregates **all real-user sessions** across the entire site, not per-URL. This is the data Google uses for ranking signals.

| Form factor | LCP p75 | INP p75 | CLS p75 | FCP p75 |
|---|---|---|---|---|
| PHONE | — *insufficient samples* | 310ms ⚠️ | 0.070 ✅ | 2.08s |
| DESKTOP | — *insufficient samples* | 85ms ✅ | 0.070 ✅ | 1.10s |

> **Note:** CrUX does not report `largest_contentful_paint` for this origin in the current window — likely below the minimum sample threshold required for that specific metric. INP, CLS, and FCP have enough samples.

## Flagged URLs (LCP > 2.5s · INP > 200ms · CLS > 0.1)

### Lab (PSI) — pages where one or more Core Web Vital is not 'Good'

| URL | Strategy | Failing metric(s) |
|---|---|---|
| `/` | mobile | LCP 8.33s (POOR) |
| `/features` | mobile | LCP 8.78s (POOR) |
| `/plan` | mobile | LCP 11.18s (POOR) |
| `/plan` | desktop | CLS 0.170 (NEEDS IMPROVEMENT) |
| `/blog` | mobile | LCP 13.58s (POOR) |
| `/blog` | desktop | LCP 2.99s (NEEDS IMPROVEMENT) |
| `/blog/hvac-system-design-trends-smart-systems-airflow-design` | mobile | LCP 17.52s (POOR) |
| `/blog/hvac-system-design-trends-smart-systems-airflow-design` | desktop | LCP 3.28s (NEEDS IMPROVEMENT) |

### Field (CrUX) — origin-level

- **PHONE INP p75: 310 ms** ⚠️ NEEDS IMPROVEMENT — real-user mobile interactivity is slow. Confirms the static-analysis predictions in `performance.md` about `motion/react` × 41 on homepage, GA4 double-load, sync Google Maps JS in layout.
- **DESKTOP INP p75: 85 ms** ✅ — good.
- **CLS p75: 0.07** ✅ on both form factors — under the threshold.

## Performance & SEO score distribution

| Score band | URLs |
|---|---|
| **Perf ⚠️ 50-89** | / (mobile: 50); / (desktop: 62); /features (mobile: 60); /features (desktop: 56); /plan (mobile: 55); /plan (desktop: 62); /blog (mobile: 59); /blog (desktop: 60); /blog/hvac-system-design-trends-smart-systems-airflow-design (mobile: 65); /blog/hvac-system-design-trends-smart-systems-airflow-design (desktop: 69) |

All SEO scores are 100 except the blog post slug at 92 — surfaced by item #29 follow-up.

## Sprint-2 impact targets

Use these baseline numbers to measure delta after items #30–#48 ship. Highest-leverage moves per the audit:
- Mobile LCP on all marketing pages is 8–17s (PSI lab). The mix of `"use client"` (item #30), the broken `<Head>` preload block (item #31), and `images.unoptimized: true` (item #32) is responsible.
- The CrUX PHONE INP of 310ms (real users) is consistent with the 41 `motion.*` usages (item #41) + GA4 double-load (item #36) + global Google Maps JS (item #35).
- `/plan` desktop CLS of 0.170 is the only field-relevant CLS issue — likely the Razorpay button mount (item #17) or the ImageWithFallback testimonial avatars (item #45).
- Performance scores 50–69 leave significant room on every page audited.

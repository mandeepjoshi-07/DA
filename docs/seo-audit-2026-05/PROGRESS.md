# SEO Remediation Progress

## Sprint 1 — Sprint branch: `seo-remediation-2026-05-sprint-1` ✅ MERGED & DEPLOYED

### Critical
- [x] **C2 (item #1)** — Fixed double-slash canonicals on blog posts (`app/blog/[slug]/page.tsx`, switched to `new URL()` construction)
- [x] **C1 (item #3)** — Reconciled sitemap with robots.txt; removed 17 `/blog?category=...` entries from `app/sitemap.ts`
- [ ] C3 (item #4): Set proper Cache-Control on marketing/blog HTML — partial scope (Next-side only; IIS edge needs separate work)

### High
- [x] **item #9** — Promoted hero `<h2>` to `<h1>` on `/features` and `/faq`; added `demoteH1ToH2()` helper in blog detail template to demote any body `<h1>` to `<h2>` at render time
- [x] **item #10** — Converted `/faq` from client to server component with native `<details>` accordion; emits `FAQPage` JSON-LD matching on-page Q&A. Popups + CTA buttons extracted to `app/faq/faq-cta-widgets.tsx` client island. Search box dropped (only 6 FAQs)
- [x] **item #12** — Fixed swapped `operatingSystem`/`applicationCategory` on SoftwareApplication, normalized WebSite `@context` to `https://schema.org`, removed duplicate Product schema block (`app/page.tsx`)

### Medium
- [x] **item #21** — Added explicit allow rules for `Bingbot`, `Applebot-Extended`, `OAI-SearchBot`, `Diffbot`, `meta-externalagent` to both `app/robots.ts` and `public/robots.txt`
- [x] **item #22** — Switched layout preload from `/hero_image.png` to `/hero_image.webp` to match the homepage `<Image>` src; fixed `/enquiries.webp ` trailing-space typo
- [x] **item #25** — Added `augmentArticleDates()` helper to inject `datePublished`/`dateModified` into stored Article-like JSON-LD at render time; added visible "Last updated [date]" line in author box (only shows when >24h after publish)
- [x] **item #26** — Added `featuredImageUrl` to the sitemap blog query and emit `images: [absoluteUrl]` per route so Next.js generates the `<image:image>` extension

### Sprint 1 supporting work
- [x] **item #23** — Ran `seo-performance` and `seo-image-gen` subagents on 2026-05-11. Reports saved to `performance.md` and `images.md`. Surfaced items #30-#48 below.

---

## Sprint 2 — branch `seo-remediation-2026-05-sprint-2`

**Baseline captured 2026-05-12** (see `baseline-metrics.md`). Phase A in progress.

### Phase A — LCP fixes

- [x] **item #33 (LCP scope)** — 2026-05-12. Replaced raw `<img src="/blog.png">` on blog post + blog index with `<picture>` (AVIF + WebP `<source>` tags, PNG-derived `<img>` fallback). Generated `public/blog-{800,1600}.{avif,webp}` via sharp. 1.79 MB PNG → 41 KB AVIF (desktop) / 17 KB AVIF (mobile) — ~99% reduction; all variants under 200 KB target. Added `fetchPriority="high"`, `decoding="async"`, explicit `width`/`height` for CLS protection. Build passes (96 s compile, 477 pages). Native `<picture>` chosen over `<Image>` because Next image optimizer is still disabled (item #32); will revisit migration once #32 ships. **Deferred from #33:** raw `<img>` sites on homepage carousel, blog cards, testimonial avatars — not LCP elements, pair with #32.

### Critical
- [ ] **item #30**: Convert `/`, `/features`, `/plan` from `"use client"` to server shells with client islands (L) — single largest LCP lever
- [x] **item #31** — 2026-05-12. Removed the legacy `next/head` `<Head>` block on the homepage (lines 882-892) plus its now-unused `Head` import. Eliminated 3.2 MB of below-fold preloads + a 404 for `/InvoiceManagementImg.jpg`. Local Lighthouse delta: home TBT −1185 ms (−61%), home LCP −6.23 s. Reports in `lighthouse-reports/after-31/`.
- [ ] **item #32**: Enable Next.js image optimization (`images.unoptimized: false`) (M) — requires IIS validation
- [ ] **item #34**: Create `public/assets/og-default.jpg` + set `metadataBase` (S) — currently 404 on social unfurls

### High
- [ ] **item #35**: Move Google Maps JS out of `app/layout.tsx` to on-demand load (S)
- [ ] **item #36**: Fix GA4 double-load (S) — `next/script` + `lib/analytics.ts` both load gtag
- [ ] **item #37**: Replace `force-dynamic` with `revalidate` on `/blog` and `/blog/[slug]` (S) — add `revalidatePath()` in admin save
- [ ] **item #38**: Replace boilerplate alt text on `/features` (S) — 9 instances of `"HVAC system technology"`, hero `"About Us"`
- [ ] **item #39**: Critical-path JS/CSS bundle cleanup (S) — re-scoped 2026-05-12 from "asset cleanup" to bundle hygiene (unused imports, deferred non-critical scripts, dead CSS). Image-asset cleanup pulled out to **item #49**.
- [ ] **item #49**: Clean up oversized image assets in `public/` (S) — split from old #39. `FAQ_img.jpg` → WebP, delete unused heavy PNGs, delete duplicate `Duct Engineer.png`, convert/delete `daai*.gif`
- [ ] **item #40**: Add per-page `metadata.openGraph` blocks on `/features`, `/plan`, `/faq` (S)

### Medium → Sprint 3
- [ ] **item #41**: Replace decorative `motion/react` animations with CSS / wrap in `LazyMotion` (M); add `motion` + `embla-carousel-react` to `optimizePackageImports`
- [ ] **item #42**: Extend `<image:image>` sitemap coverage to marketing pages (S) — completes item #26
- [ ] **item #43**: Short-circuit `AuthLoadingWrapper` for public marketing routes (S)
- [ ] **item #44**: Move `ckeditor5/ckeditor5.css` import out of root layout (S)
- [ ] **item #45**: Fix `ImageWithFallback` to require dimensions / wrap `next/image` (S)
- [ ] **item #46**: Lazy-load and downscale Unsplash testimonial avatars (S) — interim until item #6 ships

### Low — Backlog
- [ ] **item #47**: Remove inline `style={{ width: 'auto', height: 'auto' }}` override on `app/page.tsx:410` (S)
- [ ] **item #48**: Drop redundant `loading="eager"` from homepage hero `<Image>` (S)

---

## Needs your decision (blocked / out of sprint scope)
- [ ] item #2: aggregateRating — remove from JSON-LD, or pursue real third-party reviews first?
- [ ] item #5: Replace "Super Admin" byline — who is the named author? bio page content?
- [ ] item #6: Replace Unsplash stock testimonial photos — need real photos or remove section
- [ ] item #7: About / Company section — legal entity, registered address, founders, US contact line
- [ ] item #8: Convert testimonials to case studies — pick 3 customers, get signed approvals
- [ ] item #13: ASHRAE/ACCA citations on technical posts — provide sources or approve drafting
- [ ] item #14: Organization schema — provide official fields (legal name, social profiles)
- [ ] item #16: Migrate to nonce-based CSP — multi-day, confirm scope
- [ ] item #18: IndexNow — generate key (or you provide one)
- [ ] item #19: /plan Product+Offer schema — confirm price/currency are accurate to publish
- [ ] item #20: `/blog?category=` strategy decision (a/b/c)
- [ ] item #24: Expand /faq Q&A library — provide list or approve drafting
- [ ] item #29: CRM-comparison post disclosure — need exact slug

## Needs infra access I don't have
- [ ] item #4 IIS edge: pass through Next's `Cache-Control` headers
- [ ] item #15 IIS edge: strip `Server: Microsoft-IIS/10.0`, remove `X-XSS-Protection`
- [ ] item #32 IIS validation: confirm `/_next/image` route passes through (separate from item #4)

## Off-site / non-code
- [x] item #23: ran `seo-performance` and `seo-image-gen` subagents — reports in `performance.md` and `images.md`
- [ ] item #28: Authority signals (G2, Capterra, ACHR News, YouTube, etc.) — ongoing

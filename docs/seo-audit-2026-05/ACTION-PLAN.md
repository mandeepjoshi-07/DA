# Action Plan — ductarchitect.com

**Audit date:** 2026-05-07 · **Health score:** 56/100

Items are ordered within each priority by **impact ÷ effort**. Effort: S (≤1 hr), M (1 day), L (multi-day or cross-functional).

---

## CRITICAL — Fix this week

### 1. Fix double-slash canonical bug on all blog posts · S
- Symptom: every `/blog/SLUG` page emits `<link rel="canonical" href="https://ductarchitect.com//blog/SLUG"/>`.
- Cause: `${siteUrl}/${pathname}` style concatenation where `pathname` already begins with `/`.
- Fix: `new URL(pathname, siteUrl).toString()`, or trim a leading slash before concat.
- Why now: the malformed URL also returns HTTP 200, so Google has two indexable variants with self-referential canonicals pointing at the broken one. Affects every existing post and every future post.

### 2. Remove `aggregateRating` from JSON-LD until verifiable · S
- Where: homepage `SoftwareApplication`, homepage `Product`, `/free-hvac-duct-size-calculator` `SoftwareApplication`.
- Risk if left: Google can strip rich-result eligibility automatically; structured-data manual actions are also documented for unverifiable review markup.
- Re-add only when the rating is sourced from a real third-party profile (Capterra, G2, Trustpilot, GetApp) — and link the widget on-page so the schema is substantiated by visible content.

### 3. Reconcile sitemap ↔ robots.txt · S
- Remove the 17 `/blog?category=...` URLs from `sitemap.xml`. They are filter views and are also blocked by `Disallow: /*?*`.
- Keep the `Disallow` rule (it correctly prevents thin-content indexing).
- Fix root cause in the sitemap generator so future regenerations don't reintroduce them.

### 4. Set sane `Cache-Control` on marketing/blog HTML · S/M
- Today: `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` on `/`, `/features`, `/plan`, `/blog`, `/faq`.
- Target: `Cache-Control: public, max-age=300, s-maxage=86400, stale-while-revalidate=604800`.
- Implementation in Next.js: `export const revalidate = 3600` on each public route segment, and configure IIS/edge to pass through `Cache-Control` headers from Next rather than overriding.
- Side effect: also fixes the inconsistency with the `changefreq=daily` declared in sitemap.

### 5. Replace "Super Admin" byline with named author + bio · M
- Every blog post is bylined "Super Admin"; one Article schema literally has `"author":{"name":""}`.
- Create one or two real author profiles (e.g., founder Rajesh Rolen + a credentialed HVAC contributor) with bio page, photo, LinkedIn, credentials.
- Re-emit Article JSON-LD with populated `author`, `datePublished`, `dateModified`, `headline`, `image`, `publisher.logo.url`.
- Backfill existing posts.

### 6. Replace stock-photo "team" and "customer" imagery · M
- Today: hero/team/testimonial imagery preloads from `images.unsplash.com` with query strings encoding `female`, `business`, `construction`, etc. — generic searches used as if they depicted specific people.
- Replace with real team photos OR clearly captioned illustrations OR remove the implication that they are team/customers.
- Most damaging on the homepage testimonial carousel and the "Trusted by 5,000+" block.

---

## HIGH — Fix within 2 weeks

### 7. Add a real Company / About page section · M
- Legal entity name, registered address, founders' names (matched to existing `AboutPage > Person` schema), photos, brief bios.
- Reconcile contact: today the only number is `+91 9251643282` (Indian mobile) but testimonials cite Phoenix/Dallas/Chicago/NY. Disclose the global structure or add a US business line.

### 8. Convert testimonials to verifiable case studies · M/L
- Each testimonial: company logo, linked website, named role, signed approval. Or remove.
- Pick 3 customers and produce 1-page case studies with measurable outcomes (jobs/month before vs after, hours saved, etc.).

### 9. Add H1 on `/features` and `/faq`; deduplicate H1s on blog posts · S
- 3 of 4 audited blog posts ship duplicate H1s.
- `/faq` and `/features` ship none.

### 10. Server-render the FAQ page · S/M
- `/faq` currently renders Q&A client-side and ships only one H3 in the SSR HTML.
- Render the full Q&A list on the server and emit a `FAQPage` JSON-LD that matches.
- Highest-ROI GEO fix per the GEO subagent.

### 11. Fix the empty Article JSON-LD on `/blog/hvac-load-calculation-software` · S
- Every field empty (`headline`, `image`, `datePublished`, `author`, `publisher.logo.url`).
- Likely a templating bug. Will recover when (5) is implemented; verify one post at a time.

### 12. Fix `SoftwareApplication.applicationCategory` and remove duplicate `Product` · S
- Set `applicationCategory: "BusinessApplication"` (and verify `operatingSystem` is correct for a SaaS — typically `"Web"` or omit).
- Remove the homepage `Product` block that duplicates the SaaS as a physical good.
- Normalize all `@context` entries to `https://schema.org`.

### 13. Add citations to technical blog posts · M
- Cite ASHRAE, ACCA Manual J/D/S, DOE energy data, AHRI standards.
- Especially `hvac-industry-trends-2026` — every market-size claim is currently unsourced.
- Disproportionate lift to both E-E-A-T and AI citation rates.

### 14. Add Organization schema sitewide + BreadcrumbList on inner pages · S
- Organization with `logo`, `sameAs` (LinkedIn, X, YouTube, G2, Capterra once created), `contactPoint`.
- BreadcrumbList: blog → category → post.

### 15. Add `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin` headers · S
- Strip the deprecated `X-XSS-Protection: 1; mode=block` header.
- Strip the `Server: Microsoft-IIS/10.0` header at the edge (and fix the duplicate `Server: WebServer` proxy misconfig).

---

## MEDIUM — Fix within a month

### 16. Migrate to nonce-based CSP · M
- Current CSP allows `'unsafe-inline'` and `'unsafe-eval'` in `script-src`. Move inline scripts to nonce-based.

### 17. Defer GTM and lazy-mount Razorpay · S
- Razorpay only needs to load on plan/checkout pages, not the homepage.
- Reduces INP risk on the homepage.

### 18. Implement IndexNow · S
- Static `/indexnow-{key}.txt` plus a post-publish webhook. Bing/Yandex/Naver/Seznam coverage for ~30 min of work.

### 19. Add `Product` + `Offer` variants on `/plan` · S
- Will produce price snippets in SERPs and make the page citable by AI engines for pricing questions.

### 20. Decide what to do about `/blog?category=...` URLs · M
- Three options:
  - (a) Remove entirely from sitemap (already in #3) and rely on tag/topic clusters.
  - (b) Convert to clean `/blog/category/SLUG` paths with unique titles, descriptions, intros — worth doing only if you commit to writing the per-category content.
  - (c) Consolidate the 17 near-duplicate categories down to ~5–8 canonical topic clusters before doing anything else.

### 21. Add explicit `Bingbot`, `Applebot-Extended`, `OAI-SearchBot`, `Diffbot`, `meta-externalagent` rules to robots.txt · S
- Currently relies on the global `User-agent: *` allow. Explicit allow rules are more visible and signal intent.

### 22. Fix LCP hint hygiene · S
- Pick `.webp` OR `.png` for `hero_image`, not both.
- Remove the trailing space in `</enquiries.webp >` preload value.
- Verify CSS sets `font-display: swap` on the preloaded WOFF2.

### 23. Run `seo-performance` and `seo-images` subagents · S
- Performance: get measured LCP / INP / CLS on mobile + desktop.
- Images: full alt-text and file-size audit (this audit only sampled).

### 24. Expand `/faq` page from 264 words to a real Q&A library · M
- Pull the most-searched HVAC software questions and answer them on-page.
- Re-emit FAQPage schema mirroring the on-page Q&As exactly.

### 25. Add `dateModified` to Article schema and a visible "Last updated" line on blog posts · S
- Both for E-E-A-T and AI freshness signals.

---

## LOW — Backlog

### 26. Add `<image:image>` extensions to sitemap entries · S
### 27. Plan a `sitemap-blog.xml` shard if blog grows past 5k URLs · L
### 28. Earn external authority signals · L (ongoing)
- G2 + Capterra + GetApp listings (also unlocks substantiated rating).
- Trade-press pitches: ACHR News, Contracting Business, HVAC.com.
- Reddit subject-matter participation in r/HVAC, r/hvacadvice (no spam — answer questions, link sparingly to relevant calculator/blog content).
- 6-10 short YouTube demo and comparison videos. (YouTube mentions correlate ~0.737 with AI citations per the GEO agent.)
- Wikipedia citations and a short company stub once 2-3 reliable third-party sources exist.
### 29. Add a transparent "How we test / How we review" disclosure on the CRM comparison post · S
- Required because the publisher is itself a competitor in the list.

---

## Sprint-2 additions (2026-05-11) — from `seo-performance` + `seo-image-gen` subagent reports

Items #30-#48 surfaced after Sprint 1 merged. Sourced from `docs/seo-audit-2026-05/performance.md` and `docs/seo-audit-2026-05/images.md`. Deduplicated against #1-29 and against each other.

### CRITICAL — Sprint 2

### 30. Convert `/`, `/features`, `/plan` from client components to server shells with client islands · L
- All three top-of-funnel pages start with `"use client"` (`app/page.tsx:1`, `app/features/page.tsx:1`, `app/plan/page.tsx:1`). Hero H1 and CTA are gated behind JS download + parse + hydrate.
- Single largest LCP lever on the site. Distinct from item #17 (defer GTM/Razorpay).

### 31. Remove the legacy `<Head>` preload block on the homepage · S
- `app/page.tsx:883-892` injects 7 `<link rel="preload">` via legacy `next/head` (ignored by App Router); preloads 6 below-fold JPGs at hero priority (~3.2 MB total) and one points at `/InvoiceManagementImg.jpg` which **does not exist** (actual file is `InvoiceManagementImg1.jpg`) — 404 on every homepage visit.

### 32. Enable Next.js image optimization (`images.unoptimized: false`) · M
- `next.config.mjs:13` disables the optimizer globally. The configured `deviceSizes`, `formats: ['image/webp','image/avif']`, `qualities` arrays are dead code. Every `<Image>` ships the raw asset to every viewport.
- Required for IIS validation: confirm `/_next/image?url=...&w=...&q=...` passes through unmodified.

### 33. Replace raw `<img>` LCP sites with `next/image` · M
- Covers: blog post hero (`app/blog/[slug]/page.tsx:241` — `<img src='/blog.png'>`, no width/height, LCP element for every post); blog index cards (`app/blog/page.tsx:300`); homepage feature carousel (`app/page.tsx:560`); homepage testimonial avatars (`app/page.tsx:636` via `ImageWithFallback`); blog post inline image (`app/blog/[slug]/page.tsx:313`).
- Both LCP and CLS regression. Pair with #32 for actual byte reduction.

### 34. Fix social-unfurl OG image: create `public/assets/og-default.jpg`, set `metadataBase` · S
- `og-default.jpg` is referenced in 4 places (`app/layout.tsx:29`, `app/blog/page.tsx:475`, `app/blog/[slug]/page.tsx:160,168`) but `public/assets/` directory doesn't exist — every social unfurl currently 404s.
- Also add `metadataBase: new URL('https://ductarchitect.com')` so relative URLs work in OG tags.

### HIGH — Sprint 2

### 35. Move Google Maps JS out of `app/layout.tsx` · S
- `app/layout.tsx:69-73` loads `maps.googleapis.com/maps/api/js` on every page (~85 KB main-thread parse) — but no public route renders a map. Move to on-demand load inside `components/ui/google-map-picker.tsx`.

### 36. Fix GA4 double-load · S
- `components/analytics/ga4-script.tsx:24` loads gtag via `next/script`, then `lib/analytics.ts:64-92` (called from `ga4-provider.tsx:51`) injects a SECOND `<script>` tag for the same URL. Library parses twice, `gtag('js', ...)` fires twice.

### 37. Replace `force-dynamic` with `revalidate` on `/blog` and `/blog/[slug]` · S
- `app/blog/page.tsx:17` and `app/blog/[slug]/page.tsx:12` set `force-dynamic`. Combined with item #4's `no-cache` headers, every Googlebot hit pays a full Prisma+MySQL round-trip. Add `revalidatePath()` in admin save handlers.

### 38. Replace boilerplate alt text on `/features` · S
- 9 below-fold `<Image>` instances share `alt="HVAC system technology"`; hero has `alt="About Us"` (wrong page). Fails WCAG SC 1.1.1 and treated as missing alt by Google Images.

### 39. Critical-path JS/CSS bundle cleanup · S
- Audit the main JS chunks loaded on `/`, `/features`, `/plan`, `/blog`, `/blog/[slug]`. Identify and remove imports that aren't used at runtime (dead code, unused exports, accidentally bundled admin-only modules).
- Defer non-critical scripts: anything not needed for first paint should use `<Script strategy="lazyOnload">` or `next/dynamic({ ssr: false })`.
- CSS: identify unused/unscoped global styles bleeding into the marketing bundle (e.g., admin-only utility classes).
- Measurable locally via Lighthouse (TBT, total transfer size, JS execution time).
- Distinct from #30 (server-component refactor) — #39 is about pruning what currently ships; #30 is about not building it client-side at all.

### 40. Add per-page `metadata.openGraph` blocks on `/features`, `/plan`, `/faq` · S
- None of these pages define OG metadata; they inherit the root (broken until #34 ships). Per-page social cards measurably improve CTR from social referrals.

### MEDIUM — Sprint 3

### 41. Replace decorative `motion/react` animations with CSS / wrap in `LazyMotion` · M
- `app/page.tsx` uses `motion.*` 41 times for purely decorative animations (Ken Burns, floating blobs, fade-ins). Ships ~32 KB always-on rAF code that hurts INP.
- Also add `motion` and `embla-carousel-react` to `optimizePackageImports` in `next.config.mjs`.

### 42. Extend `<image:image>` sitemap coverage to marketing pages · S
- Item #26 added image extensions for blog posts only. Add page heroes (`/hero_image.webp`, `/PremiumCalculator.webp`, `/pricing.jpg`, `/FAQ_img.jpg`, `/blog.png`) to the sitemap entries for `/`, `/features`, `/plan`, `/faq`, `/blog`.

### 43. Short-circuit `AuthLoadingWrapper` for public marketing routes · S
- `components/auth-loading-wrapper.tsx` renders `<GlobalLoading />` on every route when AuthContext is rehydrating from localStorage — including marketing pages. Visitors with stale tokens see a spinner instead of the hero.

### 44. Move `ckeditor5/ckeditor5.css` import out of root layout · S
- `app/layout.tsx:15` ships CKEditor CSS to every public page. Move into the editor route segment or dynamic-import alongside the editor component.

### 45. Fix `ImageWithFallback` to require dimensions / wrap `next/image` · S
- `components/ui/ImageWithFallback.tsx:7-29` renders raw `<img>` with no required `width`/`height` — causes layout shift on Unsplash avatars and any other consumer.

### 46. Lazy-load and downscale Unsplash testimonial avatars · S
- Interim fix until item #6 ships. Append `&w=128&q=70` to the six Unsplash URLs at `app/page.tsx:59,68,77,86,95,104` and `app/plan/page.tsx:312–357`; add `loading="lazy" decoding="async" width={64} height={64}`. Stops shipping 1080-px JPGs into 64-px circles.

### LOW — Backlog (continued)

### 47. Remove inline `style={{ width: 'auto', height: 'auto' }}` override on heat-load section · S
- `app/page.tsx:410` cancels the intrinsic-dimension CLS protection of `next/image`. Drop the inline style; rely on `width={600} height={500}` + `w-full h-[500px] object-cover` for visual sizing.

### 48. Drop redundant `loading="eager"` from homepage hero `<Image>` · S
- `app/page.tsx:133` — `priority` already implies eager loading. Next logs a console warning. Cosmetic.

---

## Suggested execution order

**Sprint 1 (shipped 2026-05-09):** items 1, 3, 9, 10, 12, 21, 22, 25, 26.
**Sprint 2:** items 31, 33, 34, 35, 36, 37, 38, 39, 40 (quick wins, no content input needed) + 32 (image-optimizer flip — needs IIS validation). Defer 30 to Sprint 3 (multi-day refactor).
**Sprint 3:** items 30, 41 (larger refactors), 43, 44, 45, 46 + content-blocked items 5, 6, 7 if input arrives.
**Ongoing:** items 28 (authority signals), 13 (citations) — compound over time.

---

## Item added 2026-05-12 (split from re-scoped #39)

### 49. Clean up oversized image assets in `public/` · S
- Replace `FAQ_img.jpg` (598 KB JPG on `/faq`) with WebP variant.
- Delete heavy unused PNGs once references are gone: `HeatLoadCalculations.png` (10 MB; `.webp` sibling exists), `ModernContractors.png` (4 MB), `Gift.png` (1.96 MB), `daai_action.png` (1.67 MB), and `blog.png` (1.79 MB — superseded by `blog-{800,1600}.{avif,webp}` per item #33).
- Delete the duplicate `Duct Engineer.png` (space in filename, identical bytes to `DuctEngineer.png`).
- Convert `daai.gif` (5.3 MB) and `daai_thinking.gif` (8.2 MB) to MP4/WebM, OR delete if unused.
- Was originally folded into the wrong-scope #39; pulled out as its own item to keep the bundle/JS cleanup focus on #39.

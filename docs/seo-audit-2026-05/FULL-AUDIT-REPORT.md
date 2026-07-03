# Full SEO Audit — ductarchitect.com

**Audit date:** 2026-05-07
**Site type detected:** SaaS (HVAC project-management software for contractors)
**Stack:** Next.js (App Router) on Microsoft-IIS/10.0 reverse proxy
**Crawl scope:** robots.txt, sitemap.xml (39 URLs), llms.txt, 11 sampled pages
**Subagents run:** seo-technical, seo-content, seo-schema, seo-sitemap, seo-geo
*(seo-local skipped — not a local-service business; seo-performance/seo-visual skipped — Playwright not configured in this run)*

---

## Executive Summary

### SEO Health Score: **56 / 100** (Needs Significant Work)

| Category | Weight | Score | Weighted |
|---|---:|---:|---:|
| Technical SEO | 22% | 72 | 15.8 |
| Content Quality / E-E-A-T | 23% | 38 | 8.7 |
| On-Page SEO | 20% | 55 | 11.0 |
| Schema / Structured Data | 10% | 50 | 5.0 |
| Performance (CWV) — *estimated* | 10% | 58 | 5.8 |
| AI Search Readiness | 10% | 68 | 6.8 |
| Images | 5% | 60 | 3.0 |
| **Total** | **100%** | | **56** |

> Performance score is estimated from cache-policy and resource hints; an in-browser Lighthouse run is required to confirm. Run `seo-performance` separately when Playwright is available.

The site has a strong technical foundation (HTTPS + HSTS preload, valid sitemap, four JSON-LD blocks, full SSR, AI crawler allow-list, llms.txt present) but is held back by **trust-layer defects** that will gate both organic and AI-engine performance regardless of how much content is added: an unverifiable 4.7/586 rating in schema, stock-photo "team" imagery, "Super Admin" blog authorship, and a NAP mismatch between US-centric testimonials and the only contact number on the site (+91 mobile). On the technical side, three crawl/index defects deserve immediate attention.

### Top 5 Critical Issues

1. **Double-slash canonicals on every blog post** — every detail page emits `<link rel="canonical" href="https://ductarchitect.com//blog/SLUG"/>`. The malformed URL resolves with HTTP 200, so Google sees two indexable URLs with self-referential canonicals pointing to the bad variant. **Single most damaging on-site bug.**
2. **Sitemap ↔ robots.txt conflict on 17 of 39 URLs (43.6%)** — `Disallow: /*?*` blocks every `/blog?category=...` URL in the sitemap. Will surface as "Submitted URL blocked by robots.txt" errors in GSC.
3. **Aggregate rating likely fabricated** — `4.7 / 586 reviews` declared in `SoftwareApplication` and `Product` JSON-LD on the homepage and calculator page with **zero on-page substantiation** (no Capterra/G2/Trustpilot widget, link, or breakdown). High risk of structured-data manual action; Google may strip rich-result eligibility on its own.
4. **`Cache-Control: private, no-cache, no-store, must-revalidate` on static marketing HTML** — homepage, /features, /plan, /blog, /faq. Defeats CDN caching and burns crawl budget against the IIS origin. Inconsistent with `changefreq=daily` claim in sitemap.
5. **E-E-A-T trust deficit** — all blog posts bylined "Super Admin" (one Article schema literally has `"author":{"name":""}`), Unsplash stock photos used as team/customer imagery, no named founders despite an `AboutPage > Person` schema, no physical address, US-named testimonials paired with an Indian +91 mobile contact.

### Top 5 Quick Wins

1. **Fix the canonical URL constructor** — one-line template change; recovers indexation on all 10 blog posts and every future post.
2. **Strip the 17 `?category=...` URLs from the sitemap** — keep `Disallow: /*?*`. These are filter views, not unique content.
3. **Remove `aggregateRating` from schema** until a real third-party review profile can be linked. Removes the manual-action risk in minutes.
4. **Replace "Super Admin"** with a named author (e.g., "Rajesh Rolen, Founder") with bio, photo, LinkedIn — and re-emit blog Article schema with proper `author`, `datePublished`, `dateModified`.
5. **Set `Cache-Control: public, max-age=300, s-maxage=86400, stale-while-revalidate=604800`** on marketing/blog HTML routes via Next.js `revalidate` config.

---

## Technical SEO — Score 72/100

Full report: `technical.md`

### Critical
- **C1.** robots.txt blocks 17/39 sitemap URLs (`/*?*` rule vs `?category=` URLs). Spot-checked URLs return HTTP 200 with `content-length: 0` (soft-404 pattern).
- **C2.** Double-slash canonicals (`//blog/SLUG`) on every blog post. Likely a `${siteUrl}/${pathname}` concatenation bug — fix with `new URL(pathname, siteUrl).toString()`.
- **C3.** `no-cache, no-store` on every static page.

### High
- **H1.** Orphan `/hvac-tools` route — linked from homepage, missing from sitemap.
- **H2.** `Server: Microsoft-IIS/10.0` discloses stack; duplicate `Server` headers (`WebServer` also present) suggest proxy misconfig.
- **H3.** Missing `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `Cross-Origin-Embedder-Policy`. Deprecated `X-XSS-Protection` still present (remove). CSP uses `'unsafe-inline'` and `'unsafe-eval'` — migrate to nonce-based CSP.
- **H4.** INP risk — heavy `_next/static/chunks/*.js`, Razorpay + GTM + GA on main thread; defer GTM and lazy-mount Razorpay until checkout intent.

### Medium
- **M1.** LCP hint duplication — both `hero_image.webp` and `hero_image.png` referenced; trailing space in `</enquiries.webp >` preload value.
- **M2.** Verify `font-display: swap` on preloaded WOFF2 to avoid CLS.
- **M3.** Sitemap missing `<image:image>` extensions; no `sitemap-blog.xml` for future scaling.
- **M4.** **IndexNow not implemented** — high-ROI add (Bing/Yandex/Naver/Seznam) for one static key file plus a post-publish webhook.

### Pass
HTTPS + HSTS preload, www→apex 308, trailing-slash 308 normalization, case-sensitive 404, viewport meta, top-level canonicals correct, 4 JSON-LD blocks present, SSR rendering visible without JS, X-Frame-Options DENY, X-Content-Type-Options nosniff, strong CSP (with caveats), Referrer-Policy, Permissions-Policy.

---

## Content Quality / E-E-A-T — Score 38/100

Full report: `content.md`. **E-E-A-T composite: 28/100 (Low). AI citation readiness: 42/100.**

This is the binding constraint on the site's organic and AI-engine performance. Word counts and topical coverage are adequate; trust signals are not.

### Page inventory

| URL | Words | H1 | Author | Issue |
|---|---:|---|---|---|
| / | 1,291 | 1 | — | stock-photo testimonials |
| /features | 712 | **0** | — | missing H1; thin for commercial intent |
| /about | 890 | 1 | — | references "founders" but doesn't name them |
| /plan | 920 | 1 | — | no schema for tiered pricing |
| /blog | 986 | 1 | — | only 10 posts visible |
| /faq | **264** | **0** | — | missing H1; thin; FAQ rendered client-side (see GEO) |
| /free-hvac-duct-size-calculator | 836 | 1 | — | uses deprecated HowTo schema |
| /blog/hvac-load-calculation-software | 1,877 | 2 (dup) | "Super Admin" | empty Article schema fields |
| /blog/components-of-an-hvac-system… | 1,504 | 2 (dup) | "Super Admin" | no Article schema |
| /blog/hvac-industry-trends-2026 | 1,499 | 1 | "Super Admin" | unsourced market claims |
| /blog/best-crm-for-home-services… | 1,575 | 2 (dup) | "Super Admin" | self-promotional framing in "neutral" review |

### E-E-A-T breakdown

- **Experience (1/20)** — no in-context product UI screenshots, no case studies, no founder narrative, no contractor logos.
- **Expertise (8/25)** — content vocabulary is correct (Manual J, VRF/VRV, BTU) but no credentialed authors, no proprietary diagrams or worked examples, all posts bylined "Super Admin".
- **Authoritativeness (4/25)** — no external citations (ASHRAE/ACCA/DOE/AHRI), no press mentions, no awards, no third-party review profiles linked.
- **Trustworthiness (6/30)** — fabricated-looking ratings, stock-photo team, US-named testimonials with Indian-mobile-only contact, no physical address, generic boilerplate ("revolutionizing how professionals…", "trusted by 5,000+ HVAC contractors worldwide") repeated verbatim across pages.

### AI-generated content markers (per Sept 2025 QRG)
Generic phrasing across pages, identical boilerplate, no first-hand signals, factual claims without sources, default CMS author byline, empty schema author name. Combined profile is consistent with "Low" QRG quality on YMYL-adjacent commercial intent.

---

## On-Page SEO — Score 55/100

### Pass
- Titles concise and keyword-relevant (e.g., "AI-Powered HVAC Project Management Software | Duct Architect").
- Meta descriptions present, ≤160 chars, action-oriented.
- Canonical, OG, Twitter card all present on top-level pages.
- Internal linking: 27 unique internal links from homepage; broad section coverage.

### Fail / Fix
- **Missing H1** on `/features` and `/faq` (single biggest on-page defect after canonicals).
- **Duplicate H1** on 3 of 4 audited blog posts.
- **Twitter card description** on the homepage is a different sentence than the meta description — choose one canonical messaging.
- **`/faq` is only 264 words** — too thin for a primary FAQ landing.
- **/plan has no schema** despite tiered pricing — major gap for SaaS comparison snippets.
- **Self-canonical bug on blog posts** (see C2 above).

---

## Schema / Structured Data — Score 50/100

Full report: `schema.md`. The homepage has 4 JSON-LD blocks (SoftwareApplication, WebSite, Product, FAQPage); the blog index has none; one blog post emits a fully empty Article block.

### A — Errors (fix immediately)

- **A1.** Homepage `SoftwareApplication.applicationCategory` is set to a URL string (`"https://schema.org/SoftwareApplication"`) — invalid. Must be an enum like `"BusinessApplication"`. **Worse:** `operatingSystem` and `applicationCategory` appear swapped (`operatingSystem: "BusinessApplication"`).
- **A2.** `/blog/hvac-load-calculation-software` Article schema has every field empty — `headline: ""`, `image: ""`, `datePublished: ""`, `author.name: ""`, `publisher.logo.url: ""`. Templating bug; poisons rich-result eligibility.
- **A3.** Mixed `http://` and `https://` schema.org `@context` across blocks on the same page.

### B — Warnings

- **B1.** Same product marked up as both `SoftwareApplication` and `Product` with identical 4.7/586. SaaS should use only `SoftwareApplication`.
- **B2.** 586 reviewCount with one visible testimonial → self-serving review markup risk per Google policy (top of report — already flagged C5).
- **B3.** `WebSite.name` is the SEO title, not the brand. Swap with `alternateName`.
- **B4.** Calculator page uses `HowTo`. Google removed HowTo rich results in September 2023. Remove.
- **B5.** Homepage FAQPage is fine to keep (questions verifiably visible) but no rich result since FAQ restriction August 2023; still useful for AI/LLM citation.
- **B6.** `/plan` has zero structured data despite tiered pricing.

### C — Recommended additions

- **C1.** Sitewide `Organization` (with `logo`, `sameAs`, `contactPoint`).
- **C2.** `BreadcrumbList` on inner pages.
- **C3.** `Product` + `Offer` variants on `/plan`.
- **C4.** Properly populated `Article` schema on every blog post.
- **C5.** `ItemList` on the blog index (`/blog`).

---

## Sitemap — Quality issues

Full report: `sitemap.md`. URL list at `sitemap_urls.txt`.

- **17 of 39 URLs (`/blog?category=...`)** are blocked by robots — remove.
- **29 of 39 URLs share an identical lastmod** (`2026-05-01T13:13:40.407Z` × 21 + `.408Z` × 8). Google discounts identical lastmod across unrelated pages. Drive lastmod from real content edits, not regeneration time.
- **Only 10 actual blog posts** — confirmed against the CMS API (`/api/blogs` reports total 10). This is a content-volume issue, not a sitemap omission.
- **No sitemap index** (`sitemap_index.xml` 404). Fine at current scale; plan for one if blog crosses ~5k URLs.
- **Category overlap** — the 17 categories include extreme near-duplicates ("how to start a heating and air conditioning company" vs "how to start an hvac business" vs "starting an hvac business"). If category pages are eventually built as static routes, consolidate to ~5–8 canonical clusters.

---

## Performance (estimated)

A formal Lighthouse run was not performed; the following risk signals come from headers and resource hints:

- `Cache-Control: no-cache, no-store` defeats CDN caching → repeated origin hits → slower TTFB at edge.
- `'unsafe-eval'` in CSP + main-thread Razorpay/GTM/GA → INP risk on mid-tier mobile (Google threshold: <200 ms is "good").
- LCP candidate clearly hinted (`/hero_image.webp`) but a `.png` duplicate is referenced; one preload value contains a stray trailing space.
- Multiple Unsplash hot-link images on home and pricing pages — third-party origin = no control over caching/availability and adds DNS resolution + TLS handshake to LCP path.

Run `seo-performance` separately for measured LCP / INP / CLS.

---

## AI Search Readiness — Score 68/100

Full report: `geo.md`.

### Strengths

- robots.txt explicitly allows GPTBot, ChatGPT-User, Google-Extended, CCBot, ClaudeBot, PerplexityBot, Amazonbot.
- **`/llms.txt` present and well-formed (7.7 KB)** — above-average for HVAC SaaS.
- Next.js SSR delivers full content to non-JS crawlers.
- Rich schema coverage (SoftwareApplication, Product, FAQPage, Organization, Article, AggregateRating, Review).
- Homepage FAQ block has 5 SSR'd Q&As at 120-180 words each — squarely in the LLM citation sweet spot.

### Critical bugs

1. **`/faq` is broken for crawlers** — only one H3 in SSR HTML, no FAQPage schema, Q&A rendered client-side. Single highest-ROI GEO fix.
2. **Empty `author.name`** on blog Article schema (worse than no author).
3. **`Disallow: /*?*` blocks the very `/blog?category=...` URLs llms.txt advertises** — self-conflict.
4. **`aggregateRating: 4.7/586` has no third-party `sameAs`** — Perplexity / Bing Copilot increasingly cross-check.

### Crawler gaps to add to robots.txt

`OAI-SearchBot`, `Applebot-Extended`, `Bingbot` (explicit), `Diffbot`, `meta-externalagent`. Decide on `Bytespider` / `cohere-ai` / `anthropic-ai` (legacy training UA).

### Brand / authority gap vs ServiceTitan / Housecall Pro / Jobber / FieldEdge

Near-zero footprint on YouTube, Reddit, Wikipedia. (YouTube mentions correlate ~0.737 with AI citations — the dominant gap.) No G2/Capterra listing, no trade-press mentions (ACHR News, Contracting Business), no named customer logos, no case studies.

### Platform-specific scores (from GEO agent)
Google AIO 70 · ChatGPT 65 · Perplexity 60 · Bing Copilot 72 · Claude 68

---

## Images — Score 60/100

- Technical implementation OK — Next.js Image with `.webp`, preloaded LCP image, `Link: rel=preload` hints emitted.
- **Stock-photo authenticity issue.** Hero/team/testimonial imagery preloads from `images.unsplash.com` with query strings literally encoding `female`, `business`, `construction`, `mature%20business`, `professional` — generic Unsplash searches used as if they were specific people. 15 references on homepage; pricing page reuses the same set.
- Detailed alt-text and file-size audit not run — recommend running `seo-images` for full coverage.

---

## Files

- `FULL-AUDIT-REPORT.md` (this file)
- `ACTION-PLAN.md` — prioritized fix list
- `technical.md` · `content.md` · `schema.md` · `sitemap.md` · `geo.md` — subagent reports
- `home.html`, `blog.html`, `faq.html`, `about.html`, `plan.html`, `calculator.html`, `blog2.html`, `robots.txt`, `sitemap.xml`, `sitemap_urls.txt`, `llms.txt`, `home_jsonld.txt` — raw artifacts

# Technical SEO Audit — ductarchitect.com

Date: 2026-05-07
Stack: Next.js (App Router) on Microsoft-IIS/10.0 reverse proxy
Technical Score: **72 / 100**

## Executive Summary

The site has a strong security baseline and consistent meta/canonical signals on top-level pages, but ships **three crawl/indexation defects** that materially reduce indexed coverage and waste crawl budget: a robots.txt vs sitemap conflict on 17 URLs, malformed double-slash canonicals on every blog post, and `Cache-Control: no-cache, no-store` applied to fully static marketing pages.

---

## CRITICAL Issues

### C1. robots.txt blocks 17 of 39 sitemap URLs (43.6% conflict)
- `Disallow: /*?*` matches every `?category=...` URL in the sitemap.
- Sitemap contains **39 `<loc>` entries**; **17** are `https://ductarchitect.com/blog?category=...`. (Note: user-supplied count of 27 is incorrect; actual = 17.)
- Google Search Console will report these as "Submitted URL blocked by robots.txt" errors. Bing/Yandex behave similarly.
- Spot-checked `https://ductarchitect.com/blog?category=load%20calculation` returns `HTTP/2 200` with `content-length: 0` (empty Next.js streaming response when crawled), so even if unblocked these pages would be **soft-404 / thin-content**.
- **Fix (pick one):**
  1. Remove the 17 query-string URLs from sitemap.xml and rely on internal links + canonical-to-`/blog` (recommended — these are filter views, not unique content).
  2. Convert category filters to clean paths (`/blog/category/load-calculation`) with unique titles, descriptions, and rendered content; then keep them in the sitemap.

### C2. Malformed canonicals on every blog post (double slash)
- All 10 blog detail URLs emit `<link rel="canonical" href="https://ductarchitect.com//blog/SLUG"/>` — note the `//` after the host.
- Verified: `https://ductarchitect.com//blog/hvac-industry-trends-2026` resolves with HTTP 200 (Next.js does not normalize the path), so Google sees **two indexable URLs with self-referential canonicals** pointing to the malformed variant. This dilutes link equity and is the single most damaging bug on the site.
- **Fix:** in the blog post template, change canonical construction from `${siteUrl}/${pathname}` to `new URL(pathname, siteUrl).toString()` or remove a leading `/` before concatenation. Affects 10 sitemap URLs today and every future post.

### C3. `Cache-Control: no-cache, no-store, must-revalidate` on static pages
- Homepage, `/features`, `/plan`, `/blog`, `/faq` all return `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`.
- Defeats CDN caching and forces Googlebot to re-fetch from origin every visit, wasting crawl budget on a Microsoft-IIS origin.
- **Fix:** in Next.js, set route segment config `export const revalidate = 3600` (or longer) for marketing/blog routes, and configure IIS/middleware to emit `Cache-Control: public, max-age=300, s-maxage=86400, stale-while-revalidate=604800` for HTML.

---

## HIGH-Priority Issues

### H1. Orphan/missing route `/hvac-tools`
- Homepage links to `/hvac-tools` (returns HTTP 200) but the URL is **not in sitemap.xml**. Either add it to the sitemap or remove the internal link.

### H2. Server fingerprinting via `Server: Microsoft-IIS/10.0`
- `x-aspnet-version` and `x-aspnetmvc-version` are correctly emptied, but the `Server` header still discloses IIS 10. Two `Server` headers are returned (`Microsoft-IIS/10.0` and `WebServer`) — likely a misconfigured proxy chain. Strip the IIS header at the edge.

### H3. Missing modern isolation headers (OWASP gaps)
Existing: HSTS preload, X-Frame-Options DENY, X-Content-Type-Options nosniff, strong CSP, Referrer-Policy, Permissions-Policy. **Missing:**
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin` (or `same-site`)
- `Cross-Origin-Embedder-Policy: credentialless` (only if no third-party iframes break — Razorpay/YouTube embeds may force `unsafe-none`).
- Note: `X-XSS-Protection: 1; mode=block` is present but has been **deprecated** by all major browsers — remove it; CSP supersedes it.
- CSP uses `'unsafe-inline'` and `'unsafe-eval'` on `script-src`. Migrate to nonce-based CSP for stronger XSS posture.

### H4. INP risk from heavy client-side JS
- Homepage preloads multiple chunks (`/_next/static/chunks/*.js`) and the page has 4 JSON-LD blocks plus Razorpay/GTM/GA. With `'unsafe-eval'` and analytics on the main thread, **INP** (good <200 ms) is at risk on mid-tier mobile. Defer GTM, lazy-mount Razorpay until checkout intent.

---

## MEDIUM Issues

### M1. LCP candidates not optimally hinted
- `Link: rel=preload` correctly preloads `/hero_image.webp`, but a `.png` version (`/hero_image.png`) is also linked in HTML — pick one. Note one preload value `</enquiries.webp >` has a stray trailing space inside the URL — verify it parses.

### M2. CLS risk from preloaded fonts and hero images
- Preloaded WOFF2 lacks `font-display: swap` confirmation; verify CSS sets `font-display: optional` or `swap` to avoid layout shift.

### M3. Sitemap hygiene
- No `<lastmod>` confirmation per-URL (not inspected here — verify), no `<image:image>` extensions for blog posts, no separate `sitemap-blog.xml` for scaling beyond ~50k URLs.

### M4. IndexNow not implemented
- No `/<key>.txt` IndexNow key file detected. Adding IndexNow gives near-instant submission to Bing, Yandex, Naver, Seznam — high ROI on a low-effort change.

---

## Pass/Fail Matrix

| Check | Status | Notes |
|---|---|---|
| robots.txt reachable | PASS | clean structure, AI crawlers explicitly allowed |
| robots.txt vs sitemap consistency | **FAIL** | 17/39 URLs disallowed (C1) |
| sitemap.xml reachable & valid | PASS | 39 URLs, well-formed |
| Meta robots on top pages | PASS | `index, follow, max-image-preview:large` |
| Canonical tags (top-level pages) | PASS | self-referential, correct |
| Canonical tags (blog posts) | **FAIL** | double-slash bug (C2) |
| HTTPS + HSTS preload | PASS | `max-age=31536000; includeSubDomains; preload` |
| OWASP secure headers | PARTIAL | missing COOP/COEP/CORP (H3) |
| www → apex redirect | PASS | `308` to `https://ductarchitect.com` |
| Trailing-slash normalization | PASS | `/features/` → 308 → `/features` |
| Case sensitivity | PASS | `/Features` returns 404 |
| Viewport meta | PASS | `width=device-width, initial-scale=1` |
| Mobile-friendly markup | PASS | responsive, touch-friendly nav |
| Cache-Control on static HTML | **FAIL** | `no-store` everywhere (C3) |
| Server header hygiene | FAIL | discloses IIS 10 (H2) |
| Structured data | PASS | 4 JSON-LD blocks: SoftwareApplication, Product, FAQPage, WebSite, AggregateRating, Review — valid types for a SaaS landing page |
| JS rendering | PASS | SSR/streaming HTML present; content visible without JS execution |
| IndexNow | FAIL | not implemented (M4) |
| Internal linking | PASS | 27 unique internal links from homepage; broad section coverage |

---

## Prioritized Action Plan

1. **Fix double-slash canonicals** (C2) — one-line template fix, recovers indexation on all blog posts.
2. **Reconcile robots.txt vs sitemap** (C1) — remove 17 query-string URLs from sitemap; keep `Disallow: /*?*`.
3. **Set proper Cache-Control** on marketing/blog HTML (C3).
4. Add missing `/hvac-tools` to sitemap or remove the homepage link (H1).
5. Strip `Server` header at the edge; remove deprecated `X-XSS-Protection` (H2/H3).
6. Add COOP / CORP headers; plan nonce-based CSP migration (H3).
7. Implement IndexNow (M4) — one static key file plus a post-publish webhook.

# Performance Audit — ductarchitect.com

Date: 2026-05-11
Scope: Live production site (`https://ductarchitect.com`)
Pages audited: `/`, `/features`, `/plan`, `/faq`, `/blog`, one blog post (`/blog/hvac-industry-trends-2026`)
Audited as supplement to action plan items #1-29 (Sprint 1 partially merged — see `PROGRESS.md`)

---

## 0. Measurement caveat

This audit was run in an environment where outbound HTTP to `ductarchitect.com`, `pagespeed.googleapis.com`, and `cruxvis.withgoogle.com` is **not available**. As a result there are **no field-measured LCP/INP/CLS numbers in this report**.

The findings below are derived from a static analysis of the deployed source tree (`app/`, `components/`, `lib/`, `public/`, `next.config.mjs`) plus the technical-SEO field observations already recorded in `technical.md` (Cache-Control, preload tags, security headers, etc.).

To get field data, run **one** of these from a network-enabled environment and re-attach the numbers to this report:

```bash
# Mobile + Desktop PageSpeed Insights (CrUX + Lighthouse 13 lab)
for u in / /features /plan /faq /blog /blog/hvac-industry-trends-2026; do
  for s in mobile desktop; do
    curl -s "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://ductarchitect.com${u}&strategy=${s}&category=PERFORMANCE&key=$PSI_KEY" \
      > "psi-${s}-$(echo $u | tr '/' '_').json"
  done
done

# CrUX API (real-user p75)
curl -s -H "Content-Type: application/json" \
  -d '{"origin":"https://ductarchitect.com","formFactor":"PHONE"}' \
  "https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=$CRUX_KEY"
```

The table below is structured so the parent agent can drop in measured numbers when available; everything else in this report stands on the static-analysis evidence cited inline.

---

## 1. Executive summary

The site has six concrete patterns that will systematically pull LCP / INP / CLS below "good" on mid-tier mobile:

1. The three highest-traffic marketing pages (`/`, `/features`, `/plan`) are declared `"use client"` at the top of the file (`app/page.tsx:1`, `app/features/page.tsx:1`, `app/plan/page.tsx:1`). They cannot stream from the server, every interactive widget on the page is included in the initial JS bundle, and the entire hero/H1 is gated behind hydration on mobile.
2. `app/page.tsx:883-892` injects seven `<link rel="preload" as="image">` tags via the legacy `next/head` import — which is largely ignored in the App Router. Even when honored, these preloads compete with the actual LCP image, point at below-the-fold JPGs totaling ~3.2 MB, and one of them (`/InvoiceManagementImg.jpg`) is a 404 because the file on disk is `InvoiceManagementImg1.jpg`.
3. `next.config.mjs:13` sets `images.unoptimized: true`. The carefully configured `deviceSizes`, `imageSizes`, `formats: ['image/webp','image/avif']`, and `qualities` arrays below it have **no effect** — Next.js ships the raw asset to every viewport. On a phone, the homepage delivers the full 1920×1080 hero plus full-resolution `/blog.png` (1.79 MB) and several 4-10 MB PNGs (`HeatLoadCalculations.png` = 10.1 MB, `ModernContractors.png` = 4.2 MB, `DuctEngineer.png` = 4.0 MB) wherever they are referenced.
4. `app/layout.tsx:69-73` loads the Google Maps JavaScript API on every page via a sync `<script async defer>` in `<head>` — including all marketing routes where no map ever renders. Maps API is ~80-120 KB transferred and parses on the main thread.
5. GA4 is loaded twice. `components/analytics/ga4-script.tsx` injects `googletagmanager.com/gtag/js` via `next/script` with `strategy="afterInteractive"`, and `components/analytics/ga4-provider.tsx:51-55` then calls `initializeGA4()` from `lib/analytics.ts:64-75` which appends *another* `<script src="googletagmanager.com/gtag/js?id=...">` to the head. Two network requests, two parses, two `gtag('js', new Date())` calls.
6. The blog post hero uses a raw `<img>` element (`app/blog/[slug]/page.tsx:241-245`) with no `width`/`height`/`fill`/`sizes` — pointing at `/blog.png` (1.79 MB PNG). This is the LCP element for every blog post, and the absent dimensions also create CLS as the hero re-flows when the image arrives.

If only the network-blocking items above are fixed (1, 2, 4, 5, 6 plus action-plan items #17 and #22) — without enabling Next image optimization — mobile LCP on the homepage should improve by 1.0-1.8 s and INP on `/plan` by ~50-100 ms. Enabling Next image optimization (item 3) is what brings sub-2.5 s LCP onto mid-tier 4G consistently.

### 1a. Field-measured numbers (PLACEHOLDER — fill in after PSI run)

| Page | Device | LCP | INP | CLS | TTFB | FCP |
|---|---|---|---|---|---|---|
| `/` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/` | Desktop | TBD | TBD | TBD | TBD | TBD |
| `/features` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/features` | Desktop | TBD | TBD | TBD | TBD | TBD |
| `/plan` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/plan` | Desktop | TBD | TBD | TBD | TBD | TBD |
| `/faq` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/faq` | Desktop | TBD | TBD | TBD | TBD | TBD |
| `/blog` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/blog` | Desktop | TBD | TBD | TBD | TBD | TBD |
| `/blog/hvac-industry-trends-2026` | Mobile | TBD | TBD | TBD | TBD | TBD |
| `/blog/hvac-industry-trends-2026` | Desktop | TBD | TBD | TBD | TBD | TBD |

Couldn't measure: no outbound network to `pagespeed.googleapis.com` or `chromeuxreport.googleapis.com` from this environment.

---

## 2. Pass / fail matrix (static-analysis predictions)

These are forecasts based on the code paths and asset weights documented in section 4. Replace with measured pass/fail once PSI runs.

| Page | LCP target ≤2.5 s (mobile p75) | INP ≤200 ms | CLS ≤0.1 |
|---|---|---|---|
| `/` | Predicted FAIL (large JS bundle + Maps API + 7 preload contention + Cache-Control no-cache) | Borderline FAIL (motion/react × 41 + Razorpay + GA4 × 2 on a `"use client"` 1027-line file) | Predicted FAIL (raw `<img>` testimonial avatars from Unsplash via `ImageWithFallback`, no width/height) |
| `/features` | Predicted FAIL (`"use client"`, `ImageWithFallback` for raw `<img>` heroes, opens a `setTimeout` popup at 2 s — interaction shifts) | Borderline PASS (less motion than `/`) | Predicted FAIL (`InterestPopup` shows at +2 s without reserved space) |
| `/plan` | Predicted FAIL (`"use client"`, ImageWithFallback, 1113-line client component, plan grid renders client-side after auth check) | Borderline FAIL (Razorpay loaded by `RazorpayProvider` even though Razorpay isn't used until checkout intent — covered by action item #17) | Borderline PASS |
| `/faq` | Borderline (server-rendered after Sprint 1 item #10, but `/FAQ_img.jpg` LCP image is 598 KB raw JPG — no responsive variants because `unoptimized: true`) | PASS (native `<details>`) | PASS (`<Image>` with width/height on the FAQ hero) |
| `/blog` | Predicted FAIL (`/blog.png` = 1.79 MB raw PNG as LCP, plus `Cache-Control: no-cache` and `force-dynamic`) | PASS (server-rendered list) | PASS for hero (Next `<Image>` with `fill` + `sizes`); risk on the card grid only if list items lack reserved aspect ratio |
| `/blog/[slug]` | Predicted FAIL (raw `<img src="/blog.png">` with no width/height, plus DB query gated `force-dynamic` and `no-cache`) | PASS | Predicted FAIL (raw `<img>` LCP element has no intrinsic size) |

---

## 3. Findings

### CRITICAL

**C-P1. Three marketing pages are `"use client"` end-to-end** · Effort **L**
- Where: `app/page.tsx:1`, `app/features/page.tsx:1`, `app/plan/page.tsx:1`. Combined ~2,710 LOC, all shipped to the browser.
- Evidence: each file's first line is `"use client"`; `app/page.tsx` imports `motion/react` (used 41 times for decorative animations), embla `Carousel*`, and the full `lucide-react` icon set. The hero copy, H1, CTAs, and `<Image src="/hero_image.webp" priority>` element are all inside `MemoizedHeroSection` — a client component that won't render text until hydration.
- Impact on CWV: LCP is gated behind JS download + parse + hydrate. On a Moto G Power equivalent over 4G, this is typically a 600-1500 ms delay before the LCP element commits.
- Fix: convert each file into a thin server component shell that renders the hero, H1, and above-the-fold marketing copy server-side, then mounts the interactive bits (Carousel, motion animations, popups) as client islands. The `MemoizedHeroSection`, `MemoizedValuesSection`, etc. naming inside `app/page.tsx` already suggests an intent to split — finish the split into separate files.

**C-P2. Stale and broken `<link rel="preload">` block on the homepage** · Effort **S**
- Where: `app/page.tsx:883-892`, inside a `<Head>` import from `next/head`.
- Three problems stacked:
  1. `next/head` is legacy Pages-Router API. In App Router, these tags are silently dropped in many cases — if they ARE honored (RSC payload streaming), they preload below-the-fold images at the same `fetchpriority` as the hero.
  2. One preload URL — `/InvoiceManagementImg.jpg` — does not exist on disk. The actual file is `InvoiceManagementImg1.jpg` (30 KB). The browser will fire a 404 for every homepage visit.
  3. Total weight of the other six preloads (`heat_load.jpg` 252 KB, `HeatLoadCalculatorImg.jpg` 121 KB, `DuctLayoutPlanningImg.jpg` 541 KB, `ProjectManagementImg.jpg` 740 KB, `WorkerTrackingImg.jpg` 872 KB, `TeamCollaborationImg.jpg` 653 KB) is **~3.2 MB**, all marked as the same priority hint as `/hero_image.webp` (79 KB).
- Fix: remove the entire `<Head>` block. Let Next.js' `<Image>` decide loading priority (`priority={true}` on the hero only, lazy elsewhere). If specific images must be preloaded for above-the-fold, use `app/layout.tsx` or route-segment `metadata` with `other` preload tags — never preload >1 image at hero priority.

**C-P3. `images.unoptimized: true` disables Next image optimization globally** · Effort **M**
- Where: `next.config.mjs:13`.
- Impact: every `<Image>` in the codebase ships the original asset bytes to every viewport. The `deviceSizes`, `imageSizes`, `formats: ['image/webp','image/avif']`, and `qualities: [75, 90]` options on lines 14-18 are dead code. A phone gets a 1920×1080 hero, a desktop gets a 1920×1080 hero, no AVIF variant is ever generated.
- Asset weights confirmed on disk (`public/`): `HeatLoadCalculations.png` 10.1 MB, `daai_thinking.gif` 8.2 MB, `daai.gif` 5.3 MB, `ModernContractors.png` 4.2 MB, `DuctEngineer.png` 4.0 MB, `Duct Engineer.png` 4.0 MB (duplicate with a space in the filename), `Gift.png` 1.96 MB, `blog.png` 1.79 MB, `daai_action.png` 1.67 MB, plus 17 more files >500 KB.
- The hero image (`hero_image.webp` 79 KB) is fine, but every other image rendered above the fold or as a section banner is shipped raw.
- Fix: switch to `images.unoptimized: false` (the Next default). If the IIS reverse proxy does not pass `/_next/image` through correctly, the alternative is a dedicated image CDN (Cloudinary / Imgix / Vercel image route) — but this is a configuration choice, not a code change. As a stopgap, batch-convert the 6 worst offenders to optimized WebP variants and re-reference them.

**C-P4. Raw `<img>` for blog post LCP element** · Effort **S**
- Where: `app/blog/[slug]/page.tsx:241-245`.
- Code: `<img src='/blog.png' alt='Blog Featured' className='w-full h-[58vh] md:h-[68vh] object-cover'/>` — no `width`, no `height`, no `loading`, no `<Image>` wrapper, no `priority`.
- `/blog.png` is 1.79 MB. This is the LCP element for every blog post page (the `<h1>` is overlaid on it).
- Two CWV consequences: (a) LCP fires late because the image is large and not prioritized; (b) CLS spikes because the absent intrinsic dimensions mean the placeholder box has zero height until the image arrives, then jumps to `58vh`/`68vh`.
- Fix: replace with `<Image src="/blog.png" alt="Blog Featured" fill priority sizes="100vw" />` inside a parent with `position: relative` and an explicit aspect ratio. Pair with Next image optimization (C-P3) so mobile gets a 640w WebP variant instead of the 1.79 MB master PNG.

### HIGH

**H-P1. Google Maps JavaScript API loaded globally** · Effort **S**
- Where: `app/layout.tsx:69-73`.
- The `<script src="https://maps.googleapis.com/maps/api/js?...&libraries=geometry&loading=async">` is included in `<head>` of every page in the application — including `/`, `/features`, `/plan`, `/faq`, `/blog`, all blog posts, all auth pages — none of which render a map.
- Maps API is ~85 KB compressed and runs on the main thread once parsed. On the homepage, this adds main-thread work that competes with hero hydration.
- Fix: move the script tag into the layout/page where `GoogleMapPicker` actually mounts (admin onboarding, project address picker). Use `next/script` with `strategy="lazyOnload"` or load on-demand from within `GoogleMapPicker` itself.

**H-P2. GA4 double-load** · Effort **S**
- Where: `components/analytics/ga4-script.tsx:24-30` injects `<Script src="googletagmanager.com/gtag/js?id={ID}">` via `next/script` with `strategy="afterInteractive"`. `components/analytics/ga4-provider.tsx:49-55` separately calls `initializeGA4()` (`lib/analytics.ts:64-92`) which does `document.createElement('script'); script.src = "googletagmanager.com/gtag/js?id=${ID}"; document.head.appendChild(script)`.
- Both fetch the same URL, both call `gtag('js', new Date())`, both call `gtag('config', ...)`. The browser dedupes the network fetch in some cases (depends on cache headers), but the parse and execution happen twice and `dataLayer` is initialized twice.
- Fix: keep one path. The cleanest version is to remove the DOM injection in `initializeGA4()` (it's redundant once `<GA4Script>` runs) and have `GA4Provider`'s effect only call `gtag('config', …)` / `gtag('event', …)` against the already-loaded `window.gtag`.

**H-P3. `force-dynamic` on `/blog` and `/blog/[slug]`** · Effort **S**
- Where: `app/blog/page.tsx:17`, `app/blog/[slug]/page.tsx:12`. Both set `export const dynamic = 'force-dynamic'`.
- Effect: every request hits Prisma + MySQL, and there is no static generation, no incremental cache. Combined with `Cache-Control: no-cache, must-revalidate` (action item #4), every Googlebot hit and every user hit pays the full origin cost.
- Fix: change to `export const revalidate = 300` (or 3600) and rely on ISR. This is essentially the same fix Sprint 1 deferred for the homepage; do it for blog at the same time. Caveat: the blog data is in MySQL with an `updatedAt` field — ISR is safe as long as the publish flow re-revalidates the affected route (use `revalidatePath('/blog')` and `revalidatePath('/blog/${slug}')` in the blog admin save handler).

**H-P4. Heavy animation library on the homepage** · Effort **M**
- Where: `app/page.tsx:15` imports `motion` from `motion/react` (the rebranded Framer Motion). The homepage uses `motion.div`/`motion.p` 41 times — all decorative (Ken Burns hero zoom, floating gradient blobs, scroll arrows, fade-in card transitions).
- Motion v12 is ~32 KB gzipped of JS that runs on the main thread to drive a `requestAnimationFrame` loop. None of the homepage animations are essential to the LCP element.
- Impact: INP regression on first interaction (rAF callbacks contend with input handlers); also incremental JS bundle weight on every marketing page that uses it.
- Fix options, in order of preference:
  1. Replace decorative animations with CSS keyframes (the `animate-ken-burns` class is already CSS — most of the others can be too).
  2. If keeping `motion`, switch to its lazy `m` import (`motion/react/m`) and a single top-level `<LazyMotion features={domAnimation}>` to defer the feature pack until after hydration.
  3. Drop the floating-gradient blobs (lines 142-180) — they are decorative noise that costs INP.

**H-P5. `Inter` font loaded without explicit `display: 'swap'`** · Effort **S**
- Where: `app/layout.tsx:17`: `const inter = Inter({ subsets: ["latin"] })`.
- `next/font/google` defaults to `display: 'swap'` since Next 13, so this is likely fine — but worth pinning explicitly (`Inter({ subsets: ['latin'], display: 'swap' })`) to make the CLS/FOUT behavior deterministic across Next major versions. Item #22 partially covers font preload alignment; this is the companion fix.

### MEDIUM

**M-P1. `AuthLoadingWrapper` wraps marketing routes** · Effort **S**
- Where: `app/layout.tsx:132` and `components/auth-loading-wrapper.tsx:41`.
- For visitors without a token, `loading` flips to `false` immediately so the impact is small. For visitors *with* a stale token, `AuthLoadingWrapper` renders `<GlobalLoading />` instead of the page content while AuthContext rehydrates from localStorage — even on `/`, `/features`, `/plan`, `/faq`, `/blog`.
- Fix: short-circuit the wrapper for public routes. The list is small enough to hard-code (`['/', '/features', '/plan', '/faq', '/blog', '/auth/*', '/free-hvac-duct-size-calculator', '/contact', '/privacy', '/terms']`) or use a route-group split.

**M-P2. `ImageWithFallback` renders raw `<img>` with no dimensions** · Effort **S**
- Where: `components/ui/ImageWithFallback.tsx:7-29`. Used in 2 places on `/`, 2 on `/plan`, 1 on `/features`.
- It accepts `React.ImgHTMLAttributes` and forwards `src`/`alt`/`className`/`style` to a plain `<img>` — no `width`/`height` is required, and most call sites supply none. On the homepage testimonial carousel each `<img>` is a remote Unsplash URL (variable response time) with no intrinsic size hint, so the avatar slots collapse and then jump when the image arrives.
- Fix: change the component to require `width`/`height`, or wrap `next/image` instead of raw `<img>`. If the fallback behavior is the only reason it exists, the same fallback works on `<Image>` via `onError`.

**M-P3. Below-the-fold `<InterestPopup>` injected at +2s on `/features`** · Effort **S**
- Where: `app/features/page.tsx:19-25`. A `setTimeout(()=>setShowInterestPopup(true), 2000)` triggers a modal dialog 2 s after mount.
- This is a CLS source if the dialog body is positioned inline (not as a portal) and an INP source on the first user input that interrupts the open animation.
- Fix: ensure the popup renders via a portal (`createPortal` to `document.body`) and uses fixed positioning so it does not shift the document. Also: the same pattern appears on the homepage — audit there.

**M-P4. Embla `Carousel` shipped on `/` and `/plan` for non-essential content** · Effort **M**
- The testimonial carousel and the plans-comparison carousel are both below the fold but bundled with the initial JS.
- Fix: dynamic `import('@/components/ui/carousel')` with `next/dynamic({ ssr: false })` and a placeholder div with the right aspect ratio. Pair with `IntersectionObserver` so the carousel only mounts when scrolled near.

**M-P5. `ckeditor5.css` in root layout** · Effort **S**
- Where: `app/layout.tsx:15`: `import 'ckeditor5/ckeditor5.css'`.
- CKEditor is the rich-text editor for the blog admin. Its CSS (along with anything else CKEditor pulls into the same chunk) is shipped on every public page — including marketing.
- Fix: move the import into the editor route segment (`app/(admin)/blogs/.../editor/page.tsx` or wherever CKEditor mounts) or import it inside the dynamically loaded editor component.

### LOW

**L-P1. Large `.png` originals where `.webp` exists** · Effort **S**
- Several assets ship both formats but components reference the `.png` variant:
  - `HeatLoadCalculations.png` (10.1 MB) — `.webp` exists at 159 KB.
  - `ModernContractors.png` (4.2 MB) — `.webp` exists at 117 KB.
  - `DuctEngineer.png` / `Duct Engineer.png` (4.0 MB each, duplicates) — `.webp` exists at 204 KB.
- Audit `app/page.tsx` and feature pages for `.png` references where a `.webp` sibling already exists, and switch them. This is a band-aid for C-P3 (image optimization), useful only until that is fixed.

**L-P2. Duplicate file `Duct Engineer.png` (space in name)** · Effort **S**
- Both `Duct Engineer.png` and `DuctEngineer.png` exist in `public/` at identical 3,959,761 bytes. URL-encoded filenames with spaces also occasionally break IIS handling. Delete the spaced version and update references.

**L-P3. `daai.gif` (5.3 MB) and `daai_thinking.gif` (8.2 MB) in public** · Effort **S**
- If used: convert to MP4 / WebM (typically 90 % smaller) or a sprite. If unused: delete.

**L-P4. `Cross-Origin-Opener-Policy` / `Cross-Origin-Resource-Policy` not set** · Effort **S**
- Covered by action item #15 from a security angle; relevant here because COOP also unlocks browser performance APIs (e.g., `SharedArrayBuffer`-gated worker patterns). Mentioning so it isn't double-tracked.

**L-P5. `motion`, `embla-carousel-react`, and `@radix-ui/*` not in the `optimizePackageImports` allow-list** · Effort **S**
- `next.config.mjs:25-34` declares `optimizePackageImports` for `lucide-react`, several `@radix-ui/*` packages — but not for `embla-carousel-react` or `motion`. Adding `motion` and `embla-carousel-react` to that list will let Next tree-shake their barrel exports.

---

## 4. Asset weight inventory

Top public-folder assets sorted by size, with the route that references them (where it could be traced via grep):

| File | Size | Used by |
|---|---|---|
| `HeatLoadCalculations.png` | 10.1 MB | Feature/marketing sections (webp variant exists; not used) |
| `daai_thinking.gif` | 8.2 MB | Unverified — likely admin/AI flow |
| `daai.gif` | 5.3 MB | Unverified |
| `ModernContractors.png` | 4.2 MB | Marketing sections (webp variant exists; not used) |
| `DuctEngineer.png` | 4.0 MB | Marketing (webp variant exists at 204 KB) |
| `Duct Engineer.png` | 4.0 MB | Duplicate of above |
| `Gift.png` | 1.96 MB | Marketing CTAs |
| `blog.png` | 1.79 MB | LCP element on `/blog` and `/blog/[slug]` (raw `<img>` on detail page) |
| `daai_action.png` | 1.67 MB | Unverified |
| `WorkerTrackingImg.jpg` | 872 KB | Preloaded on `/` |
| `InventoryManagement.jpg` | 817 KB | Marketing |
| `ProjectManagementImg.jpg` | 740 KB | Preloaded on `/` |
| `HVACSchedulingSoftware.jpg` | 740 KB | Marketing |
| `TeamCollaborationImg.jpg` | 653 KB | Preloaded on `/` |
| `FAQ_img.jpg` | 598 KB | LCP element on `/faq` (no `.webp` variant) |
| `DuctLayoutPlanningImg.jpg` | 541 KB | Preloaded on `/` |
| `hero_image.webp` | 79 KB | LCP element on `/` (already optimized — preload aligned in Sprint 1) |

---

## 5. New action items

Items NOT already covered by action plan #1-29. The parent agent will renumber these as #30+.

### Convert `/`, `/features`, `/plan` from client components to server shells with client islands
- **What**: remove `"use client"` from the top of `app/page.tsx`, `app/features/page.tsx`, `app/plan/page.tsx`. Move interactive widgets (popups, carousels, motion animations, plan-selector forms) into dedicated child components marked `"use client"`. The hero, H1, structured-data scripts, and static marketing copy stay in the server shell.
- **Why**: each of these pages is the LCP target page for its respective primary keyword. While the file is client-rendered, the hero text and CTA cannot paint until JS downloads, parses, and hydrates on mobile. This is the single largest LCP lever on the site. Independent of action item #17 (defer GTM, lazy-mount Razorpay).
- **Effort**: L

### Remove the legacy `<Head>` preload block from `app/page.tsx` and delete the broken 404 preload
- **What**: delete lines 883-892 of `app/page.tsx`. They use the `next/head` API (which is largely ignored by App Router), preload 6 below-the-fold JPGs at hero priority (~3.2 MB), and reference one URL (`/InvoiceManagementImg.jpg`) that does not exist on disk (file is `InvoiceManagementImg1.jpg`).
- **Why**: this block competes with `/hero_image.webp` for early bandwidth on every homepage visit and fires a 404 on every visit. Action item #22 ("LCP hint hygiene") fixed the trailing-space issue in the layout's preload but did not catch this in-page block.
- **Effort**: S

### Enable Next.js image optimization (set `images.unoptimized: false`)
- **What**: in `next.config.mjs:13`, flip `unoptimized: true` to `false` (or remove the line entirely so the default applies). Verify the IIS reverse proxy passes `/_next/image?url=...&w=...&q=...` requests through to the Next.js origin unmodified. If IIS strips or caches the query string incorrectly, configure it to pass through; if that is blocked, integrate Cloudinary/Imgix as the `loader`.
- **Why**: the existing `<Image>` calls already supply `sizes` and target a responsive grid, but with `unoptimized: true` Next ships the master asset to every device — a phone downloads the same 1.79 MB `/blog.png` that a 4K monitor does. The configured `deviceSizes`, `formats: ['image/webp','image/avif']`, `qualities` arrays produce no output. Single biggest weight reduction across the site (estimated 60-80 % byte savings on image-heavy pages).
- **Effort**: M (config + IIS validation, then per-image regression check)

### Replace the raw `<img>` blog post hero with a properly sized `next/image`
- **What**: in `app/blog/[slug]/page.tsx:241-245`, replace the raw `<img src='/blog.png'>` with `<Image src="/blog.png" alt="Blog Featured" fill priority sizes="100vw" />` inside the parent that already has `absolute inset-0`. Same fix applies to any other raw `<img>` LCP candidates (audit `components/ui/ImageWithFallback.tsx` consumers).
- **Why**: this is the LCP element for every blog post — currently a 1.79 MB PNG with no `width`/`height`, which creates both an LCP regression and a guaranteed CLS event when the image arrives and the box re-flows from 0 to 58/68vh. Distinct from action item #22 (which only touched layout-level preloads, not this body element).
- **Effort**: S

### Move Google Maps JS out of `app/layout.tsx`
- **What**: remove the `<script src="https://maps.googleapis.com/maps/api/js?key=...">` from `app/layout.tsx:69-73`. Load it on-demand inside `components/ui/google-map-picker.tsx` (or whichever component mounts the map) using `next/script` with `strategy="lazyOnload"`, or via a runtime `document.createElement('script')` triggered by the picker's `useEffect`.
- **Why**: Maps API is ~85 KB of JS that parses on the main thread on every public page where no map ever renders (`/`, `/features`, `/plan`, `/faq`, `/blog`, all blog posts, all auth pages). Action item #17 covers Razorpay/GTM deferral but does not mention Maps.
- **Effort**: S

### Fix the GA4 double-load
- **What**: in `lib/analytics.ts:64-92`, drop the `document.createElement('script'); script.src = "googletagmanager.com/gtag/js?id=${ID}"; document.head.appendChild(script)` block. Keep the `<Script>` in `components/analytics/ga4-script.tsx` as the only loader. `initializeGA4()` should only initialize `dataLayer` and call `gtag('config', ...)` once `window.gtag` exists (await with a small polling effect or use the `<Script onLoad>` callback).
- **Why**: today the gtag library is fetched/parsed twice, `dataLayer` is initialized twice, and `gtag('js', new Date())` fires twice — observable as duplicated entries in GA Realtime and an extra `googletagmanager.com` request in the network tab on every page load.
- **Effort**: S

### Replace `force-dynamic` with `revalidate` on `/blog` and `/blog/[slug]`
- **What**: change `app/blog/page.tsx:17` and `app/blog/[slug]/page.tsx:12` from `export const dynamic = 'force-dynamic'` to `export const revalidate = 300` (5 min). Add `revalidatePath('/blog')` and `revalidatePath('/blog/${slug}')` calls in the blog admin save/publish handler so editors see updates immediately.
- **Why**: today every Googlebot hit and every user hit runs a Prisma query against MySQL. Combined with action item #4 (`Cache-Control: no-cache`), there is no caching layer at all. ISR turns these into edge-cacheable HTML and reduces TTFB. Distinct from item #4 (which is about response headers); they are complementary and should ship together.
- **Effort**: S

### Replace decorative `motion/react` animations with CSS or wrap in `LazyMotion`
- **What**: in `app/page.tsx`, audit the 41 `motion.*` usages. Convert the simple ones (Ken Burns zoom, opacity fade-ins, floating gradient blobs at lines 142-214) to CSS keyframes — the `animate-ken-burns` class shows this pattern is already in place. For animations that must remain JS-driven, switch the import to `motion/react/m` and wrap the page in `<LazyMotion features={domAnimation}>` so the full feature pack lazy-loads after hydration. Add `motion` and `embla-carousel-react` to `optimizePackageImports` in `next.config.mjs`.
- **Why**: `motion/react` ships ~32 KB gzipped of always-on rAF code on the homepage even though none of the animations are required for LCP. Reducing the JS bundle and main-thread work directly improves INP. The action plan's item #17 covers GTM/Razorpay but no item mentions motion library cost.
- **Effort**: M

### Fix `ImageWithFallback` to enforce dimensions and prefer `next/image`
- **What**: in `components/ui/ImageWithFallback.tsx`, make `width`/`height` required props, or replace the implementation with a wrapper around `next/image` plus an `onError` swap-out. Audit all 5 marketing call sites and pass `width`/`height` (or `fill` + `sizes`).
- **Why**: today the component renders raw `<img>` with no intrinsic dimensions, which causes layout shift when remote Unsplash testimonial avatars arrive. CLS contribution is small but adds up across 6 testimonials on the homepage carousel.
- **Effort**: S

### Move `ckeditor5/ckeditor5.css` import out of the root layout
- **What**: remove `import 'ckeditor5/ckeditor5.css'` from `app/layout.tsx:15`. Move it inside the blog editor component (or its route segment layout) so it only loads where CKEditor mounts.
- **Why**: CKEditor's CSS is shipped on every public marketing visit even though no marketing page renders the editor. Small CSS payload but it lengthens the critical CSS chain on the slowest device class.
- **Effort**: S

### Short-circuit `AuthLoadingWrapper` for public marketing routes
- **What**: in `components/auth-loading-wrapper.tsx`, treat `/`, `/features`, `/plan`, `/faq`, `/blog`, `/blog/*`, `/auth/*`, `/free-hvac-duct-size-calculator`, `/contact`, `/privacy`, `/terms` as public — never render `<GlobalLoading />` on them, regardless of auth init state. Alternative: split the layout so `AuthProvider`/`AuthLoadingWrapper` only wrap `(admin)` and `(worker)` route groups.
- **Why**: visitors arriving with a stale token (a former trial user, an expired session) currently see a loading spinner instead of the marketing hero. Marketing copy should be reachable independent of auth state.
- **Effort**: S

### Convert `/FAQ_img.jpg` to WebP and add a smaller mobile variant
- **What**: encode `/FAQ_img.jpg` (598 KB) to WebP and AVIF. Reference the WebP variant in `app/faq/page.tsx:63`. This is a one-off until Next image optimization (the "Enable Next.js image optimization" item above) is enabled — at which point Next handles the variants automatically.
- **Why**: this is the LCP image for `/faq`. The page was server-rendered as part of Sprint 1 (item #10), so the only remaining LCP cost is the image byte weight. A 598 KB JPG at LCP priority is ~5x larger than necessary for a 1920×1080 mid-quality hero.
- **Effort**: S

### Delete or convert the multi-megabyte GIFs in `public/`
- **What**: `public/daai.gif` (5.3 MB) and `public/daai_thinking.gif` (8.2 MB). If these are still used in admin/AI flows, convert to `<video autoplay muted loop playsinline>` with MP4/WebM sources (typically 80-90 % smaller than animated GIF). If unused, delete.
- **Why**: even though they likely don't load on marketing routes, they bloat the build output and are blast-radius surprises if any future feature references them. Also: the public folder is part of the deploy artifact size and IIS deployment time.
- **Effort**: S

### Delete the duplicate `Duct Engineer.png` (space in filename)
- **What**: `public/Duct Engineer.png` and `public/DuctEngineer.png` are byte-identical 4.0 MB files. Delete the spaced one; update any reference that uses the spaced URL.
- **Why**: filenames with spaces require URL encoding (`%20`) and have historically tripped up IIS static handlers. The duplicate adds 4 MB to every deploy artifact. Pure cleanup; pairs with the image-optimization work.
- **Effort**: S

---

## 6. File references

Key files cited in this report (all absolute paths):

- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/layout.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/features/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/plan/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/faq/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/blog/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/app/blog/[slug]/page.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/next.config.mjs`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/components/analytics/ga4-script.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/components/analytics/ga4-provider.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/components/razorpay-provider.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/components/auth-loading-wrapper.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/components/ui/ImageWithFallback.tsx`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/lib/analytics.ts`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/lib/razorpay-script.ts`
- `/Users/rajeshrolen/Projects/DuctArchitect/ductarchitect/contexts/AuthContext.tsx`

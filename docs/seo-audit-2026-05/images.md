# Image SEO Audit — ductarchitect.com

**Date:** 2026-05-11
**Data source:** Static analysis of repository at HEAD on branch `seo-remediation-2026-05-sprint-1` (then merged). Live production fetches were blocked in the audit sandbox, so byte counts come from local `public/` files (which are deployed as-is — `next.config.mjs` has `images.unoptimized: true`, so the file shipped is the file served). Cross-referenced with `docs/seo-audit-2026-05/ACTION-PLAN.md` items #1–#29.

## 1. Executive summary

**Headline finding:** `next.config.mjs:13` sets `images.unoptimized: true`. Next.js' image optimizer is **disabled in production**. Every `<Image>` component on the site is effectively an `<img>` — the configured `formats: ['image/webp','image/avif']`, `deviceSizes`, and `qualities` arrays at lines 14–17 are dead code. The `sizes="…"` attributes on every page are not generating `srcset` variants. Browsers receive the raw file regardless of viewport. This is the single largest LCP / data-cost / image-SEO issue on the site and is not in items #1–#29.

**Second-order finding:** the canonical OG image referenced by `app/layout.tsx:29`, `app/blog/page.tsx:475`, `app/blog/[slug]/page.tsx:160` and `:168` — `https://ductarchitect.com/assets/og-default.jpg` — **does not exist in `public/`**. There is no `public/assets/` directory at all. Every page that lacks a per-page OG override is currently serving a 404 to Slack / LinkedIn / Twitter / Facebook link unfurls.

**Third:** several oversized originals are committed to `public/` and shipped untransformed: `HeatLoadCalculations.png` 9.66 MB, `daai_thinking.gif` 7.83 MB, `daai.gif` 5.08 MB, `ModernContractors.png` 4.03 MB, `DuctEngineer.png` 3.78 MB, `Gift.png` 1.87 MB, `blog.png` 1.71 MB, `daai_action.png` 1.59 MB. Several others between 600 KB–900 KB. The fact that the smaller `.webp` siblings exist alongside (e.g. `HeatLoadCalculations.webp` at 156 KB) shows the team has the conversions but the heavy versions are still on disk and likely still referenced.

## 2. Per-page findings

### Homepage (`app/page.tsx`)
- **Hero (line 122–134):** `/hero_image.webp` (78 KB), 1920×1080, `priority`, `loading="eager"`, blur placeholder, `sizes="100vw"`, alt `"HVAC Ductwork System"`. Correctly configured. But `priority` + `loading="eager"` is redundant (Next.js warning in dev).
- **Feature carousel (lines 559–572):** uses raw `<img>` (not `next/image`). 4 images: `HeatLoadImg1.webp` 52 KB, `PremiumCalculator.webp` 37 KB, `mobile.webp` 81 KB, `enquiries.webp` 62 KB. No `width`/`height` → **CLS risk** on a 500-px min-height container. No `alt` context beyond feature title. No `loading="lazy"` even though it sits ~3 viewports below the fold.
- **Heat-load section (line 398–411):** `/heat_load.webp` 109 KB, `width=600 height=500` but `style={{ width: 'auto', height: 'auto' }}` overrides the intrinsic ratio — this **defeats the CLS-protection of explicit dimensions**.
- **Testimonial avatars (line 636):** wrapped in `ImageWithFallback` (raw `<img>`). Unsplash URLs at 1080 px wide served into a 48–64 px circle = ~225× more pixels than needed. Content decision is item #6; **technical issue not in the plan**: no `width`/`height` on `<img>`, no `loading="lazy"`, no `decoding="async"`. Six requests fire on initial render regardless of carousel visibility.
- **YouTube iframe (line 437–446):** `loading="lazy"` set. Fine.

### `/features` (`app/features/page.tsx`)
- 11 `<Image>` instances, all `priority={false}` — **including the hero at line 107** (`/hero_image.jpg` 217 KB, JPG not WebP). Hero LCP element is set to lazy. Alt text on hero is `"About Us"` (wrong page — this is /features, not /about).
- 9 of 11 below-the-fold images set `alt="HVAC system technology"` — **duplicate boilerplate alt** repeated nine times. Useless for SEO, fails WCAG SC 1.1.1 "non-text content describes purpose."
- All non-hero images dimensioned `width=400 height=225` regardless of actual rendered size in an `aspect-[4/3]` container — intrinsic ratio mismatch.
- No per-page `metadata` export → inherits the root OG image (the 404).

### `/plan` (`app/plan/page.tsx`)
- Hero `/pricing.jpg` 126 KB, JPG, `priority`, `fill`, alt `"Hero Background"` — non-descriptive.
- Testimonial avatars (line 965) — same Unsplash issue as homepage (also item #6).
- **No per-page metadata / OG** → inherits broken root OG.

### `/faq` (`app/faq/page.tsx`)
- Hero `/FAQ_img.jpg` 585 KB, JPG (not WebP), `priority`, 1920×1080, `sizes="100vw"`, alt `"Frequently asked questions"`. WebP equivalent does not exist. With image optimizer disabled the full 585 KB ships on every mobile load.
- Per-page `metadata` exists but **defines no `openGraph` block** → inherits root → 404 OG.

### `/blog` index (`app/blog/page.tsx`)
- Hero `/blog.png` 1.71 MB **PNG**. Hero LCP candidate. `priority` + `fill`. No WebP/AVIF variant. With optimizer off this is the dominant byte on the page.
- Blog cards (line 300) use raw `<img>` with `src={post.featuredImageUrl}` — no dimensions (CLS), no `loading="lazy"`, no `decoding="async"`, no `sizes`. `featuredImageUrl` is whatever was uploaded — sizes are unbounded.
- Per-page OG points at the 404.

### `/blog/[slug]` (one post)
- Hero again `/blog.png` 1.71 MB shipped as a raw `<img>` (line 241) — not even `next/image`.
- Hero alt `"Blog Featured"` (boilerplate, not the post title).
- Inline `featuredImageUrl` image at line 313 — raw `<img>`, no dimensions, no lazy hint, no `sizes`.
- `openGraph.images` uses `blog.featuredImageUrl` when present (good), else the missing default (broken).

### Sitemap image extensions
- `app/sitemap.ts:112–116` adds `route.images = [img]` only for blog posts. Marketing pages (`/`, `/features`, `/plan`, `/faq`) have no image entries. Item #26 said "Add `<image:image>` extensions" — partially shipped. Marketing pages still missing.

## 3. Prioritized issue list

| # | Page(s) | Issue | Sev | Effort |
|---|---|---|---|---|
| A | sitewide | `images.unoptimized: true` in `next.config.mjs:13` — image optimizer disabled in prod | Critical | M |
| B | sitewide | `og-default.jpg` referenced 4× but file does not exist (`public/assets/` directory missing) | Critical | S |
| C | `/blog`, `/blog/[slug]` | 1.71 MB `blog.png` shipped as hero / OG on every blog page | Critical | S |
| D | `public/` | Bloated originals: `HeatLoadCalculations.png` 9.66 MB, `daai_thinking.gif` 7.83 MB, `daai.gif` 5.08 MB, `ModernContractors.png` 4.03 MB, `DuctEngineer.png` 3.78 MB | High | S |
| E | `/features` | Hero `<Image priority={false}>` + boilerplate alt `"About Us"` | High | S |
| F | `/features` | 9 below-fold images all share alt `"HVAC system technology"` | High | S |
| G | homepage | Feature carousel + testimonial avatars use raw `<img>` without `width`/`height` → CLS | High | S |
| H | `/blog`, `/blog/[slug]` | Card/inline images are raw `<img>` with no `loading`, no `sizes`, no dimensions | High | M |
| I | `/faq` | 585 KB JPG hero, no WebP, no per-page OG | Medium | S |
| J | homepage | Six 1080-px-wide Unsplash avatars rendered into 48–64 px circles, no lazy/decoding | Medium | S |
| K | sitewide | `metadataBase` not set in root metadata; OG URLs are hardcoded absolute strings | Medium | S |
| L | sitemap | `<image:image>` extensions only on blog posts, not marketing pages | Low | S |
| M | homepage | `/heat_load.webp` has `style={{width:'auto',height:'auto'}}` overriding intrinsic ratio | Low | S |
| N | homepage hero | `priority` + `loading="eager"` redundant | Low | S |

## 4. New action items

(Numbered only for internal reference here; plan-IDs assigned in `ACTION-PLAN.md`.)

**N-1. Re-enable the Next.js image optimizer.** **What:** Remove `unoptimized: true` from `next.config.mjs:13`. Verify the IIS reverse proxy passes `/_next/image` through. Validate `formats: ['image/avif','image/webp']` produces 1–2 KB AVIF for thumbnails. **Why:** Without this, the entire image strategy (responsive `srcset`, AVIF/WebP negotiation, blur placeholders generation, CDN cache keys) is inert. This silently negates the per-image work already done. **Effort: M** (likely a one-line change but needs perf regression test because the `<Image>` calls were sized for unoptimized delivery).

**N-2. Create `public/assets/og-default.jpg` at 1200×630.** **What:** Generate a branded 1200×630 PNG/JPG (~150 KB) and place it at `public/assets/og-default.jpg`. Optionally also `og-default.png` and set `metadataBase: new URL('https://ductarchitect.com')` in the root metadata so relative URLs work. **Why:** Four code paths reference this file and currently emit a 404 to every social unfurl. Affects link previews on LinkedIn, Slack, X, WhatsApp, FB. **Effort: S.**

**N-3. Replace `blog.png` (1.71 MB) hero asset.** **What:** Generate a 1920×1080 WebP at q=80 (~80–120 KB) and update references in `app/blog/page.tsx:154` and `app/blog/[slug]/page.tsx:242`. Delete the PNG. **Why:** Blog index and every blog post pay 1.71 MB before content renders. **Effort: S.**

**N-4. Delete or recompress the heavy originals in `public/`.** **What:** `HeatLoadCalculations.png` (9.66 MB), `ModernContractors.png` (4.03 MB), `Duct Engineer.png`+`DuctEngineer.png` (3.78 MB each, duplicates with and without space in filename), `Gift.png` (1.87 MB), `daai.gif` (5.08 MB), `daai_thinking.gif` (7.83 MB), `daai_action.png` (1.59 MB). WebP siblings already exist for several. Convert the GIFs to MP4/WebM with `<video autoplay muted loop playsinline>`. **Why:** Even unreferenced, they bloat builds and risk being linked from CMS content. The duplicate `Duct Engineer.png` (with space) is a URL-encoding hazard. **Effort: S.**

**N-5. Write descriptive, unique alt text on `/features`.** **What:** Replace nine instances of `alt="HVAC system technology"` and the hero's `alt="About Us"` with feature-specific descriptions (e.g., `"Premium HVAC heat-load calculator interface showing room-wise tonnage inputs"`). **Why:** Boilerplate alt text is treated as missing alt text by Google Images and fails WCAG SC 1.1.1. **Effort: S.**

**N-6. Convert raw `<img>` to `next/image` on homepage feature carousel, blog cards, and blog post inline images.** **What:** Replace 5 raw-`<img>` sites: `app/page.tsx:560`, `app/page.tsx:636` (testimonial avatars via `ImageWithFallback`), `app/blog/page.tsx:300`, `app/blog/[slug]/page.tsx:241`, `app/blog/[slug]/page.tsx:313`. Add `width`/`height` (or use `fill` inside a sized container), `sizes`, `loading="lazy"` for below-fold. Keep the `ImageWithFallback` fallback semantics but back it with `next/image`. **Why:** Eliminates CLS on the feature carousel and blog grid; enables responsive `srcset` once N-1 ships. **Effort: M.**

**N-7. Add per-page `metadata.openGraph` blocks for `/features`, `/plan`, `/faq`.** **What:** Each page exports its own `Metadata` with topical `openGraph.images` (e.g. `/features` → `PremiumCalculator.webp` rendered at 1200×630). **Why:** Today these inherit the root OG (currently broken; will be generic even after N-2). Per-page social cards measurably improve CTR from social referrals. **Effort: S.**

**N-8. Set `metadataBase` in `app/layout.tsx`.** **What:** Add `metadataBase: new URL('https://ductarchitect.com')` so `openGraph.images` can use relative paths. **Why:** Currently the four hardcoded absolute URLs require code changes if the domain ever changes (staging at `ductmaster.microlent.com` will emit production URLs in OG tags, breaking previews during QA). **Effort: S.**

**N-9. Extend `app/sitemap.ts` to include `<image:image>` entries on marketing pages.** **What:** Item #26 added image extensions for blog posts only. Add the page-specific hero (`/hero_image.webp`, `/PremiumCalculator.webp`, `/pricing.jpg`, `/FAQ_img.jpg`, `/blog.png`) for `/`, `/features`, `/plan`, `/faq`, `/blog`. **Why:** Completes the Google Image sitemap coverage. **Effort: S.**

**N-10. Lazy-load and downscale Unsplash testimonial avatars.** **What:** Append `&w=128&q=70` to the six Unsplash URLs at `app/page.tsx:59,68,77,86,95,104` and `app/plan/page.tsx:312–357`; add `loading="lazy" decoding="async" width={64} height={64}` on the `<img>`. **Why:** This is independent of item #6 (which is the content decision to replace them). While they exist, they should not ship 1080-px JPEGs into 64-px circles. **Effort: S.**

**N-11. Remove the override `style={{ width:'auto', height:'auto' }}` on `app/page.tsx:410`.** **What:** Delete that style line; rely on the `width={600} height={500}` attributes and the `w-full h-[500px] object-cover` class for visual sizing. **Why:** The inline style cancels the intrinsic-dimension CLS protection of `next/image`. **Effort: S.**

**N-12. Drop redundant `loading="eager"` from the homepage hero `<Image>`.** **What:** `app/page.tsx:133` — remove `loading="eager"` (implied by `priority`). **Why:** Next.js logs a console warning; cleanliness only, not a perf gain. **Effort: S.**

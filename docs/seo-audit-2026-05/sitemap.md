# Sitemap Audit — ductarchitect.com

**Audited:** 2026-05-07
**Source:** https://ductarchitect.com/sitemap.xml
**Robots:** https://ductarchitect.com/robots.txt
**Total URLs:** 39 (well under 50,000 limit)

## Validation Summary

| Check | Result | Severity |
|---|---|---|
| Valid XML / urlset namespace | Pass | — |
| Under 50k URLs | Pass (39) | — |
| All URLs return 200 | Pass (39/39) | — |
| No noindex / X-Robots-Tag noindex | Pass | — |
| URLs respect robots.txt Disallow | **FAIL** — 17 URLs violate `Disallow: /*?*` | High |
| lastmod realistic / per-URL | **FAIL** — 29/39 share auto-stamped time | Low/Medium |
| Sitemap index present | **FAIL** — none, only flat sitemap.xml | Info |
| Crawl coverage vs CMS | Pass — all 10 blog posts in API are listed | — |
| priority / changefreq usage | Info — values are ignored by Google | Info |

## Issue 1 — Query URLs Disallowed by robots.txt (High severity)

**Confirmed count: 17, not 27.** Every `/blog?category=…` URL in the sitemap is blocked by `Disallow: /*?*` in robots.txt. Google will see them in the sitemap, attempt to fetch, hit the disallow rule, and report "Submitted URL blocked by robots.txt" in Search Console. This wastes crawl budget and produces persistent GSC errors.

Offending URLs (full list):
1. https://ductarchitect.com/blog?category=load%20calculation
2. https://ductarchitect.com/blog?category=heat%20load%20calculation
3. https://ductarchitect.com/blog?category=heat%20load%20calculation%20formula
4. https://ductarchitect.com/blog?category=how%20to%20calculate%20heat%20load
5. https://ductarchitect.com/blog?category=Air%20conditioner%20formula
6. https://ductarchitect.com/blog?category=Ac%20btu
7. https://ductarchitect.com/blog?category=cooling%20load%20calculation
8. https://ductarchitect.com/blog?category=components%20of%20an%20HVAC%20system
9. https://ductarchitect.com/blog?category=HVAC%20basic%20tools
10. https://ductarchitect.com/blog?category=all%20about%20HVAC%20system
11. https://ductarchitect.com/blog?category=HVAC%20all%20components
12. https://ductarchitect.com/blog?category=HVAC%20technician
13. https://ductarchitect.com/blog?category=HVAC%20tools
14. https://ductarchitect.com/blog?category=how%20to%20start%20a%20heating%20and%20air%20conditioning%20company
15. https://ductarchitect.com/blog?category=how%20to%20start%20a%20heating%20and%20air%20conditioning%20business
16. https://ductarchitect.com/blog?category=starting%20an%20hvac%20business
17. https://ductarchitect.com/blog?category=how%20to%20start%20an%20hvac%20business

These are also redundant — many are near-synonyms ("how to start a heating and air conditioning company" vs "how to start an hvac business"), so even fixing the robots.txt conflict would just produce duplicate-content thin taxonomy pages. Recommend removing them entirely and replacing with a small set of canonical static category routes (see Issue 6).

## Issue 2 — Blog Coverage (Confirmed Complete)

The public CMS API at `/api/blogs` reports exactly **10 blog posts, totalPages: 1**. All 10 slugs match the 10 `/blog/*` entries in the sitemap. **No missing posts.** The "only 10 posts" observation is a content-volume problem, not a sitemap-coverage problem. There is no scraped-but-unlisted post.

## Issue 3 — Lastmod Quality (Suspicious)

29 of 39 URLs share `2026-05-01T13:13:40.407Z` / `.408Z` (1 ms apart) — this is the sitemap-generator timestamp, not a real content-modification date. Static pages like `/privacy`, `/terms`, `/refund-policy`, `/about` have not realistically changed on the same millisecond. Google now uses lastmod as a re-crawl signal only when it trusts it; identical timestamps across unrelated pages cause it to be ignored entirely. **Action:** stamp lastmod from the underlying record's `updatedAt`, or omit lastmod for stable static pages.

## Issue 4 — priority / changefreq

Values are present and internally consistent (home=1.0, primary=0.8, posts=0.64, taxonomy=0.51). Google has publicly confirmed since 2017 that `<priority>` and `<changefreq>` are ignored. They are harmless but add bytes. The mismatch worth noting: `changefreq=daily` on `/` and `/blog` while origin sends `cache-control: private, no-cache, no-store, must-revalidate` — the cache header tells the browser/CDN never to cache, which is unrelated to crawl frequency but signals an inconsistent SEO/perf posture (no-store also blocks Googlebot caching, increasing render cost). Either set sensible cache headers (e.g., `public, max-age=300, s-maxage=3600`) or accept higher crawl cost. Recommend dropping both deprecated tags entirely.

## Issue 5 — Sitemap Index

No `sitemap_index.xml`, `sitemap-blog.xml`, `sitemap-pages.xml`, or `sitemap.xml.gz` exist (all return 404). At 39 URLs an index is unnecessary, but as the blog scales past a few hundred posts you'll want segmented sitemaps (e.g., one per content type) so Google reports per-segment indexation cleanly.

## Issue 6 — Missing / Wrong URLs

- `/sitemap` (HTML sitemap) — does not exist (404). Optional, low priority.
- Static category routes (`/blog/category/{slug}`) — do not exist; the site only has the query-string version. **Recommendation:** introduce real static taxonomy routes (clean URLs, no `?`), pick ~5–8 canonical categories (consolidate the current 17 near-duplicates), and put those in the sitemap instead.
- The calculator (`/free-hvac-duct-size-calculator`) is correctly included. As a high-intent revenue-driver, drop the ineffective `priority=0.8` and instead ensure it has strong internal links from `/`, `/features`, and every blog post.

## Quality Gates

No location pages detected (0/30 warning threshold). Pass.

## Recommended Corrected Sitemap Structure

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Core pages: omit lastmod for stable pages, no priority/changefreq -->
  <url><loc>https://ductarchitect.com/</loc></url>
  <url><loc>https://ductarchitect.com/features</loc></url>
  <url><loc>https://ductarchitect.com/plan</loc></url>
  <url><loc>https://ductarchitect.com/free-hvac-duct-size-calculator</loc></url>
  <url><loc>https://ductarchitect.com/about</loc></url>
  <url><loc>https://ductarchitect.com/faq</loc></url>
  <url><loc>https://ductarchitect.com/contact</loc></url>
  <url><loc>https://ductarchitect.com/blog</loc></url>
  <url><loc>https://ductarchitect.com/privacy</loc></url>
  <url><loc>https://ductarchitect.com/terms</loc></url>
  <url><loc>https://ductarchitect.com/cancellation-policy</loc></url>
  <url><loc>https://ductarchitect.com/refund-policy</loc></url>

  <!-- Blog posts: real per-post lastmod from updatedAt -->
  <url>
    <loc>https://ductarchitect.com/blog/billing-software-for-hvac-ai-invoicing-that-improves-accuracy-and-cash-flow</loc>
    <lastmod>2026-04-21</lastmod>
  </url>
  <!-- ... 9 more posts with real lastmod ... -->

  <!-- Future: clean static category URLs, NOT ?category= -->
  <!-- <url><loc>https://ductarchitect.com/blog/category/load-calculation</loc></url> -->
</urlset>
```

## Action Checklist

1. Remove all 17 `/blog?category=…` URLs from the sitemap (highest priority — fixes robots.txt conflict).
2. Stop emitting the regenerator timestamp; use real `updatedAt` per record, or omit lastmod for static pages.
3. Drop `<priority>` and `<changefreq>` — Google ignores them.
4. Consolidate 17 overlapping categories into ~5–8 canonical static routes; add those to the sitemap once they exist as real pages.
5. Decide on cache headers — `no-store` on the homepage is hostile to crawlers and CDNs.
6. Plan for segmented sitemap index when post count grows beyond ~200.

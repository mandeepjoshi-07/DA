# Structured Data Audit — ductarchitect.com

**Date:** 2026-05-07
**Pages audited:** Homepage, /blog/hvac-load-calculation-software, /free-hvac-duct-size-calculator, /plan

---

## A. Errors to Fix (Critical)

### A1. SoftwareApplication.applicationCategory is invalid (homepage)
The block sets `applicationCategory: "https://schema.org/SoftwareApplication"` — a URL pointing back at the parent type. Google requires a category enum value such as `BusinessApplication`. Compounding this, `operatingSystem` is set to `"BusinessApplication"` — the two fields are swapped.

**Fix:**
```json
"applicationCategory": "BusinessApplication",
"operatingSystem": "Web, iOS, Android"
```

### A2. Article schema on blog post is fully empty
`/blog/hvac-load-calculation-software` ships an Article block where `headline`, `description`, `image`, `datePublished`, `dateModified`, `author.name`, and `publisher.logo.url` are all empty strings. This is worse than no schema — Google will treat it as malformed and may suppress eligibility for the entire URL. Likely a templating bug where the CMS variables didn't resolve.

**Fix:** populate every required field, or remove the block until the template binds variables. Required: `headline`, `image`, `datePublished`, `author`, `publisher.logo`.

### A3. Mixed @context schemes
Homepage WebSite block uses `"http://schema.org"`; calculator page uses `"http://schema.org/BusinessApplication"` and `"http://schema.org/InStock"`. Standardize on **https**://schema.org sitewide.

### A4. SoftwareApplication missing `offers` on homepage
Google's SoftwareApplication rich result requires either `offers` or `aggregateRating` + `review`. Homepage has rating but no `offers` and no `review` array. The Product block on the same page has reviews — see A5 for the cleaner consolidation.

---

## B. Warnings

### B1. Duplicate ratings across SoftwareApplication and Product (homepage)
The same product is marked up twice (SoftwareApplication + Product) with identical 4.7/586 aggregateRating. Google's guidance discourages duplicate entities on one URL; pick one primary type. For SaaS, **SoftwareApplication is the correct primary type** — Product is intended for goods/retail. Remove the Product block, or merge the single review into the SoftwareApplication block.

### B2. Self-serving review markup risk
Both blocks carry `aggregateRating: 4.7 / 586`. Visible review content on the page confirms only one testimonial (Mike Rodriguez). 586 reviewCount with one visible review is a self-serving review markup violation per Google's policy ("Review and rating content must be readily visible to users on the page"). Either expose the underlying reviews on the page, or reduce `reviewCount` to what is actually visible/citable.

### B3. WebSite.name is keyword-stuffed
`name: "HVAC Service Software & Mobile App - Scheduling, Dispatching"` — should be the brand name. Use `alternateName` for variants, not the reverse.

**Fix:**
```json
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "url": "https://ductarchitect.com/",
  "name": "Duct Architect",
  "alternateName": "Duct Architect Pro",
  "potentialAction": {
    "@type": "SearchAction",
    "target": "https://ductarchitect.com/search?q={search_term_string}",
    "query-input": "required name=search_term_string"
  }
}
```

### B4. HowTo on calculator page is deprecated
`/free-hvac-duct-size-calculator` uses HowTo. **Google removed HowTo rich results in September 2023.** It is harmless but confers no rich result benefit. Replace with `SoftwareApplication` (already present on that page — keep it) and remove HowTo. The page's FAQPage and SoftwareApplication blocks are correctly structured.

### B5. FAQPage on commercial homepage (Info-priority)
Google restricted FAQ rich results to government/healthcare in August 2023. The homepage FAQPage will not render rich results. Verified: the 5 questions are visible on the page, so the markup is valid and still useful for AI/LLM citation surfaces (ChatGPT, Perplexity, Google AI Overviews). **Keep it** — no removal needed, just don't expect SERP stars.

### B6. Plan page has no schema at all
`/plan` shows tiered pricing ($1, $6, $8, $16) and a FAQ section but ships zero JSON-LD. Significant missed opportunity (see C3).

---

## C. Recommended Schemas to Add

### C1. Organization (sitewide, homepage)
```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Duct Architect",
  "url": "https://ductarchitect.com/",
  "logo": "https://ductarchitect.com/logo.png",
  "sameAs": [
    "https://www.linkedin.com/company/ductarchitect",
    "https://twitter.com/ductarchitect",
    "https://www.facebook.com/ductarchitect"
  ],
  "contactPoint": {
    "@type": "ContactPoint",
    "contactType": "customer support",
    "email": "support@ductarchitect.com",
    "availableLanguage": ["English"]
  }
}
```

### C2. BreadcrumbList (inner pages)
```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://ductarchitect.com/"},
    {"@type": "ListItem", "position": 2, "name": "Blog", "item": "https://ductarchitect.com/blog"},
    {"@type": "ListItem", "position": 3, "name": "HVAC Load Calculation Software"}
  ]
}
```

### C3. Plan page — Product with Offer variants
```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Duct Architect Pro",
  "description": "HVAC field service management software with scheduling, dispatching, and mobile app.",
  "brand": {"@type": "Brand", "name": "Duct Architect"},
  "offers": [
    {"@type": "Offer", "name": "Starter", "price": "1", "priceCurrency": "USD", "url": "https://ductarchitect.com/plan", "availability": "https://schema.org/InStock"},
    {"@type": "Offer", "name": "Growth", "price": "6", "priceCurrency": "USD"},
    {"@type": "Offer", "name": "Pro", "price": "8", "priceCurrency": "USD"},
    {"@type": "Offer", "name": "Enterprise", "price": "16", "priceCurrency": "USD"}
  ]
}
```
Verify the actual plan names and per-seat/per-month modifiers; add `priceSpecification` with `unitText: "MONTH"` if billing is monthly.

### C4. Article on blog posts (replace the empty stub)
```json
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "HVAC Load Calculation Software for Engineers & Consultants",
  "image": "https://ductarchitect.com/blog/hvac-load-calc-hero.jpg",
  "datePublished": "2025-XX-XXT09:00:00-05:00",
  "dateModified": "2026-05-07T09:00:00-05:00",
  "author": {"@type": "Person", "name": "Author Name", "url": "https://ductarchitect.com/authors/..."},
  "publisher": {
    "@type": "Organization",
    "name": "Duct Architect",
    "logo": {"@type": "ImageObject", "url": "https://ductarchitect.com/logo.png"}
  },
  "mainEntityOfPage": "https://ductarchitect.com/blog/hvac-load-calculation-software"
}
```

### C5. ItemList for blog index
On `/blog`, add an `ItemList` enumerating recent posts (`url`, `name`, `position`) — improves crawl discovery and AI citation grouping.

---

## Priority Order
1. **A1** (invalid applicationCategory) — fix today
2. **A2** (empty Article schema) — fix today
3. **B1 + B2** (dedupe ratings, justify reviewCount) — this week
4. **B3** (WebSite name) — this week
5. **C1** (Organization) — this week
6. **C3** (plan page Offer) — next sprint
7. **C2, C4, C5** (breadcrumbs, real Article, ItemList) — next sprint
8. **B4** (drop HowTo) — cleanup

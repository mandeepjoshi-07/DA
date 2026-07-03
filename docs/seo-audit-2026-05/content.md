# ductarchitect.com — Content Quality & E-E-A-T Audit

Date: 2026-05-07
Method: Curl sampling of 11 URLs, JSON-LD parsing, manual content review against Google QRG (Sept 2025).

---

## Headline Verdict

**Overall Content Quality Score: 38 / 100**
**AI Citation Readiness: 42 / 100**
**E-E-A-T Composite: 28 / 100 (Low)**

The site presents the surface markers of a mature SaaS (schema, blog cadence, FAQ, calculator), but multiple high-impact trust signals appear either fabricated, generic, or unverifiable. Per the September 2025 QRG, this profile is consistent with "Low" to "Lowest" trust on YMYL-adjacent commercial intent pages.

---

## Page-by-Page Content Inventory

| URL | Words | H1 | Schema | Author | Pub Date |
|---|---:|---|---|---|---|
| `/` (Home) | 1,291 | 1 | SoftwareApplication + AggregateRating + Product + FAQ | n/a | n/a |
| `/features` | 712 | 0 (missing) | none | n/a | n/a |
| `/about` | 890 | 1 | AboutPage + Corporation + Person + FAQ | n/a | n/a |
| `/plan` (pricing) | 920 | 1 | none | n/a | n/a |
| `/blog` (hub) | 986 | 1 | none | n/a | n/a |
| `/faq` | 264 | 0 (missing) | none | n/a | n/a |
| `/free-hvac-duct-size-calculator` | 836 | 1 | HowTo + FAQ + SoftwareApplication + AggregateRating | n/a | n/a |
| `/blog/hvac-load-calculation-software` | 1,877 | 2 (dup) | Article (author name="") | "Super Admin" | Jan 23, 2026 |
| `/blog/components-of-an-hvac-system…` | 1,504 | 2 (dup) | none | "Super Admin" | Jan 20, 2026 |
| `/blog/hvac-industry-trends-2026` | 1,499 | 1 | FAQPage only | "Super Admin" | Jan 16, 2026 |
| `/blog/best-crm-for-home-services…` | 1,575 | 2 (dup) | Article (author=Org) | "Super Admin" | Mar 10, 2026 |

Word counts meet QRG topical-coverage floors for blog posts (>1,500) but the **/features**, **/faq**, and **/plan** pages are thin or borderline relative to their commercial intent.

---

## E-E-A-T Breakdown

### Experience (Score: 1 / 20) — Critical Failure
- No first-hand product screenshots embedded as content (verified: hero uses `/hero_image.png`; no in-context UI walkthroughs visible).
- No customer case studies with verifiable outcomes — every "testimonial" is a single quote with a stat.
- No founders' personal narrative. About page references "founders, seasoned HVAC professionals" but **never names them**, despite JSON-LD declaring an `AboutPage > Person` schema.
- "Trusted by 5,000+ HVAC contractors worldwide" appears site-wide with no logos of actual contractor companies, no case-study links, no industry-association memberships.

### Expertise (Score: 8 / 25) — Weak
- Blog technical content (load calc, components, trends) is reasonably accurate at the surface level — uses correct vocabulary (VRF/VRV, Manual J, BTU, refrigerant cycle) — but lacks proprietary diagrams, calculations, or worked examples.
- All four blog posts are bylined to **"Super Admin"** — a default CMS placeholder, not a credentialed author. JSON-LD on `blog1` literally exposes `"author":{"@type":"Person","name":""}` (empty string). This is a major QRG red flag for unattributed content on a topic adjacent to engineering safety.
- No author bio pages, no LinkedIn links, no PE/HVAC certifications cited, no editorial-review process disclosed.

### Authoritativeness (Score: 4 / 25) — Critical Failure
- No external citations on technical posts (e.g., ASHRAE, ACCA Manual J, DOE, AHRI). The "HVAC Industry Trends 2026" post asserts market growth claims without sourcing a single research firm.
- No press, no awards, no third-party reviews linked (Capterra, G2, GetApp profiles are not referenced).
- No backlink-building artifacts (original research, free reports, downloadable whitepapers).
- The CRM comparison post (`/blog/best-crm…`) reviews ServiceTitan, Jobber, Housecall Pro, FieldEdge — but with the publisher's own SoftwareApplication schema injected alongside competitors, suggesting self-promotional framing rather than independent analysis.

### Trustworthiness (Score: 6 / 30) — Critical Failure
This is the most damaging dimension and the one most likely to trigger algorithmic suppression.

1. **Aggregate rating likely fabricated.** Homepage and calculator JSON-LD declare `ratingValue: 4.7, reviewCount: 586` for "Duct Architect Pro." There is **zero on-page substantiation** — no Capterra/G2/Trustpilot widget, no link to a reviews source, no breakdown by star count. Schema.org guidance and Google's review-snippet policy require ratings to be verifiable. This is the textbook pattern Google explicitly downranks and can trigger manual structured-data spam actions.
2. **Stock-photo "team" and "customers."** All hero/team imagery preloads from `images.unsplash.com` with query strings literally encoding `female`, `business`, `construction`, `mature%20business`, `professional` — i.e. generic stock searches. The homepage preloads 5+ such images; the pricing page reuses the same set. Using stock imagery as decoration is fine; using it to depict supposed team members or specific contractor customers is an inauthenticity signal under QRG section on deceptive page purpose.
3. **Testimonials read as fabricated.** Names like "Mike Rodriguez / Rodriguez HVAC Services / Phoenix, AZ" and "Sarah Thompson / Elite Comfort Solutions / Dallas, TX" pair generic American names with generic city/company strings. None link to a company website, LinkedIn, or external review. The same "Mike Rodriguez" appears as the sole `Review` object inside Product schema on the homepage.
4. **NAP inconsistency.** Only contact data: `support@ductarchitect.com` and `+91 9251643282` (an Indian mobile number). No physical address, no registered company name, no "About > Company info" entity. The site simultaneously claims "trusted by 5,000+ HVAC contractors" implicitly in the US (Phoenix/Dallas/Chicago/NY testimonials) while operating from an unbranded Indian mobile contact — a major NAP/operating-jurisdiction mismatch.
5. **No legal pages observed in nav** (Privacy, Terms, Refund) — not surfaced through the sampled pages.

---

## Originality / AI-Generated Content Assessment

Per the Sept 2025 QRG markers for low-quality AI content:

| Marker | Observed |
|---|---|
| Generic phrasing, no specificity | Yes — "revolutionizing how professionals…", "transforming the industry," "cutting-edge technology" appear repeatedly verbatim across pages |
| Repetitive structure across pages | Yes — identical "Trusted by over 5,000+ HVAC contractors worldwide" block appears on home, features, plan, faq, calculator, blog hub, and blog posts |
| No first-hand experience signals | Yes — no "we tested," no original benchmarks, no proprietary data |
| Factual claims without sources | Yes — every market-size and trend claim in `hvac-industry-trends-2026` is unsourced |
| Default CMS author byline | Yes — "Super Admin" on all four blog posts |
| Empty schema author name | Yes — `blog1` has `"author":{"name":""}` |

The blog content is plausible and topically aligned, but the combination of "Super Admin" byline, no citations, no original imagery, identical boilerplate footers, and unsourced statistics is a textbook profile of LLM-generated content published without editorial oversight.

---

## AI Citation Readiness (42 / 100)

Strengths:
- FAQPage schema present on home, about, calculator, trends, CRM posts (good for AI Overviews).
- HowTo schema on the calculator page (well-structured for tool snippets).
- Clear definitional ledes on blog posts (e.g., "Home service businesses such as HVAC and plumbing companies use CRM software to manage…") — quotable.
- Headings hierarchy is mostly scannable.

Weaknesses (prevent citation):
- **Trust gating.** LLMs (Perplexity, Gemini, ChatGPT search) increasingly weight publisher trust. With "Super Admin" authorship, no sources, and stock-photo team, these pages are unlikely to be cited even when retrieved.
- **Duplicate H1s** on three of four blog posts confuse extractors.
- **Missing H1** on `/features` and `/faq` reduces topical anchoring.
- **No LastReviewed / dateModified** in Article schema — freshness signals absent.
- **Stat claims un-sourced** — AI engines preferentially cite content that attributes numbers (DOE, ASHRAE, Statista). None of the trend or market figures are attributed.
- AggregateRating without verifiable basis may cause Google to strip rich-result eligibility, removing one of the few citation hooks.

---

## Specific Improvement Recommendations (Priority Order)

1. **Remove or substantiate the 4.7 / 586 rating immediately.** Either (a) link to a real third-party review profile (Capterra/G2) and embed verifiable widget, or (b) strip `aggregateRating` from `SoftwareApplication`, `Product`, and calculator schema. Continued use without source risks structured-data manual action.
2. **Replace "Super Admin" with named authors** who have real bios, LinkedIn profiles, HVAC credentials (NATE, ACCA, PE) where applicable. Add author archive pages. Fix empty `author.name` in `blog1` Article schema.
3. **Replace Unsplash stock photos** used as team/contractor imagery with either real team photos or clearly captioned illustrations. Stock people on a "Trusted by contractors" carousel implies false provenance.
4. **Publish a real Company page** with legal entity name, registered address, founding team names, and matching contact details. Reconcile the Indian phone number with the US-centric testimonial geography (or disclose the global team structure).
5. **Add citations to all technical posts.** Reference ASHRAE 62.1, ACCA Manual J/D/S, DOE energy data, AHRI standards. This single change disproportionately improves both E-E-A-T and AI citation rates.
6. **Convert testimonials into verifiable case studies** with company logos, linked websites, named roles, and signed approval. Or remove them.
7. **Fix structural issues**: add H1 to `/features` and `/faq`; deduplicate H1s on blog posts; add `dateModified` to Article schema; expand `/faq` from 264 words to a proper Q&A library.
8. **Add Organization schema sitewide** with `sameAs` pointing to verified social/review profiles, plus `ContactPoint` with a matching corporate phone number.
9. **Embed real product screenshots** (load calc UI, duct design canvas, invoice flow) as inline content on `/features` — currently the page is 712 words with no first-hand product proof.
10. **Add a transparent "How we test / How we review" disclosure** on the CRM comparison post, since the publisher is itself a competitor in that list.

---

## E-E-A-T Score Summary

| Factor | Weight | Score | Weighted |
|---|---:|---:|---:|
| Experience | 20% | 1 / 20 | 1.0 |
| Expertise | 25% | 8 / 25 | 8.0 |
| Authoritativeness | 25% | 4 / 25 | 4.0 |
| Trustworthiness | 30% | 6 / 30 | 6.0 |
| **Total** | **100%** | | **19 / 100 raw, 28 / 100 normalized** |

Bottom line: the content layer is the binding constraint on this site's organic and AI-citation performance. Schema and word counts are fine; trust signals are not. Until the testimonials, ratings, and authorship are made verifiable, additional content production will yield diminishing returns.

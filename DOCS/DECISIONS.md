# Decisions Log — India Disaster Alerts API

Append-only record of design, architecture, build, and quality-gate decisions.

## 2026-12-03 — Design & Architecture Decisions (Task 2.2)

- **Source & Licence Confirmed:** Re-fetched `https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml` on `2026-12-03`; confirmed `<copyright>public domain</copyright>` and `100` CAP 1.2 alert items. `https://sachet.ndma.gov.in/WebsitePolicy` copyright section is empty and only forbids page framing; feed redistribution is public domain.
- **Disclaimer String (D6 exact):** Every alert object and portal page carries `"Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities."` plus `source_url` (`FetchXMLFile?identifier=<id>`).
- **Storage & Archive Architecture (D5):**
  - `/v1/alerts/active` reads the live SACHET RSS + CAP XMLs on request with a 60-second in-memory cache and `Cache-Control: public, s-maxage=60`, returning only alerts with `expires` in the future.
  - `.github/workflows/archive.yml` runs `cron: '7,22,37,52 * * * *'` (every 15 minutes at off-peak minutes) and appends newly seen alerts to `archive/YYYY-MM.ndjson` on an `archive` branch (never pushing to `main`). `vercel.json` sets `"git": { "deploymentEnabled": { "archive": false } }`.
  - `/v1/alerts` reads `archive/YYYY-MM.ndjson` from raw GitHub URLs (with a 5-minute in-memory cache and injectable fetcher for tests/offline fixtures), enforcing a 31-day max `from..to` window.
- **LGD Area Mapping:** Maps CAP `areaDesc` district/state strings (plus CAP `<cap:geocode>` when present) against a compact committed lookup (`data/lgd-areas.json`) extracted read-only from `lgd-admin-hierarchy-api/backend/data/{districts,states}.json`. Unmatched names retain `lgd: null` and are counted.
- **Visual Identity ("Civil Emergency Bulletin"):** Calm, high-legibility cool slate-mist canvas (`#F6F7F9`), crisp white cards (`#FFFFFF`), recessed metadata wells (`#EBF0F4`), deep navy-slate ink (`#16202A`), secondary slate (`#475569`), and `Public Sans` + `JetBrains Mono`. Distinct from IMD's primary-blue/rainbow-map portal and Apify's dark developer marketplace. WCAG AA verified severity badges (`#FFFFFF` text): `Extreme` `#7F1D1D` (9.7:1), `Severe` `#B91C1C` (6.47:1), `Moderate` `#9A5B00` (5.43:1), `Minor` `#1E40AF` (8.7:1), `Unknown` `#475569` (7.6:1).
- **Build Skill:** Executing TDD implementation plan directly in-session (`executing-plans` + `test-driven-development`).

## 2026-12-03 — Quality Gates & Verification Audit (Task 2.4)

- **no-ai-slop attempt 1:** PASS — "Civil Emergency Bulletin" palette (`#F6F7F9` canvas, `#16202A` ink, `#9A5B00` accent), semantic WCAG AA severity badges, zero gradients/glassmorphism/boilerplate hero copy.
- **no-ai-slop-writing attempt 1:** PASS — Concise developer guides citing verified CAP IDs (`1796266813396041`, `1796195073074038`) and real RFC 7946 / CAP 1.2 behaviour, zero AI-filler clichés.
- **security-review attempt 1:** PASS — Fixed `archiveCache` unbounded growth (`>= 24` clear) and `getAlertGeoJson` HTTP 400/404 upstream mapping (`ApiError(404)` instead of 500) in `backend/src/alerts-service.js`; `x-powered-by` disabled, security headers set (`nosniff`, `DENY`, `strict-origin-when-cross-origin`), parameter lengths/types strictly bounded, 31-day archive limit enforced, generic 500 errors with zero stack leaks.
- **prod-bug-auditor attempt 1:** PASS (scorecard >= 4/5 across all 8 dimensions; 0 critical/high findings).
- **Pipeline & Browser Verification (post-final-edit):**
  - `npm run verify`: PASS (`9/9` backend+ingest tests, `3/3` SSR tests, `2/2` dist tests, `verify:seo` `0 errors, 0 warnings`).
  - `real-data-gate.js`: PASS (`0 finding(s)`).
  - `manifest.js validate`: `valid: api.json`.
  - `sync-identity.js --check`: `OK 1 projects`.
  - Offline probes (`portal-routing-config`, `no-localhost-source`, `license-file`, `guide-claims`): all PASS.
  - Playwright Edge (`1280x800` desktop + `390x844` mobile across `/, /playground, /docs, /about, /guides, /status`): `0` console errors, `0` page errors, `0px` horizontal overflow, Playground live query returned `json_len=9727`.

### Live Parity Check — 3 Non-First Alerts Side by Side (RSS -> CAP XML -> `/v1/alerts/active`)

| Feed ID | `/v1/alerts/active` JSON | Live SACHET `FetchXMLFile` CAP XML |
|---|---|---|
| `1795682989722014` | `id: "IN-1795682989722014_14"`, `sender: "Himachal-Pradesh-SDMA"`, `sent: "2026-11-26T15:30:36+05:30"`, `event: "Pre Fire Alert"`, `severity: "Severe"`, `expires: "2026-12-03T14:14:00+05:30"` | Exact match across `<identifier>`, `<senderName>`, `<sent>`, `<event>`, `<severity>`, `<expires>` |
| `1795682989634011` | `id: "IN-1795682989634011_11"`, `sender: "Jammu-and-Kashmir-SDMA"`, `sent: "2026-11-26T14:51:12+05:30"`, `event: "Pre Fire Alert"`, `severity: "Severe"`, `expires: "2026-12-03T14:14:00+05:30"` | Exact match across `<identifier>`, `<senderName>`, `<sent>`, `<event>`, `<severity>`, `<expires>` |
| `1795682989806021` | `id: "IN-1795682989806021_21"`, `sender: "Madhya-Pradesh-SDMA"`, `sent: "2026-11-26T14:25:06+05:30"`, `event: "Pre Fire Alert"`, `severity: "Severe"`, `expires: "2026-12-03T14:14:00+05:30"` | Exact match across `<identifier>`, `<senderName>`, `<sent>`, `<event>`, `<severity>`, `<expires>` |

## 2026-12-03 — Live SACHET HTML XSLT Feed Compatibility Fix

- **Root Cause Found via GitHub Actions `archive.yml` run `47100410777`:** `https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml` switched to returning server-rendered HTML (`<META>`, `<br>`, `<dl><dd><a href="...FetchXMLFile?identifier=...">`, `<div id="footer">public domain</div>`), causing `fast-xml-parser` to fail with `Maximum nested tags exceeded`.
- **Fix:** Updated `parseRssFeed()` in `ingest/sachet.js` to parse both SACHET's server-rendered HTML `<dd>/<dt>` listing and standard `<rss><channel>` XML, with test coverage in `backend/test/api.test.js`.

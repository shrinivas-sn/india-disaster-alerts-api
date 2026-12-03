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

- **no-ai-slop attempt 1:** STARTED
- **no-ai-slop-writing attempt 1:** STARTED
- **security-review attempt 1:** STARTED
- **prod-bug-auditor attempt 1:** STARTED

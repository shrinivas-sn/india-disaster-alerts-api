# India Disaster Alerts API — Design Specification

Date: 2026-12-03
Slug: `india-disaster-alerts`

## 1. Domain & Problem Statement

NDMA SACHET publishes India's official Common Alerting Protocol (CAP 1.2) weather and disaster warnings from IMD regional centres and State Disaster Management Authorities (SDMAs). SACHET exposes only an RSS 2.0 feed of the latest ~100 alerts (`rss_india.xml`, `<copyright>public domain</copyright>`) plus per-alert CAP XML (`FetchXMLFile?identifier=<id>`) and polygon XML (`FetchPolygonXMLFile?identifier=<id>`).

Developers cannot easily filter active warnings by state, district, severity, or category, cannot consume alert polygons as GeoJSON without coordinate-order conversion (`lat,lon` -> `[lon, lat]`), and lose historical alerts once items roll off the 100-item RSS window.

## 2. Architecture & Data Flow (D5, D6)

- **Live Active Alerts (`/v1/alerts/active`):** Fetches `rss_india.xml` and per-alert CAP XMLs server-side on request with a 60-second in-memory cache and `Cache-Control: public, s-maxage=60`. Returns only alerts whose `expires` timestamp is in the future, filterable by `state`, `district`, `severity`, and `category`.
- **15-Minute Branch Archive (D5):** `.github/workflows/archive.yml` runs on `cron: '7,22,37,52 * * * *'` (off-peak minutes), fetches new alerts, appends them as NDJSON lines to `archive/YYYY-MM.ndjson` on an `archive` branch (only committing when new alert IDs exist). `vercel.json` sets `"git": { "deploymentEnabled": { "archive": false } }` so archive commits never trigger Vercel deploys.
- **Archive Endpoint (`/v1/alerts`):** Queries `archive/YYYY-MM.ndjson` over raw GitHub URLs (cached 5 minutes in memory; injectable fetcher for unit tests and local fixture fallback), bounded by a 31-day `from..to` cap.
- **LGD Mapping:** `ingest/area.js` resolves CAP `areaDesc` district/state names (and `<cap:geocode>` codes) to LGD state/district codes using a compact read-only table built from `lgd-admin-hierarchy-api/backend/data/{districts,states}.json`.
- **Life-Safety Disclaimer (D6 exact):** Every alert object carries `source_url` (`FetchXMLFile?identifier=<id>`) and `disclaimer`: `"Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities."`

## 3. API Surface (`/v1`)

1. `GET /` and `GET /health` — 200 API metadata, disclaimer, and live/archive status.
2. `GET /v1/alerts/active?state=&district=&severity=&category=&limit=` — Active unexpired alerts. Unknown `severity`/`state` returns `404` listing valid values.
3. `GET /v1/alerts?from=&to=&state=&event=&limit=` — Archived alerts (max 31-day span; `400 INVALID_RANGE` if exceeded).
4. `GET /v1/alerts/:id` — Single parsed CAP alert by identifier.
5. `GET /v1/alerts/:id/area.geojson` — Polygon GeoJSON `FeatureCollection` (`[lon, lat]` closed ring).
6. `GET /v1/senders` — Distinct issuing senders (IMD centres and SDMAs) with alert counts.

## 4. Visual Identity ("Civil Emergency Bulletin")

- **Palette:** Cool slate-mist canvas (`#F6F7F9`), crisp white bulletin cards (`#FFFFFF`), recessed metadata wells (`#EBF0F4`), deep navy-slate ink (`#16202A`), secondary slate (`#475569`), 1px `#CBD5E1` borders. Typography: `Public Sans` + `JetBrains Mono`.
- **Competitor Differentiation:** Calm, structured typography distinct from IMD's primary-blue dashboard (`mausam.imd.gov.in`) and Apify's dark marketplace listing.
- **WCAG AA Severity Scale (`#FFFFFF` text):**
  - `Extreme`: `#7F1D1D` (9.7:1)
  - `Severe`: `#B91C1C` (6.47:1)
  - `Moderate`: `#9A5B00` (5.43:1)
  - `Minor`: `#1E40AF` (8.7:1)
  - `Unknown`: `#475569` (7.6:1)

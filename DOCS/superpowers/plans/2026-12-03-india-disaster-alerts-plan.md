# India Disaster Alerts API — Implementation Plan

**Goal:** Build `india-disaster-alerts-api` (CAP/polygon/LGD parsers, `/v1` live+archive Express API, 15-minute `archive`-branch GitHub workflow, and prerendered React/Vite portal) to `prod-audit-passed`.

1. **Data Notes & Real CAP/Polygon Fixtures (`test/fixtures/`, `DOCS/DATA-NOTES.md`)**
   - Save 10 real CAP XML files + polygon XML files covering >=3 senders, English + Hindi alerts, and `Update` `msgType` (`1796266813396041` included).
   - Record dated `<copyright>public domain</copyright>` (`03/12/2026`) in `DOCS/DATA-NOTES.md`.
2. **Parsers & LGD Mapping (`ingest/cap.js`, `ingest/polygon.js`, `ingest/area.js`, `test/cap.test.js`)**
   - Write `test/cap.test.js` first (Karaikal `1796266813396041` assertions, Hindi byte-for-byte preservation, closed GeoJSON `[lon, lat]` polygon ring, `<10%` unmatched LGD areas).
   - Implement `parseCap(xml)`, `toGeoJSON(polygonXml)`, and LGD area matcher.
3. **Live/Archive Backend & Workflow (`backend/src/*`, `api/index.js`, `.github/workflows/archive.yml`, `backend/test/api.test.js`)**
   - Write `backend/test/api.test.js` first (expired exclusion, 404 on unknown severity listing `Extreme, Severe, Moderate, Minor, Unknown`, `area.geojson` `FeatureCollection`, `disclaimer` string on every alert).
   - Implement Express `/v1` API and archive fetcher/writer.
4. **Portal, SEO, GEO & Quality Gates (`frontend/*`, `vercel.json`)**
   - Build portal pages (`/`, `/playground`, `/docs`, `/guides`, `/guides/:slug`, `/status`, `/about`, `404.html`), sync creator identity, run `npm run verify`, `real-data-gate`, `no-ai-slop`, `no-ai-slop-writing`, `security-review`, `prod-bug-auditor`, browser/curl checks, and 3 non-first live RSS/CAP comparisons.

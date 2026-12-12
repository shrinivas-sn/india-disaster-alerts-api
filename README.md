# India Disaster Alerts API

Free, keyless JSON and GeoJSON REST API for official NDMA SACHET CAP 1.2 disaster and weather alerts across India.

Status: prod-audit-passed (awaiting owner deploy)

Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities.

## Endpoints

- `GET /` and `GET /health` — Service metadata, active alert count, and disclaimer
- `GET /v1/alerts/active?state=&district=&severity=&category=&limit=` — Unexpired SACHET alerts (60 s edge cache)
- `GET /v1/alerts?from=&to=&state=&event=&limit=` — Archived alerts from monthly NDJSON on `archive` branch (max 31 days)
- `GET /v1/alerts/:id` — Parsed CAP 1.2 alert with LGD area mappings
- `GET /v1/alerts/:id/area.geojson` — Polygon GeoJSON `FeatureCollection` (`[lon, lat]`)
- `GET /v1/senders` — Distinct IMD and SDMA issuers

## Setup and Verification

```bash
npm install
npm run verify
```

## Licence

- Code: [MIT](LICENSE)
- Data: NDMA SACHET CAP Feed ([sachet.ndma.gov.in](https://sachet.ndma.gov.in/)), RSS `<copyright>public domain</copyright>`.

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://india-disaster-alerts-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://india-disaster-alerts-api.vercel.app/about#more-apis).
<!-- identity:end -->

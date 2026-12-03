# Candidate: India Disaster & Weather Alerts (NDMA SACHET CAP) API

Researched 2026-12-03 by `api-idea-scout` (discovery mode). Area: environment, weather and disaster (0 rows before this one).

## Idea

Keyless JSON (and GeoJSON) for the official NDMA SACHET alerts. These are Common Alerting Protocol (CAP 1.2) warnings issued by IMD regional centres and State Disaster Management Authorities. The API filters them by state, district, hazard, severity and time, keeps an archive, and returns alert polygons. SACHET publishes only an RSS feed of the last ~100 alerts plus one CAP XML file per alert.

**Named user:** a developer adding "active weather warnings for my district" to a farming, travel, logistics or Home Assistant app. Thejesh GN built a district IMD-alert tool and wrote that he wants "a JSON output in case in the future I want to plugin it to HomeAssistant or alert system" ([2024-09-11 post](https://thejeshgn.com/2024/09/11/simple-imd-alerts/)). DataMeet also has an "IMD Alerts" thread ([link](https://groups.google.com/g/datameet/c/U70pzPq2X1E/m/2KY7n6fbAQAJ)).

## Data source

- **Feed:** `https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml` (RSS 2.0; 100 items, spanning 2026-11-26 to 2026-12-03 when fetched).
- **Per-alert CAP XML:** `https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=<id>`.
- **Polygons:** `FetchPolygonXMLFile?identifier=<id>`, linked from each CAP `<parameter>`.
- Senders seen: IMD Chennai (53), Andhra Pradesh SDMA (13), IMD Thiruvananthapuram (8), IMD Kolkata (5), IMD Chandigarh (5), and others. All 100 were category `Met`.

### Three real records (fetched 2026-12-03)

| pubDate (GMT) | sender | headline (truncated) |
|---|---|---|
| Thu, 03 Dec 2026 03:02:16 | IMD Chennai | Light to Moderate Rain with Thunderstorm and Lightning is likely to occur at isolated places over Ariyalur, Mayiladuthurai, Nagapattinam… |
| Mon, 30 Nov 2026 07:36:06 | IMD Kolkata | Squally weather with strong surface wind 40-50 Kmph gusting to 60 kmph very likely along and off Andaman and Nicobar coast… |
| Thu, 26 Nov 2026 00:51:50 | IMD Dehradun | (Hindi) dense fog likely at isolated places over Tehri, Pauri, Haridwar… in next 3 hours |

The full CAP XML for identifier `1796266813396041` has `sender Puducherry-SDMA`, `event Moderate Rain`, `severity Moderate`, `urgency Expected`, `certainty Possible`, `effective 2026-12-03T08:18:00+05:30`, `expires 2026-12-03T11:00:00+05:30`, and `areaDesc Karaikal district of Puducherry`.

Format: XML (RSS + CAP 1.2), served to a plain script with no login and no CAPTCHA.

## License findings

- The feed itself declares `<copyright>public domain</copyright>` on the exact ingestion path (`rss_india.xml`).
- `https://sachet.ndma.gov.in/WebsitePolicy` (last updated 15 Oct 2026) has a "Copyright policy" heading with no text under it. Its hyperlinking policy says "we do not permit our pages to be loaded into frames on your site". That applies to framing pages, not to redistributing feed data.
- CAP is an OASIS standard designed for re-broadcast; SACHET exists to spread alerts.
- **Result:** pass, resting on the feed's own public-domain declaration. Ask the build to also save a dated copy of the RSS `<copyright>` element in `DOCS/DATA-NOTES.md`.

## Duplication check

- public-apis README: no disaster-alert, CAP, NDMA or IMD-warning entry.
- Apify "Alerts Radar" includes NDMA alerts but is paid ($2 per 1,000 alerts).
- The thejeshgn tool outputs HTML only. No GitHub repo exposes SACHET as JSON.
- IMD's own `api.imd.gov.in` warning endpoints need registration and IMD's terms (the city API needs IP whitelisting).
- **Result:** pass.

## Update cadence

Alerts are issued continuously (~14 a day in the sample; far more during cyclones and the monsoon), and each expires within hours. Design for that:
- `/v1/alerts/active` reads the RSS live on request with a 60-second edge cache, so it is never more than a minute behind SACHET.
- A cron every 15 minutes (off-peak minute) archives new CAP files, because the RSS keeps only the last ~100.

This is not streaming; a polled feed is enough. Result: pass.

## Scope sketch (v1)

1. `GET /v1/alerts/active?state=&district=&severity=&category=`
2. `GET /v1/alerts?from=&to=&state=&event=`: the archive.
3. `GET /v1/alerts/:id`: the parsed CAP alert.
4. `GET /v1/alerts/:id/area.geojson`: the polygon converted to GeoJSON.
5. `GET /v1/senders`, and `/health`.

The value beyond the raw file: CAP XML becomes flat JSON, area descriptions are mapped to LGD state and district codes (the pipeline already owns `lgd-admin-hierarchy-api`), polygons become GeoJSON, Hindi and other-language alerts are kept alongside, and there is a history the source drops. Size is about the same as mandi-api.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source exists & redistributable | pass (feed declares public domain) |
| 2 | Not already well served | pass |
| 3 | Sane cadence | pass (live read + 15-min archive) |
| 4 | Buildable v1 | pass |
| 5 | Awesome-list fit | pass |
| 6 | Demand (proposal) | partial: one dated developer post, one DataMeet thread, one paid Apify actor |
| 7 | Value over file | pass |

## Verdict: go

Life-safety note for the build: every response must carry the source `sent` and `expires` times and link to the official alert, and the portal must say it mirrors SACHET and is not an official warning channel.

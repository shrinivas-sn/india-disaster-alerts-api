# Data Notes — India Disaster Alerts API

Verified on **2026-12-03** (`03/12/2026`).

## 1. Feed Copyright Verification

Fetched `https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml` on `03/12/2026`:

- **Total RSS items:** `100`
- **Verbatim RSS `<copyright>` element:**
  ```xml
  <copyright>public domain</copyright>
  ```
- **Hyperlinking/Website Policy:** `https://sachet.ndma.gov.in/WebsitePolicy` forbids framing SACHET HTML pages; its Copyright Policy heading is empty, and the RSS feed itself declares `public domain` for CAP redistribution.

## 2. Committed CAP + Polygon Fixtures (`test/fixtures/`)

Ten real alerts and their corresponding polygon XMLs fetched from SACHET on `03/12/2026`:

1. `1796266813396041` — `Puducherry-SDMA` (`Update`, `en-IN`, `Moderate Rain`, `Karaikal district of Puducherry`)
2. `1796266810466007` — `IMD-Chennai` (`Alert`, `en-IN`, `Ariyalur... districts of Tamil Nadu`)
3. `1796223654729040` — `Ladakh-SDMA` (`Alert`, `en-IN`, `Kargil,Leh Ladakh districts of Ladakh`)
4. `1796195073074038` — `Andaman-and-Nicobar-SDMA` (`Update`, `HI` Hindi, `Nicobars,North And Middle Andaman,South Andamans districts of Andaman and Nicobar Islands`)
5. `1796142299019029` — `Maharashtra-SDMA` (`Update`, `en-IN`, `Dharashiv,Latur,Solapur districts of Maharashtra`)
6. `1796132687644029` — `Maharashtra-SDMA` (`Update`, `en-IN`, `Pune district of Maharashtra`)
7. `1796085432555036` — `Punjab-SDMA` (`Update`, `en-IN`, `Amritsar,Gurdaspur districts of Punjab`)
8. `1795798149677006` — `Kerala-SDMA` (`Update`, `en-IN`, `Kasaragod district of Kerala`)
9. `1795781897014029` — `Maharashtra-SDMA` (`Update`, `en-IN`, `Kolhapur,Sindhudurg districts of Maharashtra`)
10. `1795654079613009` — `Uttarakhand-SDMA` (`Update`, `en-IN`, `Tehri, Pauri, Haridwar, Almora, Nainital, Champawat, US Nagar, Bageshwar, Pithoragarh`)

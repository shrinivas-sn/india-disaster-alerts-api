import snapshot from '../generated/snapshot.json';

export const GUIDES = [
  {
    id: 'filtering-active-sachet-alerts-by-district',
    title: 'Filtering Active SACHET Alerts by State, District, and Severity',
    seoTitle: 'Filter Active SACHET Alerts — India Disaster Alerts API',
    summary:
      'How /v1/alerts/active maps CAP areaDesc strings to LGD codes, preserves multilingual info blocks, and excludes expired warnings.',
    date: '2026-12-03',
    readTime: '4 min read',
    sections: [
      {
        heading: 'Live feed filtering and LGD enrichment',
        paragraphs: [
          'GET /v1/alerts/active fetches the public-domain NDMA SACHET RSS feed and resolves each alert CAP XML with a 60-second edge cache. Any alert whose expires timestamp has passed is excluded from the active list.',
          'Each CAP area block is matched against India Local Government Directory (LGD) state and district codes so applications can filter by state or district consistently even when CAP areaDesc formatting varies across IMD centres and state SDMAs.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/alerts/active?severity=Moderate&limit=2"`,
        responseSnippet: `{
  "success": true,
  "data": [
    {
      "id": "IN-1796266813396041_41",
      "feedId": "1796266813396041",
      "sender": "Puducherry-SDMA",
      "msgType": "Update",
      "source_url": "https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796266813396041",
      "disclaimer": "Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities.",
      "info": [
        {
          "language": "en-IN",
          "category": "Met",
          "event": "Moderate Rain",
          "severity": "Moderate",
          "expires": "2026-12-03T11:00:00+05:30"
        }
      ]
    }
  ]
}`,
      },
      {
        heading: 'Multilingual alerts and life-safety attribution',
        paragraphs: [
          'Many SDMA bulletins publish separate CAP info blocks in regional languages or Hindi alongside English. For example, alert 1796195073074038 from Andaman-and-Nicobar-SDMA carries both HI and en-IN info blocks.',
          'Every response item includes sent, expires, source_url, and the mandatory mirror disclaimer so downstream apps always link back to the official SACHET record.',
        ],
      },
    ],
  },
  {
    id: 'alert-polygons-geojson-and-branch-archive',
    title: 'Fetching Alert Polygons as GeoJSON and Querying the Archive',
    seoTitle: 'Alert GeoJSON & Archive Guide — India Disaster Alerts API',
    summary:
      'Converting SACHET lat,lon polygon XML into RFC 7946 [lon, lat] GeoJSON FeatureCollections and querying 15-minute monthly NDJSON archives.',
    date: '2026-12-03',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Polygon coordinate order conversion',
        paragraphs: [
          'CAP 1.2 polygon strings encode points as latitude,longitude pairs, whereas GeoJSON requires [longitude, latitude] arrays with closed rings where the first and last coordinate match.',
          'Calling GET /v1/alerts/:id/area.geojson fetches FetchPolygonXMLFile for that alert, swaps every coordinate pair to [lon, lat], closes any open ring, and returns a standard GeoJSON FeatureCollection.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/alerts/1796266813396041/area.geojson"`,
        responseSnippet: `{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "identifier": "IN-1796266813396041_41", "polygonIndex": 0 },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[79.85302, 10.937997], [79.852951, 10.936679]]]
      }
    }
  ]
}`,
      },
      {
        heading: 'Querying archived alerts across 31-day windows',
        paragraphs: [
          'Because the SACHET RSS feed keeps only the latest ~100 alerts, a scheduled workflow appends unseen alerts every 15 minutes to archive/YYYY-MM.ndjson on a dedicated non-deploying archive branch.',
          'Use GET /v1/alerts?from=<iso>&to=<iso>&state=&event= to query historical alerts across up to 31 days per request.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/alerts?from=2026-12-01T00:00:00Z&to=2026-12-03T23:59:59Z&limit=5"`,
      },
    ],
  },
  {
    id: 'monitoring-imd-and-sdma-senders-with-cap',
    title: 'Inspecting Official IMD and SDMA Issuers via /v1/senders',
    seoTitle: 'IMD & SDMA Issuers Guide — India Disaster Alerts API',
    summary:
      'Discover active issuing meteorological centres and state SDMAs on SACHET and inspect individual CAP 1.2 records cleanly.',
    date: '2026-12-03',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Listing issuers with GET /v1/senders',
        paragraphs: [
          'Each SACHET alert originates from either an India Meteorological Department regional centre or a State Disaster Management Authority such as Puducherry-SDMA or Maharashtra-SDMA.',
          'Every item retains its source_url linking directly to the official SACHET FetchXMLFile record and excludes non-CAP advisories or custom weather forecasts, reminding developers that this API is a mirror and not an official life-safety command channel.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/senders"`,
      },
      {
        heading: 'Fetching one CAP bulletin by identifier',
        paragraphs: [
          'Pass either the feed identifier or composite CAP identifier to GET /v1/alerts/:id to retrieve parsed headline, instruction, effective/expires timestamps, and mapped LGD district codes.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/alerts/1796266813396041"`,
      },
    ],
  },
  {
    id: 'what-is-ndma-sachet',
    title: 'NDMA SACHET: What It Is and How to Read Its Alerts',
    seoTitle: 'What Is NDMA SACHET? Full Form, Portal and Alerts',
    summary: `What NDMA SACHET is, who sends Common Alerting Protocol (CAP 1.2) warnings, and how to query ${snapshot.meta.alert_count} snapshot alerts across ${snapshot.meta.sender_count} senders as JSON.`,
    date: '2026-12-12',
    readTime: '4 min read',
    sections: [
      {
        heading: 'What is NDMA SACHET?',
        paragraphs: [
          'SACHET (https://sachet.ndma.gov.in/) is the National Disaster Alert Portal operated by India\'s National Disaster Management Authority (NDMA, https://ndma.gov.in/, checked 12/12/2026) on the ITU Common Alerting Protocol (CAP 1.2) standard.',
          'Developed indigenously by the Centre for Development of Telematics (C-DOT) as India\'s integrated pan-India public alert platform, SACHET disseminates geo-targeted weather and hazard warnings (cyclones, floods, heavy rain, lightning, avalanches, tsunamis) across 12+ Indian languages via SMS, cell broadcast, mobile apps, and the public web portal.',
        ],
      },
      {
        heading: 'Who issues alerts and how /v1/senders lists them',
        paragraphs: [
          `Alerts originate only from authorized government agencies—including IMD centres, the Central Water Commission (CWC), INCOIS, DGRE, Forest Survey of India (FSI), and State/UT Disaster Management Authorities (SDMAs). In the current build snapshot, there are ${snapshot.meta.alert_count} alerts across ${snapshot.meta.sender_count} senders and ${snapshot.meta.state_count} states and UTs.`,
          'Every item exposed by GET /v1/senders and GET /v1/alerts/active carries its direct official SACHET FetchXMLFile source_url and mandatory mirror disclaimer, reminding developers that official life-safety actions must follow local authorities and the linked SACHET record.',
        ],
        code: `curl -s "https://india-disaster-alerts-api.vercel.app/v1/senders"`,
      },
    ],
  },
];

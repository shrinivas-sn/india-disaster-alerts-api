import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { DISCLAIMER_TEXT } from "../src/alerts-service.js";
import { parseCap } from "../../ingest/cap.js";
import { mapAreasToLgd } from "../../ingest/area.js";
import { parseRssFeed } from "../../ingest/sachet.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(__dirname, "..", "..", "test", "fixtures");

function loadFixtureAlerts() {
  const capFiles = fs.readdirSync(fixturesDir).filter((f) => f.endsWith(".cap.xml")).sort();
  return capFiles.map((file) => {
    const ident = file.replace(".cap.xml", "");
    const raw = fs.readFileSync(path.join(fixturesDir, file), "utf8");
    const parsed = parseCap(raw);
    return {
      ...parsed,
      feedId: ident,
      source_url: `https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=${ident}`,
      info: parsed.info.map((info) => ({
        ...info,
        areas: mapAreasToLgd(info.areas),
      })),
    };
  });
}

async function withServer(options, fn) {
  const alerts = loadFixtureAlerts();
  const fetcher = {
    async fetchActiveAlerts() {
      return { fetchedAt: "2026-12-03T04:00:00.000Z", copyright: "public domain", alerts };
    },
    async fetchPolygonXml(ident) {
      const polyPath = path.join(fixturesDir, `${ident}.polygon.xml`);
      if (!fs.existsSync(polyPath)) return null;
      return fs.readFileSync(polyPath, "utf8");
    },
    async fetchArchiveMonth() {
      return alerts.map((a) => JSON.stringify(a)).join("\n") + "\n";
    },
  };
  const { app } = createApp({
    fetcher,
    now: () => new Date(options.nowIso || "2026-12-03T04:30:00.000Z"), // 10:00 IST
    rateLimit: false,
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("GET /v1/alerts/active excludes expired alerts and attaches disclaimer", async () => {
  // At 2026-12-03T10:00:00+05:30, Karaikal 1796266813396041 (expires 11:00+05:30) is active,
  // while 1796195073074038 (expires 2026-12-02T18:32:00+05:30) is expired.
  await withServer({ nowIso: "2026-12-03T04:30:00.000Z" }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/v1/alerts/active`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
    assert.match(res.headers.get("cache-control") || "", /s-maxage=60/);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data.length >= 1);
    const ids = json.data.map((a) => a.feedId);
    assert.ok(ids.includes("1796266813396041"));
    assert.ok(!ids.includes("1796195073074038"), "expired alert must be excluded");
    for (const item of json.data) {
      assert.equal(item.disclaimer, DISCLAIMER_TEXT);
      assert.ok(item.source_url.includes("FetchXMLFile?identifier="));
    }
  });
});

test("GET /v1/alerts/active 404s unknown severity listing all 5 CAP severities", async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/v1/alerts/active?severity=Catastrophic`);
    assert.equal(res.status, 404);
    const json = await res.json();
    assert.equal(json.success, false);
    assert.match(json.error.message, /Extreme, Severe, Moderate, Minor, Unknown/);
  });
});

test("GET /v1/alerts/:id and /area.geojson return alert and GeoJSON FeatureCollection", async () => {
  await withServer({}, async (baseUrl) => {
    const alertRes = await fetch(`${baseUrl}/v1/alerts/1796266813396041`);
    assert.equal(alertRes.status, 200);
    const alertJson = await alertRes.json();
    assert.equal(alertJson.data.disclaimer, DISCLAIMER_TEXT);
    assert.equal(alertJson.data.sender, "Puducherry-SDMA");

    const geoRes = await fetch(`${baseUrl}/v1/alerts/1796266813396041/area.geojson`);
    assert.equal(geoRes.status, 200);
    assert.equal(geoRes.headers.get("access-control-allow-origin"), "*");
    const geoJson = await geoRes.json();
    assert.equal(geoJson.type, "FeatureCollection");
    assert.ok(geoJson.features.length >= 1);
    assert.equal(geoJson.features[0].geometry.type, "Polygon");
  });
});

test("GET /v1/alerts validates 31-day archive range and /v1/senders + /health work", async () => {
  await withServer({}, async (baseUrl) => {
    const badRange = await fetch(
      `${baseUrl}/v1/alerts?from=2026-10-01T00:00:00Z&to=2026-12-03T00:00:00Z`
    );
    assert.equal(badRange.status, 400);

    const archRes = await fetch(
      `${baseUrl}/v1/alerts?from=2026-12-01T00:00:00Z&to=2026-12-03T23:59:59Z`
    );
    assert.equal(archRes.status, 200);
    const archJson = await archRes.json();
    assert.ok(archJson.data.length >= 1);
    assert.equal(archJson.data[0].disclaimer, DISCLAIMER_TEXT);

    const sendersRes = await fetch(`${baseUrl}/v1/senders`);
    assert.equal(sendersRes.status, 200);
    const sendersJson = await sendersRes.json();
    assert.ok(sendersJson.data.some((s) => s.sender === "Puducherry-SDMA"));

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get("cache-control"), "no-store");
  });
});

test("Known truths: 5 real SACHET CAP facts and LGD mappings verified", async () => {
  const alerts = loadFixtureAlerts();
  const byFeed = new Map(alerts.map((a) => [a.feedId, a]));

  // 1. Karaikal Puducherry-SDMA LGD code 598
  assert.equal(byFeed.get("1796266813396041").info[0].areas[0].lgd.districts[0].code, "598");
  // 2. Andaman & Nicobar Hindi + English info blocks, Extreme severity, LGD 603/602/632
  const andaman = byFeed.get("1796195073074038");
  assert.equal(andaman.info.length, 2);
  assert.equal(andaman.info[0].severity, "Extreme");
  assert.deepEqual(
    andaman.info[0].areas[0].lgd.districts.map((d) => d.code).sort(),
    ["602", "603", "632"]
  );
  // 3. Ladakh Kargil + Leh Ladakh districts
  assert.equal(byFeed.get("1796223654729040").info[0].areas[0].lgd.state, "Ladakh");
  // 4. Pune Maharashtra SDMA
  assert.equal(byFeed.get("1796132687644029").info[0].areas[0].lgd.districts[0].name, "Pune");
  // 5. Uttarakhand 9 districts including US Nagar -> Udham Singh Nagar
  const uk = byFeed.get("1795654079613009").info[0].areas[0].lgd.districts;
  assert.ok(uk.some((d) => d.name === "Udham Singh Nagar"));
});

test("parseRssFeed supports both SACHET XSLT HTML and native RSS XML", () => {
  const html = `<html><body><dl>
    <dd><a href="https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796292984576014">Fire Risk Alert</a></dd>
    <dt><br><span class="comments">Thu, 03 Dec 2026 10:53:32 GMT</span></dt>
  </dl><div id="footer">public domain</div></body></html>`;
  const parsedHtml = parseRssFeed(html);
  assert.equal(parsedHtml.copyright, "public domain");
  assert.equal(parsedHtml.items.length, 1);
  assert.equal(parsedHtml.items[0].feedId, "1796292984576014");

  const xml = `<?xml version="1.0"?><rss><channel><copyright>public domain</copyright><item><title>Rain</title><link>https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796266813396041</link><pubDate>Thu, 03 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>`;
  const parsedXml = parseRssFeed(xml);
  assert.equal(parsedXml.copyright, "public domain");
  assert.equal(parsedXml.items[0].feedId, "1796266813396041");
});

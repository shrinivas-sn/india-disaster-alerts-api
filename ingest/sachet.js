import { XMLParser } from "fast-xml-parser";
import { parseCap } from "./cap.js";
import { mapAreasToLgd } from "./area.js";

export const SACHET_RSS_URL =
  "https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml";
export const SACHET_CAP_BASE =
  "https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=";
export const SACHET_POLY_BASE =
  "https://sachet.ndma.gov.in/cap_public_website/FetchPolygonXMLFile?identifier=";

const rssParser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
});

const capCache = new Map();

async function fetchTextWithRetry(url, fetchImpl = fetch, retries = 3) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 1500 * i));
      }
    }
  }
  throw lastErr;
}

export function parseRssFeed(rssOrHtml) {
  const raw = String(rssOrHtml || "");
  if (!/<rss\b/i.test(raw) && /FetchXMLFile\?identifier=/i.test(raw)) {
    const items = [];
    const seen = new Set();
    const blockRegex =
      /<dd>\s*<a[^>]+href="([^"]*FetchXMLFile\?identifier=([A-Za-z0-9_-]+))"[^>]*>([\s\S]*?)<\/a>\s*<\/dd>(?:\s*<dt>[\s\S]*?(?:<span class="comments">([\s\S]*?)<\/span>)?[\s\S]*?<\/dt>)?/gi;
    let match;
    while ((match = blockRegex.exec(raw)) !== null) {
      const feedId = match[2];
      if (seen.has(feedId)) continue;
      seen.add(feedId);
      items.push({
        feedId,
        link: match[1].trim(),
        title: match[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        pubDate: String(match[4] || "").trim(),
      });
    }
    const footerMatch = raw.match(/<div\s+id="footer">([\s\S]*?)<\/div>/i);
    return {
      copyright: footerMatch ? footerMatch[1].replace(/<[^>]+>/g, "").trim() : "public domain",
      items,
    };
  }

  const doc = rssParser.parse(raw);
  const channel = doc?.rss?.channel;
  if (!channel) throw new Error("Invalid SACHET RSS: missing channel");
  const rawItems = channel.item
    ? Array.isArray(channel.item)
      ? channel.item
      : [channel.item]
    : [];
  const items = [];
  for (const it of rawItems) {
    const link = String(it.link || it.guid || "").trim();
    const m = link.match(/identifier=([A-Za-z0-9_-]+)/);
    if (!m) continue;
    items.push({
      feedId: m[1],
      link,
      title: String(it.title || "").trim(),
      pubDate: String(it.pubDate || "").trim(),
    });
  }
  return {
    copyright: String(channel.copyright || "").trim(),
    items,
  };
}

export async function fetchCapById(feedId, fetchImpl = fetch) {
  if (capCache.has(feedId)) return capCache.get(feedId);
  const url = `${SACHET_CAP_BASE}${encodeURIComponent(feedId)}`;
  const xml = await fetchTextWithRetry(url, fetchImpl);
  const parsed = parseCap(xml);
  const enriched = {
    ...parsed,
    feedId,
    source_url: url,
    info: parsed.info.map((info) => ({
      ...info,
      areas: mapAreasToLgd(info.areas),
    })),
  };
  if (capCache.size > 500) capCache.clear();
  capCache.set(feedId, enriched);
  return enriched;
}

export function createSachetFetcher({ fetchImpl = fetch } = {}) {
  return {
    async fetchActiveAlerts({ limit = 100 } = {}) {
      const rssXml = await fetchTextWithRetry(SACHET_RSS_URL, fetchImpl);
      const { copyright, items } = parseRssFeed(rssXml);
      const slice = items.slice(0, limit);
      const alerts = [];
      const batchSize = 8;
      for (let i = 0; i < slice.length; i += batchSize) {
        const batch = slice.slice(i, i + batchSize);
        const settled = await Promise.allSettled(
          batch.map((item) => fetchCapById(item.feedId, fetchImpl))
        );
        for (const res of settled) {
          if (res.status === "fulfilled") alerts.push(res.value);
        }
      }
      return {
        fetchedAt: new Date().toISOString(),
        copyright,
        alerts,
      };
    },

    async fetchAlertById(feedId) {
      return fetchCapById(feedId, fetchImpl);
    },

    async fetchPolygonXml(feedId) {
      const url = `${SACHET_POLY_BASE}${encodeURIComponent(feedId)}`;
      return fetchTextWithRetry(url, fetchImpl);
    },

    async fetchArchiveMonth({ repoSlug, branch = "archive", month }) {
      if (!repoSlug) return null;
      const url = `https://raw.githubusercontent.com/${repoSlug}/${branch}/archive/${month}.ndjson`;
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(10000) });
      if (res.status === 404) return "";
      if (!res.ok) throw new Error(`HTTP ${res.status} reading archive ${month}`);
      return await res.text();
    },
  };
}

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSachetFetcher } from "../../ingest/sachet.js";
import { toGeoJSON } from "../../ingest/polygon.js";

export const DISCLAIMER_TEXT =
  "Mirror of NDMA SACHET alerts for developers. Not an official warning channel; follow the linked source and local authorities.";
export const SOURCE_NAME =
  "National Disaster Management Authority (NDMA) SACHET CAP 1.2 Feed";
export const SOURCE_URL = "https://sachet.ndma.gov.in/";

export const VALID_SEVERITIES = ["Extreme", "Severe", "Moderate", "Minor", "Unknown"];
const MAX_ARCHIVE_DAYS = 31;
const MAX_QUERY_LEN = 200;
const MS_PER_DAY = 86_400_000;
const ACTIVE_CACHE_MS = 60_000;
const ARCHIVE_CACHE_MS = 5 * 60_000;

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function cleanParam(raw, name) {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "string") {
    throw new ApiError(400, "INVALID_PARAM", `${name} must be a string`);
  }
  const t = raw.trim();
  if (!t) return undefined;
  if (t.length > MAX_QUERY_LEN) {
    throw new ApiError(400, "INVALID_PARAM", `${name} exceeds ${MAX_QUERY_LEN} characters`);
  }
  return t;
}

function parseLimit(raw, defaultLimit = 100, maxLimit = 500) {
  if (raw === undefined || raw === "") return defaultLimit;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > maxLimit) {
    throw new ApiError(400, "INVALID_PARAM", `limit must be an integer between 1 and ${maxLimit}`);
  }
  return n;
}

function readManifestRepoSlug() {
  try {
    const p = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "api.json");
    const m = JSON.parse(fs.readFileSync(p, "utf8"));
    const repo = m?.repo || process.env.ARCHIVE_REPO || "";
    const match = String(repo).match(/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/);
    return match ? match[1] : process.env.ARCHIVE_REPO || null;
  } catch {
    return process.env.ARCHIVE_REPO || null;
  }
}

function loadLocalSnapshot() {
  try {
    const p = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
      "..",
      "data",
      "snapshot.json"
    );
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

function decorateAlert(alert) {
  const feedId =
    alert.feedId ||
    String(alert.id || "")
      .replace(/^IN-/, "")
      .replace(/_\d+$/, "");
  return {
    ...alert,
    feedId,
    source_url:
      alert.source_url ||
      `https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=${feedId}`,
    disclaimer: DISCLAIMER_TEXT,
  };
}

function alertMatchesFilters(alert, { state, district, severity, category, event }) {
  const infos = Array.isArray(alert.info) ? alert.info : [];
  if (severity) {
    const sLow = severity.toLowerCase();
    if (!infos.some((i) => String(i.severity || "").toLowerCase() === sLow)) return false;
  }
  if (category) {
    const cLow = category.toLowerCase();
    if (!infos.some((i) => String(i.category || "").toLowerCase() === cLow)) return false;
  }
  if (event) {
    const eLow = event.toLowerCase();
    if (!infos.some((i) => String(i.event || "").toLowerCase().includes(eLow))) return false;
  }
  if (state) {
    const stLow = state.toLowerCase();
    const hit = infos.some((i) =>
      (i.areas || []).some(
        (a) =>
          (a.lgd?.state && a.lgd.state.toLowerCase() === stLow) ||
          a.areaDesc.toLowerCase().includes(stLow)
      )
    );
    if (!hit) return false;
  }
  if (district) {
    const dLow = district.toLowerCase();
    const hit = infos.some((i) =>
      (i.areas || []).some(
        (a) =>
          (a.lgd?.districts || []).some((d) => d.name.toLowerCase() === dLow) ||
          a.areaDesc.toLowerCase().includes(dLow)
      )
    );
    if (!hit) return false;
  }
  return true;
}

function isAlertActive(alert, nowMs) {
  const infos = Array.isArray(alert.info) ? alert.info : [];
  return infos.some((i) => {
    if (!i.expires) return false;
    const exp = Date.parse(i.expires);
    return Number.isFinite(exp) && exp > nowMs;
  });
}

function monthsInRange(fromDate, toDate) {
  const months = [];
  const cur = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), 1));
  const end = new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), 1));
  while (cur <= end) {
    months.push(cur.toISOString().slice(0, 7));
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return months;
}

export function createAlertsService(options = {}) {
  const fetcher = options.fetcher || createSachetFetcher();
  const nowFn = options.now || (() => new Date());
  const repoSlug = options.repoSlug ?? readManifestRepoSlug();

  let activeCache = null; // { expiresAt, payload }
  const archiveCache = new Map(); // month -> { expiresAt, alerts }

  async function getLiveFeed() {
    const nowMs = nowFn().getTime();
    if (activeCache && nowMs < activeCache.expiresAt) {
      return activeCache.payload;
    }
    try {
      const payload = await fetcher.fetchActiveAlerts();
      const normalized = {
        fetchedAt: payload.fetchedAt,
        copyright: payload.copyright || "public domain",
        alerts: (payload.alerts || []).map(decorateAlert),
      };
      activeCache = { expiresAt: nowMs + ACTIVE_CACHE_MS, payload: normalized };
      return normalized;
    } catch (err) {
      const snap = loadLocalSnapshot();
      if (snap?.alerts) {
        return {
          fetchedAt: snap.fetchedAt,
          copyright: "public domain",
          alerts: snap.alerts.map(decorateAlert),
        };
      }
      throw err;
    }
  }

  async function readArchiveMonth(month) {
    const nowMs = nowFn().getTime();
    const cached = archiveCache.get(month);
    if (cached && nowMs < cached.expiresAt) return cached.alerts;

    let raw = null;
    if (fetcher.fetchArchiveMonth) {
      raw = await fetcher.fetchArchiveMonth({
        repoSlug,
        branch: process.env.ARCHIVE_BRANCH || "archive",
        month,
      });
    }
    if (raw === null) {
      const localFile = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "..",
        "archive",
        `${month}.ndjson`
      );
      if (fs.existsSync(localFile)) {
        raw = fs.readFileSync(localFile, "utf8");
      }
    }

    const alerts = [];
    if (raw) {
      for (const line of raw.split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          alerts.push(decorateAlert(JSON.parse(line)));
        } catch {
          // skip malformed line
        }
      }
    } else {
      const snap = loadLocalSnapshot();
      if (snap?.alerts) {
        for (const a of snap.alerts) {
          if (String(a.sent || "").startsWith(month)) alerts.push(decorateAlert(a));
        }
      }
    }

    if (archiveCache.size >= 24) archiveCache.clear();
    archiveCache.set(month, { expiresAt: nowMs + ARCHIVE_CACHE_MS, alerts });
    return alerts;
  }

  return {
    async getMeta() {
      const feed = await getLiveFeed();
      const nowMs = nowFn().getTime();
      const activeCount = feed.alerts.filter((a) => isAlertActive(a, nowMs)).length;
      return {
        latestFetchedAt: feed.fetchedAt,
        totalFeedAlerts: feed.alerts.length,
        activeCount,
        copyright: feed.copyright,
      };
    },

    async getActiveAlerts(query = {}) {
      const state = cleanParam(query.state, "state");
      const district = cleanParam(query.district, "district");
      const severity = cleanParam(query.severity, "severity");
      const category = cleanParam(query.category, "category");
      const limit = parseLimit(query.limit, 100, 500);

      if (severity && !VALID_SEVERITIES.some((s) => s.toLowerCase() === severity.toLowerCase())) {
        throw new ApiError(
          404,
          "NOT_FOUND",
          `Unknown severity '${severity}'. Valid severities: ${VALID_SEVERITIES.join(", ")}`
        );
      }

      const feed = await getLiveFeed();
      const nowMs = nowFn().getTime();
      const active = feed.alerts.filter((a) => isAlertActive(a, nowMs));
      const filtered = active.filter((a) =>
        alertMatchesFilters(a, { state, district, severity, category })
      );

      return {
        items: filtered.slice(0, limit),
        totalMatched: filtered.length,
        latestFetchedAt: feed.fetchedAt,
        filters: {
          ...(state ? { state } : {}),
          ...(district ? { district } : {}),
          ...(severity ? { severity } : {}),
          ...(category ? { category } : {}),
          limit,
        },
      };
    },

    async getArchivedAlerts(query = {}) {
      const state = cleanParam(query.state, "state");
      const event = cleanParam(query.event, "event");
      const limit = parseLimit(query.limit, 100, 500);

      const now = nowFn();
      const toDate = query.to ? new Date(query.to) : now;
      const fromDate = query.from
        ? new Date(query.from)
        : new Date(toDate.getTime() - 7 * MS_PER_DAY);

      if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
        throw new ApiError(400, "INVALID_RANGE", "'from' and 'to' must be valid ISO-8601 dates");
      }
      if (fromDate.getTime() > toDate.getTime()) {
        throw new ApiError(400, "INVALID_RANGE", "'from' must be earlier than or equal to 'to'");
      }
      if (toDate.getTime() - fromDate.getTime() > MAX_ARCHIVE_DAYS * MS_PER_DAY) {
        throw new ApiError(
          400,
          "INVALID_RANGE",
          `Archive query range cannot exceed ${MAX_ARCHIVE_DAYS} days`
        );
      }

      const months = monthsInRange(fromDate, toDate);
      const all = [];
      for (const m of months) {
        all.push(...(await readArchiveMonth(m)));
      }

      const fromMs = fromDate.getTime();
      const toMs = toDate.getTime();
      const byId = new Map();
      for (const a of all) {
        const sentMs = Date.parse(a.sent);
        if (Number.isFinite(sentMs) && (sentMs < fromMs || sentMs > toMs)) continue;
        if (!alertMatchesFilters(a, { state, event })) continue;
        byId.set(a.id, a);
      }
      const sorted = [...byId.values()].sort((a, b) => String(b.sent).localeCompare(String(a.sent)));
      return {
        items: sorted.slice(0, limit),
        totalMatched: sorted.length,
        latestFetchedAt: now.toISOString(),
        filters: {
          from: fromDate.toISOString(),
          to: toDate.toISOString(),
          ...(state ? { state } : {}),
          ...(event ? { event } : {}),
          limit,
        },
      };
    },

    async getAlertById(idOrFeedId) {
      const ref = cleanParam(idOrFeedId, "id");
      if (!ref) throw new ApiError(400, "MISSING_PARAM", "Alert id is required");
      const feed = await getLiveFeed();
      const hit = feed.alerts.find((a) => a.id === ref || a.feedId === ref);
      if (hit) return hit;

      const numeric = ref.replace(/^IN-/, "").replace(/_\d+$/, "");
      if (/^\d+$/.test(numeric) && fetcher.fetchAlertById) {
        try {
          const fetched = await fetcher.fetchAlertById(numeric);
          return decorateAlert(fetched);
        } catch {
          // fall through to 404
        }
      }
      throw new ApiError(404, "NOT_FOUND", `Alert '${ref}' not found`);
    },

    async getAlertGeoJson(idOrFeedId) {
      const ref = cleanParam(idOrFeedId, "id");
      if (!ref) throw new ApiError(400, "MISSING_PARAM", "Alert id is required");
      const numeric = ref.replace(/^IN-/, "").replace(/_\d+$/, "");
      if (!/^\d+$/.test(numeric)) {
        throw new ApiError(404, "NOT_FOUND", `Alert '${ref}' polygon not found`);
      }
      let xml;
      try {
        xml = await fetcher.fetchPolygonXml(numeric);
      } catch (err) {
        if (/^HTTP 40[04]/.test(String(err?.message || ""))) {
          throw new ApiError(404, "NOT_FOUND", `Polygon XML not found for alert '${ref}'`);
        }
        throw err;
      }
      if (!xml) {
        throw new ApiError(404, "NOT_FOUND", `Polygon XML not found for alert '${ref}'`);
      }
      return toGeoJSON(xml);
    },

    async getSenders() {
      const feed = await getLiveFeed();
      const counts = new Map();
      for (const a of feed.alerts) {
        counts.set(a.sender, (counts.get(a.sender) || 0) + 1);
      }
      const list = [...counts.entries()]
        .map(([sender, alert_count]) => ({ sender, alert_count }))
        .sort((a, b) => b.alert_count - a.alert_count || a.sender.localeCompare(b.sender));
      return { items: list, latestFetchedAt: feed.fetchedAt };
    },
  };
}

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import {
  ApiError,
  DISCLAIMER_TEXT,
  SOURCE_NAME,
  SOURCE_URL,
  createAlertsService,
} from "./alerts-service.js";

const NAME = "India Disaster Alerts API";
const ENDPOINTS = [
  "GET /health",
  "GET /v1/alerts/active[?state=&district=&severity=&category=&limit=]",
  "GET /v1/alerts[?from=&to=&state=&event=&limit=]",
  "GET /v1/alerts/:id",
  "GET /v1/alerts/:id/area.geojson",
  "GET /v1/senders",
];

const distDir = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
const PAGES = ["/", "/docs", "/playground", "/status", "/guides", "/about"];

export function createApp(options = {}) {
  const app = express();
  const service = options.service ?? createAlertsService(options);

  app.set("trust proxy", options.trustProxy ?? 1);
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: "*",
      methods: ["GET", "HEAD", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Accept"],
    })
  );

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  const limiter =
    options.rateLimit !== false
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: options.rateLimitMax ?? 100,
          standardHeaders: false,
          legacyHeaders: false,
          handler: (req, res) =>
            res.set('Retry-After', String(Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000))).status(429).json({
              success: false,
              error: {
                code: "RATE_LIMITED",
                message: "Too many requests. Limit is 100 requests per 15 minutes per IP address.",
              },
            }),
        })
      : (req, res, next) => next();

  const sendOk = (res, data, extraMeta = {}) => {
    res.status(200).json({
      success: true,
      data,
      meta: {
        ...extraMeta,
        source: SOURCE_NAME,
        source_url: SOURCE_URL,
        disclaimer: DISCLAIMER_TEXT,
      },
    });
  };

  const handleInfo = async (req, res, next) => {
    try {
      const meta = await service.getMeta();
      if (req.path === "/health") {
        res.setHeader("Cache-Control", "no-store");
      }
      sendOk(
        res,
        {
          name: NAME,
          description:
            "Keyless JSON and GeoJSON REST API for official NDMA SACHET CAP 1.2 alerts across India.",
          active_alerts: meta.activeCount,
          feed_alerts: meta.totalFeedAlerts,
          copyright: meta.copyright,
          endpoints: ENDPOINTS,
          rate_limit: "100 requests per 15 minutes per IP address",
          status: "operational",
        },
        { latest_fetched_at: meta.latestFetchedAt }
      );
    } catch (err) {
      next(err);
    }
  };

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    const sendPage = (file) => (req, res, next) =>
      req.accepts(["json", "html"]) === "html"
        ? res.sendFile(path.join(distDir, file))
        : next();
    for (const page of PAGES) {
      app.get(page, sendPage(page === "/" ? "index.html" : `${page.slice(1)}/index.html`));
    }
    app.get("/guides/:slug", (req, res, next) =>
      req.accepts(["json", "html"]) === "html" &&
      /^[a-z0-9-]+$/.test(req.params.slug) &&
      fs.existsSync(path.join(distDir, "guides", req.params.slug, "index.html"))
        ? res.sendFile(path.join(distDir, "guides", req.params.slug, "index.html"))
        : next()
    );
  }

  app.get("/", limiter, handleInfo);
  app.get("/health", limiter, handleInfo);

  const v1 = express.Router();
  v1.use(limiter);

  v1.get("/alerts/active", async (req, res, next) => {
    try {
      const result = await service.getActiveAlerts(req.query);
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
      sendOk(res, result.items, {
        count: result.items.length,
        total_matched: result.totalMatched,
        latest_fetched_at: result.latestFetchedAt,
        ...result.filters,
      });
    } catch (err) {
      next(err);
    }
  });

  v1.get("/alerts", async (req, res, next) => {
    try {
      const result = await service.getArchivedAlerts(req.query);
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
      sendOk(res, result.items, {
        count: result.items.length,
        total_matched: result.totalMatched,
        latest_fetched_at: result.latestFetchedAt,
        ...result.filters,
      });
    } catch (err) {
      next(err);
    }
  });

  v1.get("/alerts/:id/area.geojson", async (req, res, next) => {
    try {
      const fc = await service.getAlertGeoJson(req.params.id);
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600");
      res.status(200).json(fc);
    } catch (err) {
      next(err);
    }
  });

  v1.get("/alerts/:id", async (req, res, next) => {
    try {
      const alert = await service.getAlertById(req.params.id);
      sendOk(res, alert, { latest_fetched_at: alert.sent });
    } catch (err) {
      next(err);
    }
  });

  v1.get("/senders", async (req, res, next) => {
    try {
      const result = await service.getSenders();
      sendOk(res, result.items, {
        count: result.items.length,
        latest_fetched_at: result.latestFetchedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  v1.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: `Endpoint not found: ${req.method} /v1${req.path}`,
      },
    });
  });

  app.use("/v1", v1);

  app.use((err, req, res, _next) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unexpected error while reading SACHET alert feed",
      },
    });
  });

  app.use((req, res) => {
    const notFoundPage = path.join(distDir, "404.html");
    if (req.accepts(["json", "html"]) === "html" && fs.existsSync(notFoundPage)) {
      res.status(404).sendFile(notFoundPage);
      return;
    }
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: `Route not found: ${req.path}` },
    });
  });

  return { app, service };
}

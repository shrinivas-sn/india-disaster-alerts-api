import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createSachetFetcher } from "./sachet.js";

/** Appends unseen alerts to archive/YYYY-MM.ndjson grouped by sent month. */
export async function archiveFeed({
  archiveDir,
  fetcher = createSachetFetcher(),
} = {}) {
  const { alerts } = await fetcher.fetchActiveAlerts();
  fs.mkdirSync(archiveDir, { recursive: true });

  const byMonth = new Map();
  for (const alert of alerts) {
    const month = String(alert.sent || "").slice(0, 7) || new Date().toISOString().slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(alert);
  }

  let appended = 0;
  for (const [month, monthAlerts] of byMonth.entries()) {
    const file = path.join(archiveDir, `${month}.ndjson`);
    const existingIds = new Set();
    if (fs.existsSync(file)) {
      for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.id) existingIds.add(obj.id);
        } catch {
          // ignore malformed partial line
        }
      }
    }
    const fresh = monthAlerts.filter((a) => a.id && !existingIds.has(a.id));
    if (fresh.length) {
      const payload = fresh.map((a) => JSON.stringify(a)).join("\n") + "\n";
      fs.appendFileSync(file, payload, "utf8");
      appended += fresh.length;
    }
  }

  return { scanned: alerts.length, appended };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const outArgIdx = process.argv.indexOf("--out-dir");
  const outDir =
    outArgIdx >= 0 && process.argv[outArgIdx + 1]
      ? path.resolve(process.argv[outArgIdx + 1])
      : path.join(repoRoot, "archive");
  const res = await archiveFeed({ archiveDir: outDir });
  console.log(`scanned=${res.scanned} appended=${res.appended}`);
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendDir, '..');
const raw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'data', 'snapshot.json'), 'utf8'));
const outDir = path.join(frontendDir, 'src', 'generated');

const alerts = raw.alerts || [];
const senderCounts = new Map();
const stateSet = new Set();
const severityCounts = { Extreme: 0, Severe: 0, Moderate: 0, Minor: 0, Unknown: 0 };

for (const a of alerts) {
  senderCounts.set(a.sender, (senderCounts.get(a.sender) || 0) + 1);
  const firstInfo = a.info?.[0];
  if (firstInfo) {
    const sev = firstInfo.severity || 'Unknown';
    severityCounts[sev] = (severityCounts[sev] || 0) + 1;
    for (const area of firstInfo.areas || []) {
      if (area.lgd?.state) stateSet.add(area.lgd.state);
    }
  }
}

const senders = [...senderCounts.entries()]
  .map(([sender, count]) => ({ sender, count }))
  .sort((a, b) => b.count - a.count);

const previewAlerts = alerts.slice(0, 10).map((a) => ({
  id: a.id,
  feedId: a.feedId,
  sender: a.sender,
  sent: a.sent,
  msgType: a.msgType,
  source_url: a.source_url,
  info: (a.info || []).slice(0, 1).map((i) => ({
    language: i.language,
    category: i.category,
    event: i.event,
    severity: i.severity,
    expires: i.expires,
    headline: i.headline,
    areas: (i.areas || []).map((ar) => ({
      areaDesc: ar.areaDesc,
      state: ar.lgd?.state || null,
    })),
  })),
}));

const snapshot = {
  meta: {
    latest_fetched_at: raw.fetchedAt,
    alert_count: alerts.length,
    sender_count: senders.length,
    state_count: stateSet.size,
    severity_counts: severityCounts,
  },
  states: [...stateSet].sort(),
  senders,
  alerts: previewAlerts,
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'snapshot.json'), `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`[snapshot] Wrote ${alerts.length} alerts across ${senders.length} senders and ${stateSet.size} states`);

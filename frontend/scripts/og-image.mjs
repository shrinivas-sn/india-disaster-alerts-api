import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const snap = JSON.parse(fs.readFileSync(path.join(frontendDir, 'src', 'generated', 'snapshot.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F6F7F9;
        color: #16202A;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 48px 58px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background: linear-gradient(180deg, #F8FAFC 0%, #EBF0F4 100%);
        border: 2px solid #CBD5E1;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid #CBD5E1;
        padding-bottom: 18px;
      }
      .brand { font-size: 22px; font-weight: 700; color: #16202A; }
      .pill { font-family: Consolas, monospace; font-size: 15px; color: #FFFFFF; background: #9A5B00; padding: 6px 14px; border-radius: 6px; }
      .title { font-size: 50px; line-height: 1.12; font-weight: 700; margin-bottom: 16px; }
      .sub { font-size: 22px; line-height: 1.4; color: #475569; max-width: 960px; }
      .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
      .card { background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 8px; padding: 18px 20px; }
      .num { font-family: Consolas, monospace; font-size: 32px; font-weight: 700; color: #16202A; }
      .lbl { margin-top: 4px; font-size: 14px; color: #475569; }
      .foot { font-family: Consolas, monospace; font-size: 14px; color: #475569; display: flex; justify-content: space-between; }
    </style>
  </head>
  <body>
    <div class="frame">
      <div class="top">
        <div class="brand">INDIA DISASTER ALERTS API</div>
        <div class="pill">NDMA SACHET CAP 1.2 · KEYLESS</div>
      </div>
      <div>
        <div class="title">Live Alerts, LGD Areas &amp; GeoJSON</div>
        <div class="sub">Public-domain NDMA SACHET CAP alerts as JSON, GeoJSON polygons, and 15-minute monthly archives.</div>
      </div>
      <div class="stats">
        <div class="card"><div class="num">${snap.meta.alert_count}</div><div class="lbl">Recent CAP Alerts</div></div>
        <div class="card"><div class="num">${snap.meta.sender_count}</div><div class="lbl">IMD &amp; SDMA Senders</div></div>
        <div class="card"><div class="num">${snap.meta.state_count}</div><div class="lbl">States &amp; UTs</div></div>
        <div class="card"><div class="num">15m</div><div class="lbl">Archive Cadence</div></div>
      </div>
      <div class="foot">
        <span>Source: NDMA SACHET (public domain)</span>
        <span>GET /v1/alerts/active · /area.geojson</span>
      </div>
    </div>
  </body>
</html>`;

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(tempHtml, html);
try {
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--window-size=1200,630',
      `--screenshot=${outPng}`,
      `file://${tempHtml.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  console.log(`[og-image] Generated ${outPng}`);
} finally {
  fs.rmSync(tempHtml, { force: true });
}

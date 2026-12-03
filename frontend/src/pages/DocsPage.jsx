import React from 'react';
import CodeSnippet from '../components/CodeSnippet';
import { useSiteOrigin } from '../lib/site';

export default function DocsPage() {
  const origin = useSiteOrigin();

  return (
    <div className="page-stack">
      <section className="card">
        <h1>API Documentation</h1>
        <p className="hero-lead">
          All routes live under <code>/v1</code>, require no API key, send <code>Access-Control-Allow-Origin: *</code>, and enforce 100 requests per 15 minutes per IP.
        </p>
        <p className="section-sub">
          Machine-readable specs: <a href="/openapi.json">openapi.json</a> · <a href="/llms.txt">llms.txt</a> · <a href="/llms-full.txt">llms-full.txt</a>
        </p>
      </section>

      <section className="card">
        <h2>Endpoints</h2>

        <article className="doc-endpoint">
          <h3><code>GET /v1/alerts/active</code></h3>
          <p>Fetches live SACHET RSS + CAP XMLs (60-second edge cache) and returns only unexpired alerts.</p>
          <p className="mono">Query: state, district, severity (Extreme|Severe|Moderate|Minor|Unknown), category, limit</p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/alerts/active?severity=Moderate"`} />
        </article>

        <article className="doc-endpoint">
          <h3><code>GET /v1/alerts</code></h3>
          <p>Reads archived monthly NDJSON files from the non-deploying <code>archive</code> branch (5-minute cache, max 31-day span).</p>
          <p className="mono">Query: from (ISO-8601), to (ISO-8601), state, event, limit</p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/alerts?from=2026-12-01T00:00:00Z&to=2026-12-03T23:59:59Z"`} />
        </article>

        <article className="doc-endpoint">
          <h3><code>GET /v1/alerts/:id</code></h3>
          <p>Returns a single parsed CAP 1.2 alert with LGD area mappings, <code>source_url</code>, and mandatory mirror disclaimer.</p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/alerts/1796266813396041"`} />
        </article>

        <article className="doc-endpoint">
          <h3><code>GET /v1/alerts/:id/area.geojson</code></h3>
          <p>Returns the alert polygon XML converted to a GeoJSON <code>FeatureCollection</code> with closed <code>[lon, lat]</code> rings.</p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/alerts/1796266813396041/area.geojson"`} />
        </article>

        <article className="doc-endpoint">
          <h3><code>GET /v1/senders</code> and <code>GET /health</code></h3>
          <p>Lists distinct IMD centres and state SDMAs in the feed, plus live operational health (<code>no-store</code>).</p>
          <CodeSnippet language="bash" code={`curl -s "${origin}/v1/senders"`} />
        </article>
      </section>
    </div>
  );
}

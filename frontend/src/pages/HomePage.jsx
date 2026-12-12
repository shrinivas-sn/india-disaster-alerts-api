import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import snapshot from '../generated/snapshot.json';
import { SEVERITY_SCALE } from '../content/site';
import CustomSelect from '../components/CustomSelect';
import StatusBadge from '../components/StatusBadge';
import CodeSnippet from '../components/CodeSnippet';
import { useSiteOrigin } from '../lib/site';

export default function HomePage() {
  const origin = useSiteOrigin();
  const [stateFilter, setStateFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [alerts, setAlerts] = useState(snapshot.alerts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runFilter(e) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (stateFilter) params.set('state', stateFilter);
    if (severityFilter) params.set('severity', severityFilter);
    params.set('limit', '20');
    try {
      const res = await fetch(`/v1/alerts/active?${params.toString()}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || `HTTP ${res.status}`);
      } else {
        setAlerts(json.data);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero card">
        <h1>India Disaster Alerts API (NDMA SACHET)</h1>
        <p className="hero-lead">
          Keyless JSON and GeoJSON REST API over official NDMA SACHET Common Alerting Protocol (CAP 1.2) weather and disaster warnings across India, with LGD area codes and 15-minute monthly archives.
        </p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.alert_count}</span>
            <span className="metric-label">Recent Snapshot Alerts</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.sender_count}</span>
            <span className="metric-label">IMD &amp; SDMA Senders</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.state_count}</span>
            <span className="metric-label">States &amp; UTs</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">15m</span>
            <span className="metric-label">Archive Cadence</span>
          </div>
        </div>

        <div className="hero-actions">
          <Link to="/playground" className="btn-primary">
            Open Playground
          </Link>
          <Link to="/docs" className="btn-secondary">
            Read API Docs
          </Link>
        </div>
      </section>

      <section className="card">
        <h2>Recent &amp; Active Bulletins</h2>
        <p className="section-sub">
          Filter live unexpired alerts via <code>GET /v1/alerts/active</code>. Each record links to its official SACHET CAP XML.
        </p>

        <form className="lookup-form" onSubmit={runFilter}>
          <CustomSelect
            id="home-state"
            label="State / UT"
            value={stateFilter}
            onChange={setStateFilter}
            options={snapshot.states}
            placeholder="All states"
          />
          <CustomSelect
            id="home-severity"
            label="Severity"
            value={severityFilter}
            onChange={setSeverityFilter}
            options={SEVERITY_SCALE.map((s) => s.name)}
            placeholder="All severities"
          />
          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Fetching...' : 'Query Active Alerts'}
            </button>
          </div>
        </form>

        {error ? <p className="inline-error">{error}</p> : null}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Event</th>
                <th>Sender</th>
                <th>Area</th>
                <th>Expires</th>
              </tr>
            </thead>
            <tbody>
              {alerts.slice(0, 10).map((a) => {
                const info = a.info?.[0] || {};
                const areaText = info.areas?.[0]?.areaDesc || '—';
                return (
                  <tr key={a.id}>
                    <td>
                      <StatusBadge severity={info.severity} />
                    </td>
                    <td>{info.event || '—'}</td>
                    <td className="mono">{a.sender}</td>
                    <td>{areaText}</td>
                    <td className="mono">{info.expires || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="two-col">
        <div className="card">
          <h2>CAP Severity Scale</h2>
          <p className="section-sub">
            Standard OASIS CAP 1.2 severity tiers returned by <code>/v1/alerts/active</code>.
          </p>
          <ul className="scale-list">
            {SEVERITY_SCALE.map((band) => (
              <li key={band.name} className="scale-row">
                <StatusBadge severity={band.name} />
                <span className="section-sub">{band.desc}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h2>Quickstart Request</h2>
          <p className="section-sub">
            Fetch active alerts or GeoJSON polygons directly over HTTPS with no authentication headers.
          </p>
          <CodeSnippet
            language="bash"
            code={`curl -s "${origin}/v1/alerts/active?severity=Moderate&limit=3"`}
          />
          <p className="section-sub">
            Read <Link to="/guides/alert-polygons-geojson-and-branch-archive">GeoJSON polygons &amp; archive queries</Link> or check <Link to="/status">feed &amp; archive status</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}

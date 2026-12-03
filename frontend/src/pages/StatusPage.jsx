import React, { useState } from 'react';
import snapshot from '../generated/snapshot.json';
import { DISPLAY_UPDATED } from '../content/site';
import JsonViewer from '../components/JsonViewer';

export default function StatusPage() {
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  async function runHealthCheck() {
    setChecking(true);
    try {
      const res = await fetch('/health');
      const data = await res.json();
      setHealth({ status: res.status, payload: data });
    } catch (err) {
      setHealth({ status: 'error', payload: { message: err.message } });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Feed &amp; Archive Status</h1>
        <p className="hero-lead">
          Active alerts poll SACHET RSS with a 60-second edge cache; the archive workflow runs at <code>7,22,37,52 * * * *</code> onto the non-deploying <code>archive</code> branch.
        </p>
        <p className="about-updated">{`Last updated: ${DISPLAY_UPDATED}`}</p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.alert_count}</span>
            <span className="metric-label">Snapshot Alerts</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.sender_count}</span>
            <span className="metric-label">Senders</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">60s</span>
            <span className="metric-label">Active Cache TTL</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">7,22,37,52 * * * *</span>
            <span className="metric-label">Archive Cron (UTC)</span>
          </div>
        </div>

        <div className="status-actions">
          <button type="button" className="btn-primary" onClick={runHealthCheck} disabled={checking}>
            {checking ? 'Checking /health...' : 'Check Live /health'}
          </button>
          <span className="mono">{`Snapshot fetched: ${snapshot.meta.latest_fetched_at}`}</span>
        </div>

        {health ? (
          <div className="response-panel">
            <div className="response-head">
              <strong>Live /health response</strong>
              <span className="mono">{`HTTP ${health.status}`}</span>
            </div>
            <JsonViewer data={health.payload} />
          </div>
        ) : null}
      </section>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import snapshot from '../generated/snapshot.json';
import { SEVERITY_SCALE } from '../content/site';
import CodeSnippet from '../components/CodeSnippet';
import CustomSelect from '../components/CustomSelect';
import JsonViewer from '../components/JsonViewer';
import { useSiteOrigin } from '../lib/site';

const ENDPOINTS = [
  { value: '/v1/alerts/active', label: 'GET /v1/alerts/active' },
  { value: '/v1/alerts', label: 'GET /v1/alerts (archive)' },
  { value: '/v1/alerts/1796266813396041', label: 'GET /v1/alerts/:id' },
  { value: '/v1/alerts/1796266813396041/area.geojson', label: 'GET /v1/alerts/:id/area.geojson' },
  { value: '/v1/senders', label: 'GET /v1/senders' },
  { value: '/health', label: 'GET /health' },
];

export default function PlaygroundPage() {
  const origin = useSiteOrigin();
  const [endpoint, setEndpoint] = useState('/v1/alerts/active');
  const [stateVal, setStateVal] = useState('');
  const [severityVal, setSeverityVal] = useState('');
  const [limitVal, setLimitVal] = useState('5');
  const [statusCode, setStatusCode] = useState(null);
  const [responseBody, setResponseBody] = useState(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function buildPath() {
    if (
      endpoint === '/health' ||
      endpoint === '/v1/senders' ||
      endpoint.startsWith('/v1/alerts/')
    ) {
      if (endpoint !== '/v1/alerts/active') return endpoint;
    }
    const params = new URLSearchParams();
    if (stateVal) params.set('state', stateVal);
    if (severityVal && endpoint === '/v1/alerts/active') params.set('severity', severityVal);
    if (limitVal) params.set('limit', limitVal);
    const qs = params.toString();
    return qs ? `${endpoint}?${qs}` : endpoint;
  }

  const requestPath = buildPath();

  async function executeQuery(e) {
    e?.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    try {
      const res = await fetch(requestPath, { signal: ctrl.signal });
      setStatusCode(res.status);
      const data = await res.json();
      setResponseBody(data);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatusCode(null);
        setResponseBody({ success: false, error: { code: 'NETWORK_ERROR', message: err.message } });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Interactive API Playground</h1>
        <p className="hero-lead">
          Query active SACHET alerts, archived records, GeoJSON polygons, and senders directly in the browser.
        </p>

        <form className="playground-form" onSubmit={executeQuery}>
          <CustomSelect
            id="pg-endpoint"
            label="Endpoint"
            value={endpoint}
            onChange={setEndpoint}
            options={ENDPOINTS}
            placeholder="Choose endpoint"
          />

          {endpoint === '/v1/alerts/active' || endpoint === '/v1/alerts' ? (
            <>
              <CustomSelect
                id="pg-state"
                label="State Filter"
                value={stateVal}
                onChange={setStateVal}
                options={snapshot.states}
                placeholder="Any state"
              />
              {endpoint === '/v1/alerts/active' ? (
                <CustomSelect
                  id="pg-severity"
                  label="Severity"
                  value={severityVal}
                  onChange={setSeverityVal}
                  options={SEVERITY_SCALE.map((s) => s.name)}
                  placeholder="Any severity"
                />
              ) : null}
              <label className="field-group" htmlFor="pg-limit">
                <span className="field-label">Limit</span>
                <input
                  id="pg-limit"
                  className="field-input"
                  type="number"
                  min="1"
                  max="500"
                  value={limitVal}
                  onChange={(e) => setLimitVal(e.target.value)}
                />
              </label>
            </>
          ) : null}

          <div className="lookup-submit">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send Request'}
            </button>
          </div>
        </form>

        <CodeSnippet language="bash" code={`curl -s "${origin}${requestPath}"`} />

        {responseBody ? (
          <div className="response-panel">
            <div className="response-head">
              <strong>Response</strong>
              {statusCode ? <span className="mono">HTTP {statusCode}</span> : null}
            </div>
            <JsonViewer data={responseBody} />
          </div>
        ) : (
          <p className="section-sub">Click Send Request to inspect the live JSON or GeoJSON payload.</p>
        )}
      </section>
    </div>
  );
}

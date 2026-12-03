import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import identity from '../content/identity.json';
import { DISCLAIMER } from '../content/site';

const NAV_ITEMS = [
  { to: '/', label: 'Alerts', end: true },
  { to: '/playground', label: 'Playground' },
  { to: '/docs', label: 'Docs' },
  { to: '/guides', label: 'Guides' },
  { to: '/about', label: 'About' },
  { to: '/status', label: 'Status' },
];

export default function Layout({ children }) {
  const { person, project } = identity;
  return (
    <div className="app-shell">
      <div className="mirror-banner" role="note">
        <div className="container">{DISCLAIMER}</div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">CAP</span>
            <span className="brand-text">
              <strong>India Disaster Alerts API</strong>
              <small>NDMA SACHET · CAP 1.2 · GeoJSON</small>
            </span>
          </Link>
          <nav className="primary-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="container main-content">{children}</main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-grid">
            <div className="footer-meta">
              <p className="footer-builder">
                Built and maintained by <a href={person.url}>{person.name}</a>
              </p>
              <p className="footer-note">
                Data sourced from{' '}
                <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                  NDMA SACHET
                </a>{' '}
                (<code>&lt;copyright&gt;public domain&lt;/copyright&gt;</code>). {DISCLAIMER} Code licensed under MIT.
              </p>
            </div>
            <nav className="footer-nav" aria-label="Footer navigation">
              <p className="footer-nav-heading">Resources</p>
              <ul className="footer-nav-list">
                <li>
                  <Link to="/about">About &amp; contact</Link>
                </li>
                <li>
                  <Link to="/docs">API Docs</Link>
                </li>
                <li>
                  <Link to="/guides">Guides</Link>
                </li>
                <li>
                  <Link to="/status">Status</Link>
                </li>
                {project.repo ? (
                  <li>
                    <a href={project.repo} target="_blank" rel="noopener noreferrer">
                      Source on GitHub
                    </a>
                  </li>
                ) : null}
              </ul>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}

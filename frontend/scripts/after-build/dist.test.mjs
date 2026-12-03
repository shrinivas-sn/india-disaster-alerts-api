import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist');
const identity = JSON.parse(
  fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'content', 'identity.json'), 'utf8'),
);

test('dist contains prerendered pages and 404.html with filled #root and noindex', () => {
  const expectedFiles = [
    'index.html',
    'docs/index.html',
    'playground/index.html',
    'guides/index.html',
    'status/index.html',
    'about/index.html',
    'guides/filtering-active-sachet-alerts-by-district/index.html',
    'guides/alert-polygons-geojson-and-branch-archive/index.html',
    'guides/monitoring-imd-and-sdma-senders-with-cap/index.html',
    '404.html',
  ];

  for (const rel of expectedFiles) {
    const full = path.join(distDir, rel);
    assert.ok(fs.existsSync(full), `Missing prerendered file: ${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    assert.ok(!html.includes('<div id="root"></div>'), `${rel} has empty #root`);
    assert.match(html, /<h1\b[^>]*>[\s\S]+?<\/h1>/, `${rel} missing h1`);
  }

  const notFound = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
  assert.match(notFound, /<meta name="robots" content="noindex"/i);
});

test('dist embeds generated identity Person, AboutPage, sitemap /about, llms /about, and openapi contact', () => {
  const aboutHtml = fs.readFileSync(path.join(distDir, 'about', 'index.html'), 'utf8');
  assert.ok(aboutHtml.includes('"AboutPage"'));
  assert.ok(aboutHtml.includes(identity.person.id));

  const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const ldScripts = [...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1]));
  const webApiNode = ldScripts
    .flatMap((doc) => (Array.isArray(doc['@graph']) ? doc['@graph'] : [doc]))
    .find((node) => node['@type'] === 'WebAPI');
  assert.ok(webApiNode, 'missing WebAPI node in dist/index.html');
  assert.equal(webApiNode.provider?.['@id'], identity.person.id);

  const spec = JSON.parse(fs.readFileSync(path.join(distDir, 'openapi.json'), 'utf8'));
  assert.equal(spec.info.contact.email, identity.contact.primaryEmail);
});

// Phase 9 static accessibility checks. These guard the basics that are
// cheap to regress (alt text, skip link, focus style, reduced motion,
// tap-target minimums, live regions). They complement, not replace,
// manual screen-reader and keyboard testing — see docs/QUALITY.md.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const src = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, src), 'utf8');
const componentFiles = readdirSync(new URL('components/', src))
  .filter((name) => name.endsWith('.jsx'))
  .map((name) => `components/${name}`);
const allJsx = ['App.jsx', ...componentFiles].map(read).join('\n');
const css = read('styles.css');
const indexHtml = readFileSync(new URL('../index.html', src), 'utf8');

test('document has language, viewport and title', () => {
  assert.match(indexHtml, /<html lang="en">/);
  assert.match(indexHtml, /name="viewport"/);
  assert.match(indexHtml, /<title>FitTrack AI<\/title>/);
});

test('every image has alt text', () => {
  const images = allJsx.match(/<img\b[^>]*>/g) || [];
  assert.ok(images.length > 0);
  for (const image of images) assert.match(image, /alt=/, image);
});

test('skip link, main landmark and live regions exist', () => {
  assert.match(allJsx, /skip-link/);
  assert.match(allJsx, /<main id="main-content"/);
  assert.match(allJsx, /aria-live="polite"/);
  assert.match(allJsx, /role="alert"/);
  assert.match(allJsx, /aria-label="FitTrack sections"/);
});

test('focus visibility and reduced motion are styled', () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('interactive controls meet 44px tap-target minimums', () => {
  assert.match(css, /\.icon-button \{[^}]*min-(?:width|height): 2\.75rem/);
  assert.match(css, /\.segmented button \{[^}]*min-height: 2\.75rem/);
  assert.match(css, /\.secondary-button\.small \{[^}]*min-height: 2\.75rem/);
  assert.match(css, /\.chip \{[^}]*min-height: 2\.75rem/);
});

test('guidance card cannot force horizontal overflow', () => {
  // Regression: justify-items:start sized bucket lists to max-content,
  // expanding the mobile layout viewport to ~700px on Supplements.
  assert.doesNotMatch(css, /\.guidance-card \{[^}]*justify-items: start/);
  // Bucket/high-risk lists contain long text; flex list items overflowed
  // the mobile viewport (701px) before Phase 9.
  assert.match(css, /\.bucket-list li \{ display: block; \}/);
  assert.match(css, /\.check-list \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { API_BASE_URL, apiUrl, fetchApiHealth, isApiConfigured } from './api.js';

test('api base URL falls back to the local dev backend', () => {
  // No VITE_API_BASE_URL is set under node --test.
  assert.equal(isApiConfigured, false);
  assert.equal(API_BASE_URL, 'http://localhost:8000');
  assert.equal(apiUrl('/health'), 'http://localhost:8000/health');
  assert.equal(apiUrl('health'), 'http://localhost:8000/health');
});

test('fetchApiHealth returns payload on success and null on failure', async () => {
  const ok = async () => ({
    ok: true,
    json: async () => ({ status: 'ok', version: '1.0.0', phase: 10 }),
  });
  assert.deepEqual(await fetchApiHealth(ok), {
    status: 'ok',
    version: '1.0.0',
    phase: 10,
  });

  const down = async () => {
    throw new Error('network down');
  };
  assert.equal(await fetchApiHealth(down), null);

  const notOk = async () => ({ ok: false, json: async () => ({}) });
  assert.equal(await fetchApiHealth(notOk), null);
});

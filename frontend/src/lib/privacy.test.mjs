import assert from 'node:assert/strict';
import test from 'node:test';

import {
  collectLocalExport,
  deleteAllLocalData,
  listLocalDataKeys,
} from './privacy.js';

function fakeStorage(entries) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    has: (k) => map.has(k),
  };
}

test('export includes FitTrack data but never demo password hashes', () => {
  const storage = fakeStorage({
    'fittrack-demo-users-v1': JSON.stringify([{ email: 'a@b.c', passwordHash: 'deadbeef' }]),
    'fittrack-demo-profiles-v1': JSON.stringify({ u1: { full_name: 'A' } }),
    'fittrack-theme': 'dark',
    'unrelated-key': 'keep',
  });
  const exported = collectLocalExport(storage, new Date('2026-12-20T00:00:00Z'));
  assert.equal(exported.exported_at, '2026-12-20T00:00:00.000Z');
  assert.deepEqual(Object.keys(exported.data).sort(), [
    'fittrack-demo-profiles-v1', 'fittrack-theme',
  ]);
  assert.ok(!JSON.stringify(exported).includes('deadbeef'));
});

test('delete removes every FitTrack key and nothing else', () => {
  const storage = fakeStorage({
    'fittrack-demo-users-v1': '[]',
    'fittrack-tracking-u1': '[]',
    'unrelated-key': 'keep',
  });
  const removed = deleteAllLocalData(storage);
  assert.deepEqual(removed.sort(), ['fittrack-demo-users-v1', 'fittrack-tracking-u1']);
  assert.equal(storage.has('unrelated-key'), true);
  assert.deepEqual(listLocalDataKeys(storage), []);
});

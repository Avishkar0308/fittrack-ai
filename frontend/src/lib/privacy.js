// Phase 9 privacy controls: export / delete locally stored FitTrack data.
//
// Demo-mode data lives in localStorage under `fittrack*` keys. The demo
// account store contains password hashes, so it is NEVER included in an
// export. Deleting local data removes every FitTrack key (including demo
// accounts) from this browser; it does not delete a Supabase account or
// server-side rows — that boundary is stated in the UI and docs.

export const SENSITIVE_LOCAL_KEYS = ['fittrack-demo-users-v1'];

export function isFitTrackKey(key) {
  return typeof key === 'string' && key.startsWith('fittrack');
}

export function listLocalDataKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (isFitTrackKey(key)) keys.push(key);
  }
  return keys.sort();
}

export function collectLocalExport(storage, now = new Date()) {
  const data = {};
  for (const key of listLocalDataKeys(storage)) {
    if (SENSITIVE_LOCAL_KEYS.includes(key)) continue;
    const raw = storage.getItem(key);
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }
  return {
    app: 'FitTrack AI',
    export_version: 1,
    exported_at: now.toISOString(),
    note: 'Local browser data only. Demo password hashes are excluded. '
      + 'Supabase server-side data is not included in this export.',
    data,
  };
}

export function deleteAllLocalData(storage) {
  const keys = listLocalDataKeys(storage);
  keys.forEach((key) => storage.removeItem(key));
  return keys;
}

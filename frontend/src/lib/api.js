// Backend API base URL handling (Phase 10 deployment).
//
// The app works fully without the backend: calculations, meal/workout
// planning, tracking, progress, supplements and the assistant all run
// locally in the browser, and Supabase handles auth/persistence. The
// FastAPI service mirrors the same logic for API consumers. When
// VITE_API_BASE_URL is set (e.g. the Render URL in production), helpers
// here can reach it; otherwise they fall back to the local dev server.

const configured = import.meta.env?.VITE_API_BASE_URL?.trim();

export const API_BASE_URL = (configured || 'http://localhost:8000').replace(/\/+$/, '');

export const isApiConfigured = Boolean(configured);

export function apiUrl(path) {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${suffix}`;
}

// Returns the parsed /health payload, or null if the API is unreachable.
// Never throws: a sleeping free-tier backend must not break the UI.
export async function fetchApiHealth(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return null;
  try {
    const response = await fetchImpl(apiUrl('/health'));
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// ─── Centralized API Configuration ───────────────────────────────────────────
// All API requests in this application MUST import API_BASE_URL from here.
// No other file may define the backend base URL.
//
// Vite automatically injects VITE_* environment variables from:
//   - .env.development  (during `npm run dev`)
//   - .env.production   (during `npm run build`, Vercel)
//
// Production URL  : https://viyaan-ai-sales-intelligence-1.onrender.com/api/v1
// Development URL : http://localhost:4000/api/v1
//
// To override locally: set VITE_API_URL in a .env.local file.
// VITE_API_BASE_URL is supported for backward compatibility.

const _rawApiUrl =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000/api/v1' : 'https://viyaan-ai-sales-intelligence-1.onrender.com/api/v1');

/**
 * Base URL for all backend API calls.
 * Always resolves to the correct backend depending on the environment.
 * Trailing slashes are stripped to prevent double-slash paths.
 */
export const API_BASE_URL = _rawApiUrl.replace(/\/$/, '');

export const EMPLOYEE_SESSION_KEY = 'viyaan_employee_session';

// ─── Auth Helpers ─────────────────────────────────────────────────────────────

/**
 * Returns headers required for authenticated API requests.
 * Reads the auth token and workspace ID from storage.
 */
export function authHeaders() {
  const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
  const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
  return {
    Authorization: `Bearer ${token || ''}`,
    'x-workspace-id': workspaceId || '',
    'Content-Type': 'application/json'
  };
}

// ─── Session Helpers ──────────────────────────────────────────────────────────

/**
 * Reads and parses the saved employee session from localStorage/sessionStorage.
 * Returns null if no valid session exists.
 */
export function getEmployeeSession() {
  const raw = sessionStorage.getItem(EMPLOYEE_SESSION_KEY) || localStorage.getItem(EMPLOYEE_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(EMPLOYEE_SESSION_KEY);
    sessionStorage.removeItem(EMPLOYEE_SESSION_KEY);
    return null;
  }
}

/**
 * Persists the employee session to storage.
 * @param {object} session - The session object from the backend.
 * @param {boolean} [remember=true] - If true, persists to localStorage; otherwise sessionStorage.
 */
export function persistEmployeeSession(session, remember = true) {
  const storage = remember ? localStorage : sessionStorage;

  // Clear any existing session from the other storage first to avoid conflicts
  const otherStorage = remember ? sessionStorage : localStorage;
  [
    EMPLOYEE_SESSION_KEY,
    'viyaan_auth_token',
    'viyaan_workspace_id',
    'viyaan_employee_id',
    'viyaan_employee_name',
    'viyaan_employee_position',
    'viyaan_employee_department',
    'viyaan_employee_office',
    'viyaan_user_email',
    'viyaan_user_id'
  ].forEach(key => otherStorage.removeItem(key));

  storage.setItem(EMPLOYEE_SESSION_KEY, JSON.stringify(session));
  storage.setItem('viyaan_auth_token', session.accessToken || '');
  storage.setItem('viyaan_workspace_id', session.workspace?.id || '');
  storage.setItem('viyaan_employee_id', session.employee?.id || '');
  storage.setItem('viyaan_employee_name', session.employee?.name || '');
  storage.setItem('viyaan_employee_position', session.employee?.position || '');
  storage.setItem('viyaan_employee_department', session.employee?.department || '');
  storage.setItem('viyaan_employee_office', session.employee?.office || '');
  storage.setItem('viyaan_user_email', session.employee?.email || '');
  storage.setItem('viyaan_user_id', session.employee?.id || '');
}

/**
 * Clears all session keys from both localStorage and sessionStorage.
 * Call on logout.
 */
export function clearEmployeeSession() {
  const keys = [
    EMPLOYEE_SESSION_KEY,
    'viyaan_auth_token',
    'viyaan_refresh_token',
    'viyaan_workspace_id',
    'viyaan_employee_id',
    'viyaan_employee_name',
    'viyaan_employee_position',
    'viyaan_employee_department',
    'viyaan_employee_office',
    'viyaan_user_email',
    'viyaan_user_id'
  ];
  keys.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
}

// ─── Reusable Request Helper ──────────────────────────────────────────────────

/**
 * Centralized API request helper with error handling.
 * @param {string} path - The API path relative to API_BASE_URL (e.g. '/customers')
 * @param {RequestInit} [options={}] - Fetch options (method, body, headers, etc.)
 * @returns {Promise<any>} - Resolves with the parsed JSON `data` field.
 * @throws {Error} - Throws descriptive errors on HTTP errors or network failures.
 */
export async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const { returnEnvelope = false, signal: callerSignal, ...fetchOptions } = options;

  // Merge auth headers, but allow callers to override Content-Type (e.g. for FormData)
  const baseHeaders = authHeaders();
  if (options.body instanceof FormData) {
    delete baseHeaders['Content-Type'];
  }
  const mergedHeaders = { ...baseHeaders, ...(options.headers || {}) };

  let response;
  let timeoutId;
  let abortRequest;
  try {
    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(), 30_000);
    abortRequest = () => controller.abort();
    if (callerSignal) {
      if (callerSignal.aborted) controller.abort();
      else callerSignal.addEventListener('abort', abortRequest, { once: true });
    }

    response = await fetch(url, {
      ...fetchOptions,
      headers: mergedHeaders,
      signal: controller.signal
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const error = new Error(callerSignal?.aborted ? 'Request cancelled.' : 'Request timed out. Please try again.');
      error.status = 408;
      error.cancelled = Boolean(callerSignal?.aborted);
      throw error;
    }
    // Network error (e.g. backend offline, ERR_CONNECTION_REFUSED)
    const error = new Error('Unable to reach the server. Please check your internet connection.');
    error.status = 0;
    throw error;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (callerSignal && abortRequest) callerSignal.removeEventListener('abort', abortRequest);
  }

  let json;
  try {
    json = await response.json();
  } catch {
    json = {};
  }

  if (!response.ok) {
    const message =
      json?.error?.message ||
      json?.message ||
      `Request failed with status ${response.status}`;

    // Attach status code, error code, and details for downstream handling
    const error = new Error(message);
    error.status = response.status;
    error.code = json?.error?.code || null;
    error.details = json?.error?.details || null;

    // Notify the app shell to log the user out on session expiry.
    // Dispatching a global event keeps every api caller clean.
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent('viyaan:unauthorized', { detail: { message } }));
    }

    throw error;
  }

  if (returnEnvelope) return json;

  // Return the `data` envelope if present, otherwise the whole body
  return json.data !== undefined ? json.data : json;
}

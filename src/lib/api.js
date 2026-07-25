const configuredApiBaseUrl =
  (typeof __VIYAAN_API_BASE_URL__ === 'string' && __VIYAAN_API_BASE_URL__) ||
  import.meta.env?.VITE_API_BASE_URL ||
  (import.meta.env?.DEV ? 'http://localhost:4000/api/v1' : '/api/v1');

export const API_BASE_URL = configuredApiBaseUrl.replace(/\/$/, '');

export const EMPLOYEE_SESSION_KEY = 'viyaan_employee_session';

export function authHeaders() {
  const token = sessionStorage.getItem('viyaan_auth_token') || localStorage.getItem('viyaan_auth_token');
  const workspaceId = sessionStorage.getItem('viyaan_workspace_id') || localStorage.getItem('viyaan_workspace_id');
  return {
    Authorization: `Bearer ${token || ''}`,
    'x-workspace-id': workspaceId || '',
    'Content-Type': 'application/json'
  };
}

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
  storage.setItem('viyaan_auth_token', session.accessToken);
  storage.setItem('viyaan_workspace_id', session.workspace?.id || '');
  storage.setItem('viyaan_employee_id', session.employee?.id || '');
  storage.setItem('viyaan_employee_name', session.employee?.name || '');
  storage.setItem('viyaan_employee_position', session.employee?.position || '');
  storage.setItem('viyaan_employee_department', session.employee?.department || '');
  storage.setItem('viyaan_employee_office', session.employee?.office || '');
  storage.setItem('viyaan_user_email', session.employee?.email || '');
  storage.setItem('viyaan_user_id', session.employee?.id || '');
}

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

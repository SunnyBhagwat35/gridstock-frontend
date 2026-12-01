import type { Dashboard, Floor, LoadInput, Movement, Pallet, Role, Shuttle, User } from './types';

export const API_BASE = __API_BASE_URL__.replace(/\/+$/, '');
const TOKEN_KEY = 'gridstock-token';

/** An API failure with a user-facing message and per-field messages for forms. */
export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

// The token lives in sessionStorage: one sign-in per tab, gone when the tab closes.
// Trade-off (DESIGN.md): readable by scripts on this origin, so the UI renders no untrusted HTML.
let token: string | null = (() => {
  try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
})();
let onUnauthorized: (() => void) | null = null;

export function setToken(value: string | null) {
  token = value;
  try {
    if (value) sessionStorage.setItem(TOKEN_KEY, value);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* storage blocked: keep the token in memory only */ }
}
export const hasToken = () => !!token;
export function setUnauthorizedHandler(fn: (() => void) | null) { onUnauthorized = fn; }

function firstMessage(v: unknown): string {
  if (Array.isArray(v)) return firstMessage(v[0]);
  return typeof v === 'string' ? v : JSON.stringify(v);
}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method: init.method || 'GET',
      headers: {
        Accept: 'application/json',
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Token ${token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(body)) if (k !== 'detail') fields[k] = firstMessage(v);
    const message =
      (typeof body.detail === 'string' && body.detail) ||
      (Object.keys(fields).length ? 'Check the highlighted fields.' : `Request failed (${res.status}).`);
    if (res.status === 401 && path !== '/api/auth/login/') onUnauthorized?.();
    throw new ApiError(res.status, message, fields);
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login/', { method: 'POST', body: { username, password } }),
  logout: () => request<void>('/api/auth/logout/', { method: 'POST' }),
  me: () => request<User>('/api/auth/me/'),
  floor: () => request<Floor>('/api/locations/'),
  pallets: (search = '') => request<Pallet[]>(`/api/pallets/${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  load: (input: LoadInput) => request<Pallet>('/api/operations/load/', { method: 'POST', body: input }),
  unload: (location: string, pallet_number?: string) =>
    request<Pallet>('/api/operations/unload/', { method: 'POST', body: { location, pallet_number } }),
  movements: (limit = 20) => request<Movement[]>(`/api/movements/?limit=${limit}`),
  shuttle: () => request<Shuttle>('/api/shuttle/'),
  dashboard: () => request<Dashboard>('/api/dashboard/'),
  users: () => request<User[]>('/api/users/'),
  createUser: (body: { username: string; role: Role; password: string }) =>
    request<User>('/api/users/', { method: 'POST', body }),
  updateUser: (id: number, body: { role?: Role; is_active?: boolean }) =>
    request<User>(`/api/users/${id}/`, { method: 'PATCH', body }),
  setPassword: (id: number, password: string) =>
    request<void>(`/api/users/${id}/set-password/`, { method: 'POST', body: { password } }),
};

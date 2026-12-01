import { expect, request, type APIRequestContext, type Page } from '@playwright/test';

export type Role = 'admin' | 'auditor' | 'technician';

export const API = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

/** Demo credentials come only from the environment; nothing is embedded in the tests. */
export function creds(role: Role) {
  const key = role.toUpperCase();
  const username = process.env[`EVAL_${key}_USERNAME`] || `demo_${role}`;
  const password = process.env[`EVAL_${key}_PASSWORD`];
  if (!password) throw new Error(`Set EVAL_${key}_PASSWORD (and EVAL_${key}_USERNAME) before running the tests.`);
  return { username, password };
}

/** A unique, valid pallet number and barcode for this run, so the suite can be repeated. */
export function uniquePallet() {
  const n = Date.now() % 1e8;
  return { pallet_number: `PW-${n}`, barcode: String(90000000000 + n).slice(0, 13) };
}

export async function signIn(page: Page, role: Role) {
  const { username, password } = creds(role);
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('current-user')).toHaveText(username);
}

/** An authenticated API client for setup and cleanup, independent of the UI. */
export async function apiAs(role: Role): Promise<APIRequestContext> {
  const anon = await request.newContext({ baseURL: API });
  const res = await anon.post('/api/auth/login/', { data: creds(role) });
  expect(res.ok(), `API login as ${role} failed: ${res.status()}`).toBeTruthy();
  const { token } = await res.json();
  await anon.dispose();
  return request.newContext({ baseURL: API, extraHTTPHeaders: { Authorization: `Token ${token}` } });
}

export async function freeSlots(api: APIRequestContext): Promise<string[]> {
  const floor = await (await api.get('/api/locations/')).json();
  return floor.locations.filter((c: { status: string }) => c.status === 'free').map((c: { code: string }) => c.code);
}

/** Unload a test pallet if it is still in stock (cleanup must not fail the test). */
export async function unloadIfPresent(api: APIRequestContext, location: string, palletNumber: string) {
  await api.post('/api/operations/unload/', { data: { location, pallet_number: palletNumber } }).catch(() => undefined);
}

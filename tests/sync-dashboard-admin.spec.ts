import { expect, test } from '@playwright/test';
import { apiAs, freeSlots, signIn, uniquePallet, unloadIfPresent } from './helpers';

test('a change made in another session appears on the map within five seconds', async ({ page }) => {
  const api = await apiAs('technician');
  const [slot] = await freeSlots(api);
  test.skip(!slot, 'warehouse is full');
  const p = uniquePallet();
  try {
    await signIn(page, 'auditor');
    await page.goto('/map');
    const cell = page.getByTestId(`cell-${slot}`);
    await expect(cell).toHaveAttribute('data-status', 'free');

    // Another session (the technician, through the API) loads the slot.
    const res = await api.post('/api/operations/load/', { data: { ...p, product_name: 'Other session', quantity: 2, location: slot } });
    expect(res.status()).toBe(201);
    await expect(cell).toHaveAttribute('data-status', 'occupied', { timeout: 5_000 });
    await expect(cell).toContainText(p.pallet_number);

    await api.post('/api/operations/unload/', { data: { location: slot, pallet_number: p.pallet_number } });
    await expect(cell).toHaveAttribute('data-status', 'free', { timeout: 5_000 });
  } finally {
    await unloadIfPresent(api, slot, p.pallet_number);
    await api.dispose();
  }
});

test('auditor dashboard matches live stock and shows seven days of history', async ({ page }) => {
  const api = await apiAs('auditor');
  const dash = await (await api.get('/api/dashboard/')).json();
  await api.dispose();
  expect(dash.history).toHaveLength(7);
  expect(dash.history.at(-1).live).toBe(true);
  expect(dash.history.at(-1).occupied).toBe(dash.occupied);

  await signIn(page, 'auditor');
  await expect(page.getByTestId('stat-occupied')).toContainText(String(dash.occupied));
  await expect(page.getByTestId('stat-free')).toContainText(String(dash.free));
  const chart = page.getByTestId('occupancy-chart');
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute('aria-label', new RegExp(dash.history.map((d: { occupied: number }) => d.occupied).join(', ')));
  // Every pallet in stock is listed; clicking one opens it on the map.
  await expect(page.getByTestId('pallet-table').locator('tbody tr')).toHaveCount(dash.occupied || 1);
  if (dash.occupied) {
    await page.getByTestId('pallet-table').locator('tbody tr').first().click();
    await expect(page).toHaveURL(/\/map$/);
    await expect(page.getByTestId('slot-details')).toBeVisible();
  }
});

test('shuttle page shows the stored identifier, status and battery', async ({ page }) => {
  const api = await apiAs('technician');
  const s = await (await api.get('/api/shuttle/')).json();
  await api.dispose();
  await signIn(page, 'technician');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Shuttle' }).click();
  await expect(page.getByTestId('shuttle-code')).toHaveText(s.code);
  await expect(page.getByTestId('shuttle-status')).toContainText(s.status_label);
  await expect(page.getByTestId('shuttle-battery')).toContainText(String(s.battery_percent));
});

test('admin creates a technician, and removing access blocks their sign-in', async ({ page, browser }) => {
  const username = `pw.tech.${Date.now() % 1e7}`;
  const password = `Pw-${Date.now()}-Strong`;
  await signIn(page, 'admin');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: 'Create user' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create user' });
  await dialog.getByLabel('Username').fill(username);
  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await dialog.getByLabel('Confirm password').fill(password);
  await dialog.getByRole('button', { name: 'Create user' }).click();
  await expect(page.getByText(`Created ${username}`)).toBeVisible();
  const row = page.getByTestId(`user-row-${username}`);
  await expect(row).toContainText('Active');

  // The new account can sign in…
  const other = await browser.newPage();
  await other.goto('/login');
  await other.getByLabel('Username').fill(username);
  await other.getByLabel('Password').fill(password);
  await other.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByTestId('current-user')).toHaveText(username);

  // …until the admin removes access: the open session ends and sign-in is refused.
  await row.getByRole('button', { name: `Remove access for ${username}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: `Remove ${username}` }).click();
  await expect(row).toContainText('Access removed');
  await other.reload();
  await expect(other).toHaveURL(/\/login$/);
  await other.getByLabel('Username').fill(username);
  await other.getByLabel('Password').fill(password);
  await other.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByRole('alert')).toContainText('Invalid username or password');
  await other.close();
});

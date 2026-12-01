import { expect, request, test } from '@playwright/test';
import { API, apiAs, creds, signIn } from './helpers';

test.describe('sign-in and role-based access', () => {
  test('wrong password is refused with a clear message', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(creds('technician').username);
    await page.getByLabel('Password').fill('definitely-not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('protected pages redirect to sign-in when signed out', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('technician lands on the map, can load, and has no dashboard or users', async ({ page }) => {
    await signIn(page, 'technician');
    await expect(page).toHaveURL(/\/map$/);
    await expect(page.getByTestId('current-role')).toHaveText('Technician');
    await expect(page.getByRole('button', { name: /Load pallet/ })).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link', { name: 'Floor map' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0);
    await page.goto('/users');
    await expect(page.getByTestId('forbidden')).toBeVisible();
  });

  test('auditor is read-only: lands on the dashboard, no load or unload controls', async ({ page }) => {
    await signIn(page, 'auditor');
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Floor map' }).click();
    await expect(page.getByText('Read-only')).toBeVisible();
    await expect(page.getByRole('button', { name: /Load pallet/ })).toHaveCount(0);
    // Select an occupied slot: details show, but there is no unload button.
    await page.locator('[data-status="occupied"]').first().click();
    await expect(page.getByTestId('slot-details')).toContainText('Only technicians and admins can unload');
    await expect(page.getByRole('button', { name: /Unload/ })).toHaveCount(0);
  });

  test('the API enforces roles too, not just the UI', async () => {
    const auditor = await apiAs('auditor');
    const tech = await apiAs('technician');
    const load = await auditor.post('/api/operations/load/', {
      data: { pallet_number: 'P-NOPE1', barcode: '11223344', product_name: 'x', quantity: 1, location: 'E5' },
    });
    expect(load.status()).toBe(403);
    expect((await tech.get('/api/dashboard/')).status()).toBe(403);
    expect((await tech.get('/api/users/')).status()).toBe(403);
    const anon = await request.newContext({ baseURL: API });
    expect((await anon.get('/api/locations/')).status()).toBe(401);
    await Promise.all([auditor.dispose(), tech.dispose(), anon.dispose()]);
  });

  test('signing out ends the session', async ({ page }) => {
    await signIn(page, 'admin');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/map');
    await expect(page).toHaveURL(/\/login$/);
  });
});

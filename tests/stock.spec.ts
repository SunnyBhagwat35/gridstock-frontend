import { expect, test } from '@playwright/test';
import { apiAs, freeSlots, signIn, uniquePallet, unloadIfPresent } from './helpers';

test.describe('loading and unloading pallets', () => {
  test('technician loads a pallet into a free slot, then unloads it', async ({ page }) => {
    const api = await apiAs('technician');
    const [slot] = await freeSlots(api);
    test.skip(!slot, 'warehouse is full');
    const p = uniquePallet();
    try {
      await signIn(page, 'technician');
      const occupiedBefore = Number(await page.getByTestId('occupied-count').innerText());

      // Select the free slot and load straight into it.
      await page.getByTestId(`cell-${slot}`).click();
      await page.getByRole('button', { name: `Load into ${slot}` }).click();
      const dialog = page.getByRole('dialog', { name: 'Load pallet' });
      await expect(dialog.getByLabel('Destination slot')).toHaveValue(slot);
      await dialog.getByLabel('Pallet number').fill(p.pallet_number);
      await dialog.getByLabel('Barcode').fill(p.barcode);
      await dialog.getByLabel('Item / product name').fill('Playwright Test Crate');
      await dialog.getByLabel('Quantity').fill('12');
      await dialog.getByRole('button', { name: 'Load and transfer' }).click();

      await expect(dialog).toBeHidden();
      await expect(page.getByText(`Loaded ${p.pallet_number} into ${slot}`)).toBeVisible();
      const cell = page.getByTestId(`cell-${slot}`);
      await expect(cell).toHaveAttribute('data-status', 'occupied');
      await expect(cell).toContainText(p.pallet_number);
      await expect(page.getByTestId('occupied-count')).toHaveText(String(occupiedBefore + 1));
      await expect(page.getByTestId('details-pallet')).toHaveText(p.pallet_number);

      // Unload asks first, then frees the slot.
      await page.getByRole('button', { name: /Unload to A1/ }).click();
      await page.getByRole('button', { name: `Unload ${p.pallet_number}` }).click();
      await expect(page.getByText(`Unloaded ${p.pallet_number} from ${slot}`)).toBeVisible();
      await expect(cell).toHaveAttribute('data-status', 'free');
      await expect(page.getByTestId('occupied-count')).toHaveText(String(occupiedBefore));
    } finally {
      await unloadIfPresent(api, slot, p.pallet_number);
      await api.dispose();
    }
  });

  test('the load form explains every invalid field and offers only free slots', async ({ page }) => {
    await signIn(page, 'technician');
    await page.getByRole('button', { name: /Load pallet/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Load pallet' });
    await dialog.getByRole('button', { name: 'Load and transfer' }).click();
    await expect(dialog.getByText('Enter a pallet number.')).toBeVisible();
    await expect(dialog.getByText('Enter a barcode.')).toBeVisible();
    await expect(dialog.getByText('Enter the item or product name.')).toBeVisible();
    await expect(dialog.getByText('Enter a quantity.')).toBeVisible();
    await expect(dialog.getByText('Choose a destination slot.')).toBeVisible();

    await dialog.getByLabel('Barcode').fill('12ab');
    await dialog.getByLabel('Quantity').fill('0');
    await dialog.getByRole('button', { name: 'Load and transfer' }).click();
    await expect(dialog.getByText('Barcode must be 8–14 digits.')).toBeVisible();
    await expect(dialog.getByText('Use a whole number from 1 to 10,000.')).toBeVisible();

    // A1 and occupied slots are never offered as destinations.
    const options = await dialog.getByLabel('Destination slot').locator('option').allTextContents();
    expect(options).not.toContain('A1');
    const occupied = await page.locator('[data-status="occupied"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace('cell-', '')));
    for (const code of occupied) expect(options).not.toContain(code);
  });

  test('a duplicate pallet number already in stock is refused by the server', async ({ page }) => {
    const api = await apiAs('technician');
    const [slotA, slotB] = await freeSlots(api);
    test.skip(!slotB, 'need two free slots');
    const p = uniquePallet();
    const created = await api.post('/api/operations/load/', { data: { ...p, product_name: 'Seeded by test', quantity: 3, location: slotA } });
    expect(created.status()).toBe(201);
    try {
      await signIn(page, 'technician');
      await page.getByTestId(`cell-${slotB}`).click();
      await page.getByRole('button', { name: `Load into ${slotB}` }).click();
      const dialog = page.getByRole('dialog', { name: 'Load pallet' });
      await dialog.getByLabel('Pallet number').fill(p.pallet_number);
      await dialog.getByLabel('Barcode').fill('77' + p.barcode.slice(2));
      await dialog.getByLabel('Item / product name').fill('Duplicate number');
      await dialog.getByLabel('Quantity').fill('1');
      await dialog.getByRole('button', { name: 'Load and transfer' }).click();
      await expect(dialog.getByText('This pallet number is already in stock.')).toBeVisible();
      await expect(dialog).toBeVisible();
      await expect(page.getByTestId(`cell-${slotB}`)).toHaveAttribute('data-status', 'free');
    } finally {
      await unloadIfPresent(api, slotA, p.pallet_number);
      await api.dispose();
    }
  });

  test('loading into a slot another session just filled is refused, not double-booked', async () => {
    const api = await apiAs('technician');
    const [slot] = await freeSlots(api);
    test.skip(!slot, 'warehouse is full');
    const a = uniquePallet();
    const b = { pallet_number: `${a.pallet_number}B`, barcode: `8${a.barcode.slice(1)}` };
    // Fire both loads at once: exactly one may win.
    const [r1, r2] = await Promise.all([
      api.post('/api/operations/load/', { data: { ...a, product_name: 'Race A', quantity: 1, location: slot } }),
      api.post('/api/operations/load/', { data: { ...b, product_name: 'Race B', quantity: 1, location: slot } }),
    ]);
    try {
      expect([r1.status(), r2.status()].sort()).toEqual([201, 409]);
      const floor = await (await api.get('/api/locations/')).json();
      expect(floor.locations.find((c: { code: string }) => c.code === slot).status).toBe('occupied');
    } finally {
      await unloadIfPresent(api, slot, r1.status() === 201 ? a.pallet_number : b.pallet_number);
      await api.dispose();
    }
  });
});

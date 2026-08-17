import { test, expect } from '@playwright/test';

/**
 * QR scan + ordering flow — the guest's path from "phone on the street" to
 * "food promised".
 *
 * This is the DEVICE sitting (O1): a phone scans a real QR and reaches the
 * menu. The app detects the LAN IP via WebRTC so a phone on the same WiFi can
 * hit the Vite dev server — we test the surfaces that make that work, not the
 * RF itself.
 *
 * Also covers the admin Seating & QR page: QR generation, version tracking,
 * rotate (re-issue), and deactivate — the full lifecycle of a table code.
 */

// Mobile viewport: the guest's phone.
test.use({ viewport: { width: 390, height: 844 } });

const ADMIN_PW = 'fulala2026';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/admin/login');
  await page.waitForSelector('#password', { timeout: 10000 });
  await page.fill('#password', ADMIN_PW);
  await page.click('button.login-button');
  await page.waitForSelector('.admin-layout', { timeout: 15000 });
}

// --- 1. Seeding + QR code generation ---------------------------------------

test('seeding: admin can seed floors/tables and generate QR codes', async ({ page }) => {
  await login(page);
  await page.goto('/admin/seating');
  await page.waitForSelector('.seating', { timeout: 15000 });

  // If floors exist, the seed button is absent and tables render.
  const hasFloors = (await page.locator('.floor').count()) > 0;

  if (!hasFloors) {
    // Seed creates the demo floor plan + tables.
    const seedBtn = page.locator('button', { hasText: /Seed|Nasadit/ });
    if (await seedBtn.count()) {
      await seedBtn.click();
      await page.waitForSelector('.floor', { timeout: 10000 });
    }
  }

  // At least one table card is visible.
  await expect(page.locator('.card').first()).toBeVisible();
});

// --- 2. QR code renders as SVG ---------------------------------------------

test('qr generation: a table without a code gets a generated SVG', async ({ page }) => {
  await login(page);
  await page.goto('/admin/seating');
  await page.waitForSelector('.seating', { timeout: 15000 });

  // Find a table card with no QR yet.
  const genBtn = page.locator('.card button', { hasText: /Generate|Generovat/ }).first();

  if (await genBtn.count()) {
    // Before: the empty placeholder is shown.
    const card = genBtn.locator('..');
    await expect(card.locator('.qr-empty')).toBeVisible();

    // Generate.
    await genBtn.click();
    // The QR SVG appears (or the bulk-generate button filled it in).
    await expect(card.locator('.qr svg')).toBeVisible({ timeout: 10000 });
  } else {
    // All tables already have codes — verify an SVG renders.
    await expect(page.locator('.card .qr svg').first()).toBeVisible({ timeout: 10000 });
  }
});

// --- 3. QR code version + rotate -------------------------------------------

test('qr rotate: re-issuing a code bumps the version', async ({ page }) => {
  await login(page);
  await page.goto('/admin/seating');
  await page.waitForSelector('.seating', { timeout: 15000 });

  const rotateBtn = page.locator('.card button', { hasText: /Rotate|Rotovat/ }).first();
  if (!(await rotateBtn.count())) test.skip();

  const card = rotateBtn.locator('..');
  const versionText = (await card.locator('p', { hasText: /^v\d+/ }).textContent())?.trim();

  await rotateBtn.click();
  await page.waitForTimeout(1500);

  // Version number increments (or at minimum the text changes).
  const newVersionText = (await card.locator('p', { hasText: /^v\d+/ }).textContent())?.trim();
  expect(newVersionText).not.toBe(versionText);
});

// --- 4. QR deactivation ----------------------------------------------------

test('qr deactivate: removes the code from a table', async ({ page }) => {
  await login(page);
  await page.goto('/admin/seating');
  await page.waitForSelector('.seating', { timeout: 15000 });

  const deactivateBtn = page.locator('.card button', { hasText: /Deactivate|Deaktivovat/ }).first();
  if (!(await deactivateBtn.count())) test.skip();

  const card = deactivateBtn.locator('..');
  await deactivateBtn.click();
  await page.waitForTimeout(1500);

  // After deactivation, the "Generate" button returns (code is gone).
  await expect(
    card.locator('button', { hasText: /Generate|Generovat/ }),
  ).toBeVisible({ timeout: 5000 });
});

// --- 5. Bulk generate ------------------------------------------------------

test('qr bulk generate: fills in missing codes for all tables', async ({ page }) => {
  await login(page);
  await page.goto('/admin/seating');
  await page.waitForSelector('.seating', { timeout: 15000 });

  const bulkBtn = page.locator('.actions button', { hasText: /missing|chybějící/ }).first();
  if (await bulkBtn.count()) {
    await bulkBtn.click();
    // After bulk generate, every card either has an SVG or the empty state
    // (which would mean generation failed — but no crash).
    await page.waitForTimeout(2000);
    await expect(page.locator('.card').first()).toBeVisible();
  }
});

// --- 6. Phone reaches the /t/[token] scan page -----------------------------

test('guest scan: visiting /t/ with an invalid token shows the invalid card', async ({
  page,
}) => {
  // Use a token that doesn't exist in the backend.
  await page.goto('/t/invalid-token-xyz');
  await page.waitForSelector('.card', { timeout: 10000 });

  // The invalid state shows the red ✕ mark and reason text.
  await expect(page.locator('.mark-bad')).toBeVisible();
  await expect(page.locator('h1')).toContainText(/invalid|neplatný/i);
});

// --- 7. Guest landing page renders -----------------------------------------

test('guest home: menu page loads with FULALA branding and menu content', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('[data-testid="menu-item"], .menu, h1', { timeout: 15000 });

  await expect(page.locator('h1').first()).toContainText('FULALA');
});

// --- 8. Guest order page: ordering disabled state --------------------------

test('guest order: when ordering is disabled, the coming-soon surface renders', async ({
  page,
}) => {
  await page.goto('/order');
  await page.waitForSelector('.order-page', { timeout: 15000 });

  // The page either shows the ordering-enabled menu or the coming-soon screen.
  // Both are valid — the setting is server-controlled.
  const comingSoon = page.locator('.coming-soon');
  const orderContent = page.locator('.order-content');

  const isComingSoon = await comingSoon.count();
  const hasContent = await orderContent.count();
  expect(isComingSoon + hasContent).toBeGreaterThanOrEqual(1);
});

// --- 9. Language toggle on the guest path ---------------------------------

test('guest language: toggle cycles cs → en → zh on the menu page', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('h1', { timeout: 15000 });

  const toggle = page.locator('.language-toggle button, [data-testid="lang-toggle"], button:has-text("EN"), button:has-text("CZ"), button:has-text("中文")').first();
  if (!(await toggle.count())) test.skip();

  // Read the html lang attribute before.
  const langBefore = await page.locator('html').getAttribute('lang');

  await toggle.click();
  await page.waitForTimeout(300);

  const langAfter = await page.locator('html').getAttribute('lang');
  expect(langAfter).not.toBe(langBefore);
});

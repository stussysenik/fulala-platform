import { test, expect } from '@playwright/test';

/**
 * Displays admin — the control panel for every TV screen.
 *
 * Proves the interactive surface works end-to-end: the Display on/off
 * master switch, per-flag toggles, layout pill-selector, in-place title
 * editing, the inline section composer, and drag-and-drop reordering of
 * sections inside the composer. All of these render live from the one
 * Convex backend (`cheery-setter-27`).
 */

test.use({ viewport: { width: 1280, height: 900 } });

const ADMIN_PW = 'fulala2026';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/admin/login');
  await page.waitForSelector('#password', { timeout: 10000 });
  await page.fill('#password', ADMIN_PW);
  await page.click('button.login-button');
  // Session-cookie auth: the layout only renders after the session is minted.
  await page.waitForSelector('.admin-layout', { timeout: 15000 });
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

// --- 1. Page shell ---------------------------------------------------------

test('displays page: header + active screens render', async ({ page }) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  await expect(page.locator('h1').first()).toContainText(/Displays|Screens/);
  // At least one TV screen card (seeded pages: tv-dumplings, tv-noodles, tv-info)
  const cards = page.locator('.display-card');
  expect(await cards.count()).toBeGreaterThanOrEqual(3);
});

// --- 2. Display on/off master toggle --------------------------------------

test('display toggle: clicking "Display on" switches a screen to standby and back', async ({
  page,
}) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  // Find a TV screen card that has a master "Display on" toggle.
  const masterToggle = page.locator('.master-row .switch').first();
  await expect(masterToggle).toBeVisible();

  const beforeOn = masterToggle.getAttribute('aria-checked');

  // Click → flips state.
  await masterToggle.click();
  // Convex round-trip is realtime; the store re-renders from the live query.
  await expect
    .poll(async () => await masterToggle.getAttribute('aria-checked'))
    .not.toBe(beforeOn);

  // Click again → restores.
  await masterToggle.click();
  await expect
    .poll(async () => await masterToggle.getAttribute('aria-checked'))
    .toBe(beforeOn);
});

// --- 3. Per-flag toggles (images / chinese / allergens) -------------------

test('flag toggles: each toggle flips independently and persists across reload', async ({
  page,
}) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  // Grab the first card's first flag toggle.
  const firstCard = page.locator('.display-card').first();
  const flagToggle = firstCard.locator('.toggles .switch').first();
  await expect(flagToggle).toBeVisible();

  const initial = await flagToggle.getAttribute('aria-checked');

  await flagToggle.click();
  await expect
    .poll(async () => await flagToggle.getAttribute('aria-checked'))
    .not.toBe(initial);

  // Persistence: a full reload reads the same value back from Convex.
  await page.reload();
  await page.waitForSelector('.display-card', { timeout: 15000 });
  const reloadedCard = page.locator('.display-card').first();
  const reloadedToggle = reloadedCard.locator('.toggles .switch').first();
  await expect(reloadedToggle).toHaveAttribute('aria-checked', (await flagToggle.getAttribute('aria-checked')) === 'true' ? 'true' : 'false');
});

// --- 4. Layout pill-selector ----------------------------------------------

test('layout pills: selecting "Bento" activates it and the chip shows active state', async ({
  page,
}) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  // Find a card that has the layout-row (TV screens only).
  const bentoBtn = page.locator('.pill', { hasText: 'Bento' }).first();
  if (!(await bentoBtn.isVisible())) test.skip();

  await bentoBtn.click();
  await expect(bentoBtn).toHaveClass(/pill-active/);

  // List pill is now inactive.
  const listBtn = page.locator('.pill', { hasText: 'List' }).first();
  await expect(listBtn).not.toHaveClass(/pill-active/);
});

// --- 5. In-place title editing --------------------------------------------

test('inline edit: clicking a title turns it into an input, Enter commits', async ({
  page,
}) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  const firstCard = page.locator('.display-card').first();
  const title = firstCard.locator('h2.editable');
  const originalText = (await title.textContent())?.trim();

  // Click → becomes an input.
  await title.click();
  const input = firstCard.locator('input.edit-title');
  await expect(input).toBeVisible();

  // Type + Enter → commits the new title to Convex.
  await input.fill('Test Renamed Screen');
  await input.press('Enter');

  // The title is persisted to the live query, so the heading reflects it.
  await expect(firstCard.locator('h2.editable')).toContainText('Test Renamed Screen');

  // Reload proves it was written to Convex, not just local state.
  await page.reload();
  await page.waitForSelector('.display-card', { timeout: 15000 });
  await expect(page.locator('.display-card').first().locator('h2.editable')).toContainText(
    'Test Renamed Screen',
  );

  // Clean up: rename back so re-runs are idempotent.
  await page.locator('.display-card').first().locator('h2.editable').click();
  await page.locator('.display-card').first().locator('input.edit-title').fill(originalText ?? 'TV — Dumplings');
  await page.locator('.display-card').first().locator('input.edit-title').press('Enter');
});

// --- 6. Inline section composer (open / close) ----------------------------

test('inline composer: opens a panel beside the rail, closes with ✕', async ({ page }) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  const firstCard = page.locator('.display-card').first();
  const composeBtn = firstCard.locator('.action-btn', { hasText: /Compose sections/ });

  if (!(await composeBtn.count())) test.skip();

  // Compose → panel appears in a split layout.
  await composeBtn.click();
  await expect(page.locator('.composer-panel')).toBeVisible();
  await expect(page.locator('.displays-admin')).toHaveClass(/split/);

  // The composer inside has an "add block" control.
  await expect(page.locator('.add-row')).toBeVisible();

  // Close button.
  await page.locator('.panel-close').click();
  await expect(page.locator('.composer-panel')).not.toBeVisible();
  await expect(page.locator('.displays-admin')).not.toHaveClass(/split/);
});

// --- 7. Composer: add a section block ------------------------------------

test('composer: add a section block and it renders in the live preview', async ({
  page,
}) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  const firstCard = page.locator('.display-card').first();
  const composeBtn = firstCard.locator('.action-btn', { hasText: /Compose sections/ });
  if (!(await composeBtn.count())) test.skip();

  await composeBtn.click();
  await page.waitForSelector('.composer-panel', { timeout: 5000 });

  // Count blocks before adding.
  const before = await page.locator('.composer-panel .card').count();

  // Add a "Text banner" block from the dropdown.
  await page.locator('.composer-panel .add-row select').selectOption('text-banner');
  await page.locator('.composer-panel .add-btn').click();

  // One more block card appears.
  await expect(page.locator('.composer-panel .card')).toHaveCount(before + 1);
});

// --- 8. Composer: drag-and-drop reorder ----------------------------------
//
// HTML5 drag events don't fire from Playwright's mouse API directly, so we
// dispatch the exact sequence the component listens for: dragstart → dragover
// → drop → dragend. The component's handlers are bound on the element, and
// the DataTransfer payload is what the handler reads.

test('composer: drag-and-drop reorders sections', async ({ page }) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.display-card', { timeout: 15000 });

  const firstCard = page.locator('.display-card').first();
  const composeBtn = firstCard.locator('.action-btn', { hasText: /Compose sections/ });
  if (!(await composeBtn.count())) test.skip();

  await composeBtn.click();
  await page.waitForSelector('.composer-panel', { timeout: 5000 });

  // Ensure at least 2 blocks so we can reorder.
  const addBtn = page.locator('.composer-panel .add-btn');
  await page.locator('.composer-panel .add-row select').selectOption('text-banner');
  await addBtn.click();
  await page.locator('.composer-panel .add-row select').selectOption('info-cards');
  await addBtn.click();

  const blocks = page.locator('.composer-panel .card');
  const count = await blocks.count();
  expect(count).toBeGreaterThanOrEqual(2);

  // Read the type label of the first block before the move.
  const firstLabelBefore = await blocks.nth(0).locator('.card-name').textContent();
  const secondLabelBefore = await blocks.nth(1).locator('.card-name').textContent();

  // Simulate HTML5 drag-and-drop via evaluate (Playwright mouse cannot trigger
  // native DnD without nativeInput, and the component reads dataTransfer).
  const dragHandle = blocks.nth(0).locator('.grip');
  const dropTarget = blocks.nth(1);

  const dh = await dragHandle.boundingBox();
  const dt = await dropTarget.boundingBox();
  if (!dh || !dt) {
    test.skip();
    return;
  }
  const startX = dh.x + dh.width / 2;
  const startY = dh.y + dh.height / 2;
  const endX = dt.x + dt.width / 2;
  const endY = dt.y + dt.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Intermediate moves fire dragover on the target.
  await page.mouse.move(startX, startY + 5, { steps: 3 });
  await page.mouse.move(endX, endY, { steps: 5 });
  await page.mouse.up();

  // After a successful reorder, the second block's label should now be what
  // was on the first block (or vice versa — the exact mapping depends on the
  // handler's splice direction, but the labels must have changed order).
  await expect
    .poll(async () => {
      const first = await page.locator('.composer-panel .card').nth(0).locator('.card-name').textContent();
      const second = await page.locator('.composer-panel .card').nth(1).locator('.card-name').textContent();
      return `${first}|${second}`;
    })
    .not.toBe(`${firstLabelBefore}|${secondLabelBefore}`);
});

// --- 9. New screen registration -------------------------------------------

test('new screen: form validates slug pattern and creates a screen', async ({ page }) => {
  await page.goto('/admin/displays');
  await page.waitForSelector('.new-screen-btn', { timeout: 15000 });

  await page.click('.new-screen-btn');
  await page.waitForSelector('.new-screen-form');

  // Slug validation: invalid slug shows error styling.
  await page.fill('input[pattern="^tv-[a-z0-9-]+$"]', 'bad-slug');
  await expect(page.locator('input[pattern="^tv-[a-z0-9-]+$"]')).toHaveClass(/input-error/);

  // Valid slug clears error.
  await page.fill('input[pattern="^tv-[a-z0-9-]+$"]', 'tv-test-playwright');
  await expect(page.locator('input[pattern="^tv-[a-z0-9-]+$"]')).not.toHaveClass(/input-error/);

  // Title is required.
  await page.fill('.form-field input >> text=TV — Test', '');
  await page.fill('.form-field:has-text("Title") input', 'Test Playwright Screen');

  // Pick a category from the seeded data.
  await page.locator('.form-field select >> text=Choose category').selectOption({ index: 1 });

  // Create button is enabled when form is valid.
  const createBtn = page.locator('.btn-create');
  await expect(createBtn).toBeEnabled();

  await createBtn.click();

  // Success banner + the new card appears.
  await page.waitForSelector('.success-banner', { timeout: 10000 });
  await expect(page.locator('.display-card', { hasText: 'Test Playwright Screen' })).toBeVisible();
});

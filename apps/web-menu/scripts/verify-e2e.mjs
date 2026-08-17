import { chromium } from 'playwright';
const BASE = 'http://localhost:5173';
const browser = await chromium.launch();
const results = [];

// ── TEST 1: Guest scan on fresh server ──
console.log('\n[TEST 1] Guest scans QR on fresh dev server');
const page = await browser.newContext({ viewport: { width: 390, height: 844 } }).then((c) => c.newPage());
const TOKEN = 'pP2FyZkUndoYoPozaVIOTw';
await page.goto(`${BASE}/t/${TOKEN}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const r1 = await page.evaluate(() => ({
  hasWelcome: document.body.innerText.includes('Vítejte') || document.body.innerText.includes('Welcome'),
  hasInvalid: document.body.innerText.includes('není platný') || document.body.innerText.includes('not valid'),
  stillLoading: document.body.innerText.includes('Načítání') || document.body.innerText.includes('Loading'),
  hasTable: document.body.innerText.includes('2-1'),
}));
console.log('  result:', JSON.stringify(r1));
results.push(['scan page resolves', r1.hasWelcome && r1.hasTable && !r1.stillLoading]);

if (r1.hasWelcome) {
  const btn = page.locator('button').filter({ hasText: /Objednat|Order/ }).first();
  if (await btn.count() > 0) {
    await btn.click();
    await page.waitForTimeout(2500);
    const r2 = await page.evaluate(() => document.body.innerText.slice(0, 100));
    console.log('  -> order page:', r2.slice(0, 60));
    results.push(['navigates to /order', r2.includes('FULALA') || r2.includes('DUMPLING')]);
  }
}

// ── TEST 2: Admin login ──
console.log('\n[TEST 2] Admin login');
const adminPage = await browser.newContext({ viewport: { width: 1280, height: 900 } }).then((c) => c.newPage());
await adminPage.goto(`${BASE}/admin/seating`, { waitUntil: 'networkidle' });
await adminPage.locator('input').first().fill('owner@fulala.test');
await adminPage.locator('input[type="password"]').first().fill('owner1234');
await adminPage.locator('button').filter({ hasText: /Přihlásit|Login/ }).first().click();
await adminPage.waitForFunction(() => !document.body.innerText.includes('Přihlaste se'), { timeout: 15000 }).catch(() => {});
await adminPage.waitForTimeout(2000);
const r3 = await adminPage.evaluate(() => ({
  loggedIn: !document.body.innerText.includes('Přihlaste se') && !document.body.innerText.includes('Přihlášení administrátora'),
  hasSeating: document.body.innerText.includes('Stoly') || document.body.innerText.includes('QR'),
}));
console.log('  result:', JSON.stringify(r3));
results.push(['admin login works', r3.loggedIn]);

// ── TEST 3: Menu page public ──
console.log('\n[TEST 3] Public menu page');
const menuPage = await browser.newPage();
await menuPage.goto(`${BASE}/menu`, { waitUntil: 'networkidle' });
await menuPage.waitForTimeout(2000);
const r4 = await menuPage.evaluate(() => document.body.innerText.slice(0, 80));
console.log('  menu:', r4.slice(0, 60));
results.push(['menu page loads', r4.includes('DUMPLING') || r4.includes('FULALA')]);

await browser.close();

console.log('\n═══ RESULTS ═══');
let allPass = true;
for (const [name, pass] of results) {
  console.log(`  ${pass ? '✓' : '✗'} ${name}`);
  if (!pass) allPass = false;
}
console.log(allPass ? '\n✓ ALL PASS' : '\n✗ SOME FAILED');
process.exit(allPass ? 0 : 1);

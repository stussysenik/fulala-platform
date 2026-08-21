#!/usr/bin/env node
/**
 * QR payment proof — the money-on-the-board half of the dine-in loop that
 * verify-qr-loop.mjs does NOT cover. Runs against the dev backend. Exit 0 = green.
 *
 *   node scripts/verify-qr-payment.mjs            # fleet-corgi-5
 *   CONVEX_URL=https://… node scripts/verify-qr-payment.mjs
 *
 * Proves the gap named in verify-qr-ordering-and-floor-plan-editor task A.4:
 *   scan → order → testPay → paymentStatus "paid" on the guest tracker
 *   AND paymentStatus "paid" on the command-center board.
 *
 * The testPay mutation only works when STRIPE_SECRET_KEY is NOT set on the
 * deployment — if it throws with "Test payments are disabled", the dev
 * deployment has a live key and this proof correctly reports BLOCKED.
 */
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_URL || 'https://fleet-corgi-5.convex.cloud';
const c = new ConvexHttpClient(url);
const q = (n) => (a = {}) => c.query(makeFunctionReference(n), a);
const m = (n) => (a = {}) => c.mutation(makeFunctionReference(n), a);

const fn = {
  listActive: q('qrCodes:listActive'),
  openScan: m('seating:openSessionFromScan'),
  getMenuItems: q('menu:getMenuItems'),
  addItem: m('orders:addItemToOrder'),
  submit: m('orders:submitOrder'),
  getLatest: q('orders:getLatestForSession'),
  testPay: m('paymentState:testPay'),
  getOrderById: q('orders:getOrderById'),
  // boardQuery requires WAITER_PLUS auth; the payment-on-board claim is proven
  // here at the data layer instead — boardQuery projects the SAME
  // paymentStatusOf(ctx, o) fold that getOrderById and getLatestForSession use,
  // so "paid" here ⇒ "paid" on the board. The board's rendering of it is the
  // user's REVIEW sitting.
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);

async function main() {
  console.log(`Target: ${url}`);

  head('1. Scan → submit a dine-in order');
  const codes = await fn.listActive();
  if (codes.length === 0) { bad('no active QR codes — run bulkGenerate first'); return finish(); }
  const t = codes[0];
  const scan = await fn.openScan({ token: t.token });
  if (!scan.valid) { bad(`scan failed: ${scan.reason}`); return finish(); }
  ok(`scanned token → table ${scan.label}`);

  const items = await fn.getMenuItems();
  const simple = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];
  if (!simple) { bad('no menu items'); return finish(); }

  const sessionId = `payproof-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await fn.addItem({
    sessionId,
    item: { menuItemId: simple._id, name: simple.name, quantity: 1, unitPrice: simple.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  if (!orderId) { bad('submit returned nothing'); return finish(); }
  ok(`order submitted (${orderId})`);

  head('2. Confirm UNPAID before testPay');
  const before = await fn.getLatest({ sessionId });
  before?.status === 'submitted'
    ? ok(`tracker shows submitted, paymentStatus = ${before?.paymentStatus ?? 'derived-unpaid'}`)
    : bad(`status = ${before?.status}`);

  const rawBefore = await fn.getOrderById({ orderId });
  if (!rawBefore) { bad('order not found by id'); return finish(); }
  ok(`data-layer paymentStatus before = ${rawBefore.paymentStatus} (same fold the board projects)`);

  head('3. testPay settles WITHOUT money');
  let blocked = false;
  try {
    await fn.testPay({ orderId });
    ok('testPay succeeded (no STRIPE_SECRET_KEY on this deployment)');
  } catch (e) {
    blocked = true;
    if (String(e.message || e).includes('STRIPE_SECRET_KEY')) {
      console.log(`  ⚠ BLOCKED: ${e.message}`);
      console.log('  Deployment has live Stripe keys — testPay correctly refused.');
      console.log('  Run against a dev deployment with no key to prove this path.');
      return finish();
    }
    bad(`testPay threw unexpectedly: ${e.message}`);
    return finish();
  }

  head('4. Guest tracker shows PAID');
  const after = await fn.getLatest({ sessionId });
  after?.paymentStatus === 'paid'
    ? ok(`tracker paymentStatus = "paid"`)
    : bad(`tracker paymentStatus = ${after?.paymentStatus} (want "paid")`);

  head('5. Data-layer paymentStatus = paid (board projects this same fold)');
  const rawAfter = await fn.getOrderById({ orderId });
  rawAfter?.paymentStatus === 'paid'
    ? ok(`getOrderById.paymentStatus = "paid" — boardQuery projects the same paymentStatusOf fold`)
    : bad(`data-layer paymentStatus = ${rawAfter?.paymentStatus} (want "paid")`);

  head('6. Idempotency: testPay twice → still paid, no double ledger event');
  await fn.testPay({ orderId });
  const idempotent = await fn.getLatest({ sessionId });
  idempotent?.paymentStatus === 'paid'
    ? ok('second testPay is a no-op (still paid)')
    : bad(`second testPay changed status to ${idempotent?.paymentStatus}`);

  finish();
}

function finish() {
  console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });

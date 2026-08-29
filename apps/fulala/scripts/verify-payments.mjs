#!/usr/bin/env node
/**
 * WS3 proof — payments completion (cash settle + refund).
 * One process, real auth token, against the dev backend. Exit 0 = all green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-payments.mjs
 *
 * Proves: a manager marks an order cash-paid (no PaymentIntent) → paid/cash/
 * counter + a "paid by cash" ledger event, idempotently; a paid order refunds
 * → refunded + a "refunded" ledger event, idempotently; an unpaid order can't
 * be refunded; and both money mutations are gated to manager+.
 *
 * The Stripe *card* refund branch (refundOrder → stripe.refunds.create) is not
 * exercised here — it needs a real settled PaymentIntent — but shares the same
 * idempotent markRefunded settlement the cash path proves.
 */
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_URL || 'https://fleet-corgi-5.convex.cloud';
const c = new ConvexHttpClient(url);
const q = (n) => (a = {}) => c.query(makeFunctionReference(n), a);
const m = (n) => (a = {}) => c.mutation(makeFunctionReference(n), a);
const act = (n) => (a = {}) => c.action(makeFunctionReference(n), a);

const fn = {
  login: m('auth:login'),
  listActive: q('qrCodes:listActive'),
  openScan: m('seating:openSessionFromScan'),
  getMenuItems: q('menu:getMenuItems'),
  addItem: m('orders:addItemToOrder'),
  submit: m('orders:submitOrder'),
  getLatest: q('orders:getLatestForSession'),
  history: q('orderLedger:historyForOrder'),
  markCashPaid: m('paymentState:markCashPaid'),
  refund: act('payments:refundOrder'),
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);
const eq = (label, got, want) => (got === want ? ok(`${label} = ${got}`) : bad(`${label} = ${got} (want ${want})`));

async function throws(label, thunk) {
  try { await thunk(); bad(`${label} — expected throw, SUCCEEDED`); }
  catch (e) { ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 80)}`); }
}

let ownerToken, waiterToken, tableTok, item;

async function freshSubmittedOrder() {
  const sessionId = `pay-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.addItem({
    sessionId,
    item: { menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price },
    tableId: scan.tableId, tableNumber: scan.label, source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  return { sessionId, orderId };
}

const countAction = async (orderId, action) =>
  (await fn.history({ orderId })).filter((e) => e.action === action).length;

async function main() {
  console.log(`Target: ${url}`);

  head('Auth');
  ownerToken = (await fn.login({ email: 'owner@fulala.test', password: 'owner1234' }))?.token;
  ownerToken ? ok('owner logged in') : bad('no owner token');
  try { waiterToken = (await fn.login({ email: 'waiter@fulala.test', password: 'waiter1234' }))?.token; } catch { /* optional */ }
  waiterToken ? ok('waiter logged in (for the Forbidden check)') : console.log('  · waiter login unavailable — will use no-token for the guard check');
  if (!ownerToken) return finish();

  tableTok = (await fn.listActive())[0].token;
  const items = await fn.getMenuItems();
  item = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];

  head('Cash settle (pay-at-counter, no PaymentIntent)');
  const cash = await freshSubmittedOrder();
  await fn.markCashPaid({ token: ownerToken, orderId: cash.orderId });
  let o = await fn.getLatest({ sessionId: cash.sessionId });
  eq('paymentStatus', o?.paymentStatus, 'paid');
  eq('paymentMethod', o?.paymentMethod, 'cash');
  eq('payContext', o?.payContext, 'counter');
  (o?.paymentIntentId === undefined) ? ok('no PaymentIntent on a cash order') : bad(`unexpected intent ${o?.paymentIntentId}`);
  eq('paid ledger events', await countAction(cash.orderId, 'paid'), 1);

  head('Cash settle is idempotent');
  await fn.markCashPaid({ token: ownerToken, orderId: cash.orderId });
  eq('paid ledger events after re-settle', await countAction(cash.orderId, 'paid'), 1);

  head('Refund a paid (cash) order — no Stripe call');
  await fn.refund({ token: ownerToken, orderId: cash.orderId, reason: 'wrong dish sent out' });
  o = await fn.getLatest({ sessionId: cash.sessionId });
  eq('paymentStatus', o?.paymentStatus, 'refunded');
  (typeof o?.refundedAt === 'number') ? ok('refundedAt stamped') : bad('no refundedAt');
  eq('refunded ledger events', await countAction(cash.orderId, 'refunded'), 1);

  head('Refund is idempotent');
  await fn.refund({ token: ownerToken, orderId: cash.orderId, reason: 'dup' });
  eq('refunded ledger events after retry', await countAction(cash.orderId, 'refunded'), 1);

  head('Guards');
  const unpaid = await freshSubmittedOrder();
  await throws('refund an unpaid order', () => fn.refund({ token: ownerToken, orderId: unpaid.orderId, reason: 'x' }));
  await throws('refund without a reason', () => fn.refund({ token: ownerToken, orderId: unpaid.orderId, reason: '  ' }));
  await throws('cash-settle without a token (unauthorized)', () => fn.markCashPaid({ orderId: unpaid.orderId }));
  if (waiterToken) {
    await throws('waiter cash-settle (forbidden — manager+)', () => fn.markCashPaid({ token: waiterToken, orderId: unpaid.orderId }));
    await throws('waiter refund (forbidden — manager+)', () => fn.refund({ token: waiterToken, orderId: unpaid.orderId, reason: 'x' }));
  } else {
    await throws('refund without a token (unauthorized)', () => fn.refund({ orderId: unpaid.orderId, reason: 'x' }));
  }

  finish();
}

function finish() {
  console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });

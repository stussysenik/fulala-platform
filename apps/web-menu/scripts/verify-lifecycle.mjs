#!/usr/bin/env node
/**
 * WS2 proof — order lifecycle enforcement + cancellation.
 * One process, real auth token, against the dev backend. Exit 0 = all green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-lifecycle.mjs
 *
 * Proves: the happy path active→submitted→preparing→ready→served→completed is
 * enforced in order; illegal jumps throw; a mid-state order cancels with a
 * required reason and lands a tamper-evident `cancelled` ledger event; and a
 * terminal order can no longer be cancelled.
 */
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_URL || 'https://fleet-corgi-5.convex.cloud';
const c = new ConvexHttpClient(url);
const q = (n) => (a = {}) => c.query(makeFunctionReference(n), a);
const m = (n) => (a = {}) => c.mutation(makeFunctionReference(n), a);

const fn = {
  login: m('auth:login'),
  listActive: q('qrCodes:listActive'),
  openScan: m('seating:openSessionFromScan'),
  getMenuItems: q('menu:getMenuItems'),
  addItem: m('orders:addItemToOrder'),
  submit: m('orders:submitOrder'),
  getLatest: q('orders:getLatestForSession'),
  advance: m('kds:advance'),
  complete: m('kds:complete'),
  cancel: m('orders:cancelOrder'),
  history: q('orderLedger:historyForOrder'),
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);

/** Assert that `thunk` rejects (an illegal/guarded op). Returns the message. */
async function throws(label, thunk) {
  try {
    await thunk();
    bad(`${label} — expected throw, but it SUCCEEDED`);
    return null;
  } catch (e) {
    ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 80)}`);
    return String(e.message || e);
  }
}

let token, tableTok, tableId, tableLabel, simpleItem;

/** Fresh submitted order; returns { sessionId, orderId }. */
async function freshSubmittedOrder() {
  const sessionId = `lc-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.addItem({
    sessionId,
    item: { menuItemId: simpleItem._id, name: simpleItem.name, quantity: 1, unitPrice: simpleItem.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  return { sessionId, orderId };
}

async function main() {
  console.log(`Target: ${url}`);

  head('Auth: owner login → token');
  const auth = await fn.login({ email: 'owner@fulala.test', password: 'owner1234' });
  token = auth?.token;
  token ? ok(`logged in as ${auth.user.role}`) : bad('no token from login');
  if (!token) return finish();

  const codes = await fn.listActive();
  const t = codes[0];
  tableTok = t.token; tableId = t.tableId; tableLabel = t.label;
  const items = await fn.getMenuItems();
  simpleItem = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];
  simpleItem ? ok(`using item "${simpleItem.name}" @ table ${tableLabel}`) : bad('no menu item');
  if (!simpleItem) return finish();

  head('Happy path: submitted → preparing → ready → served → completed (in order)');
  const a = await freshSubmittedOrder();
  for (const to of ['preparing', 'ready', 'served']) {
    await fn.advance({ token, orderId: a.orderId, to });
    const seen = (await fn.getLatest({ sessionId: a.sessionId }))?.kdsStatus;
    seen === to ? ok(`advance → ${to}`) : bad(`advance ${to} → ${seen}`);
  }
  await fn.complete({ token, orderId: a.orderId });
  const doneStatus = (await fn.getLatest({ sessionId: a.sessionId }))?.status;
  doneStatus === 'completed' ? ok('completed from served') : bad(`final ${doneStatus}`);

  head('Illegal transitions throw');
  const b = await freshSubmittedOrder();
  await throws('skip new → served', () => fn.advance({ token, orderId: b.orderId, to: 'served' }));
  await fn.advance({ token, orderId: b.orderId, to: 'preparing' });
  await throws('backward preparing → (re)preparing', () => fn.advance({ token, orderId: b.orderId, to: 'preparing' }));
  await throws('complete before served', () => fn.complete({ token, orderId: b.orderId }));

  head('Cancellation from a mid-state + ledger event');
  // b is at "preparing" — cancel it.
  await throws('cancel without a reason', () => fn.cancel({ token, orderId: b.orderId, reason: '   ' }));
  await fn.cancel({ token, orderId: b.orderId, reason: 'table walked out' });
  const cancelled = (await fn.getLatest({ sessionId: b.sessionId }))?.status;
  cancelled === 'cancelled' ? ok('mid-state order → cancelled') : bad(`status ${cancelled}`);
  const hist = await fn.history({ orderId: b.orderId });
  const evt = hist.find((e) => e.action === 'cancelled');
  evt ? ok(`ledger has cancelled event: "${evt.summary}"`) : bad('no cancelled ledger event');

  head('A terminal order can no longer transition');
  await throws('cancel a completed order', () => fn.cancel({ token, orderId: a.orderId, reason: 'x' }));
  await throws('cancel an already-cancelled order', () => fn.cancel({ token, orderId: b.orderId, reason: 'x' }));
  await throws('advance a cancelled order', () => fn.advance({ token, orderId: b.orderId, to: 'preparing' }));

  finish();
}

function finish() {
  console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });

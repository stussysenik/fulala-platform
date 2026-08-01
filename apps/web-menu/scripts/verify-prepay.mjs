#!/usr/bin/env node
/**
 * 5.6 proof — pay before prepare.
 * One process, real auth tokens, against the dev backend. Exit 0 = all green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-prepay.mjs
 *
 * Proves: an unpaid preorder is invisible to the kitchen board and cannot be
 * advanced out of `submitted`; the same order, once cash-settled, appears and
 * advances; and a dine-in order advances with no money at all.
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
  createOrder: m('orders:createOrder'),
  addItem: m('orders:addItemToOrder'),
  submit: m('orders:submitOrder'),
  listKitchen: q('kds:listKitchen'),
  advance: m('kds:advance'),
  markCashPaid: m('paymentState:markCashPaid'),
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);

async function throws(label, thunk) {
  try { await thunk(); bad(`${label} — expected throw, SUCCEEDED`); }
  catch (e) { ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 90)}`); }
}

let ownerToken, tableTok, item;

/** A submitted order of the given type, unpaid, due 10 minutes out (inside the lead window). */
async function submittedOrder(orderType) {
  const sessionId = `prepay-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.createOrder({
    sessionId,
    orderType,
    tableId: scan.tableId,
    tableNumber: scan.label,
    dueAt: Date.now() + 10 * 60_000,
    contact: { name: 'Proof 5.6', phone: '+420700000000' },
  });
  await fn.addItem({
    sessionId,
    item: { menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price },
    tableId: scan.tableId, tableNumber: scan.label, source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  return orderId;
}

const onBoard = async (orderId) =>
  (await fn.listKitchen()).some((t) => t._id === orderId);

async function main() {
  console.log(`Target: ${url}`);

  head('Auth + fixtures');
  ownerToken = (await fn.login({ email: 'owner@fulala.test', password: 'owner1234' }))?.token;
  ownerToken ? ok('owner logged in') : bad('no owner token');
  tableTok = (await fn.listActive())[0].token;
  item = (await fn.getMenuItems()).find((i) => i.isAvailable !== false);
  item ? ok(`menu item: ${item.name} @ ${item.price}`) : bad('no available menu item');

  head('Unpaid preorder is held');
  const preorder = await submittedOrder('preorder');
  (await onBoard(preorder))
    ? bad('unpaid preorder is on the kitchen board')
    : ok('unpaid preorder is absent from the kitchen board');
  await throws('advance an unpaid preorder', () =>
    fn.advance({ token: ownerToken, orderId: preorder, to: 'preparing' }));

  head('Paid preorder is released');
  await fn.markCashPaid({ token: ownerToken, orderId: preorder });
  (await onBoard(preorder))
    ? ok('paid preorder appears on the kitchen board')
    : bad('paid preorder is still absent from the board');
  await fn.advance({ token: ownerToken, orderId: preorder, to: 'preparing' });
  ok('paid preorder advances to preparing');

  head('Dine-in is exempt');
  const dineIn = await submittedOrder('dine_in');
  (await onBoard(dineIn))
    ? ok('unpaid dine-in appears on the kitchen board')
    : bad('unpaid dine-in is missing from the board');
  await fn.advance({ token: ownerToken, orderId: dineIn, to: 'preparing' });
  ok('unpaid dine-in advances to preparing');

  console.log(`\n${pass} passed / ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });

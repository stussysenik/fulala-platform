#!/usr/bin/env node
/**
 * build-command-center proof — actions in place (tasks 4.5, 5.3, 5.4).
 * One process, four real role tokens, against the dev backend. Exit 0 = green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-actions.mjs
 *
 * The board decides what to OFFER (`legalActions`, proven in unit tests). This
 * proves the thing that actually protects the restaurant: the server refuses
 * what the role may not do, by any means — a bypassed route guard, a hand-rolled
 * call, a stale button. So each action is issued directly at Convex with the
 * wrong token and then the right one, and the order is re-read to confirm the
 * refusal changed nothing.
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
  board: q('orders:boardQuery'),
  advance: m('kds:advance'),
  complete: m('kds:complete'),
  cancel: m('orders:cancelOrder'),
  markCashPaid: m('paymentState:markCashPaid'),
  getOrderById: q('orders:getOrderById'),
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);
const eq = (label, got, want) =>
  got === want ? ok(`${label} = ${want}`) : bad(`${label} — got ${got}, wanted ${want}`);

async function throws(label, thunk) {
  try {
    await thunk();
    bad(`${label} — expected throw, but it SUCCEEDED`);
  } catch (e) {
    ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 64)}`);
  }
}

const tok = {};
let tableTok, item;

/** A submitted dine-in walk-in — the state every action starts from. */
async function walkIn() {
  const sessionId = `act-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.createOrder({
    sessionId,
    orderType: 'dine_in',
    tableId: scan.tableId,
    tableNumber: scan.label,
  });
  await fn.addItem({
    sessionId,
    item: { menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  return fn.submit({ sessionId });
}

/** The flat lifecycle status, read back from the database. */
async function stateOf(orderId) {
  const o = await fn.getOrderById({ orderId });
  return o.status === 'submitted' ? (o.kdsStatus ?? 'submitted') : o.status;
}

async function main() {
  console.log(`Target: ${url}`);

  head('Four roles, four tokens');
  for (const role of ['owner', 'manager', 'waiter', 'kitchen']) {
    const auth = await fn.login({ email: `${role}@fulala.test`, password: `${role}1234` });
    tok[role] = auth?.token;
    tok[role] ? ok(`logged in as ${auth.user.role}`) : bad(`no token for ${role}`);
  }
  if (Object.values(tok).some((t) => !t)) return finish();

  const codes = await fn.listActive();
  tableTok = codes[0].token;
  const items = await fn.getMenuItems();
  item = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];
  item ? ok(`using item "${item.name}"`) : bad('no menu item');
  if (!item) return finish();

  head('The command center is a service surface — kitchen stays on the board');
  for (const role of ['owner', 'manager', 'waiter']) {
    eq(`boardQuery role for ${role}`, (await fn.board({ token: tok[role] })).role, role);
  }
  await throws('kitchen reads the command center', () => fn.board({ token: tok.kitchen }));

  head('Advancing is the whole board: every role may do it');
  const ticket = await walkIn();
  await fn.advance({ token: tok.kitchen, orderId: ticket, to: 'preparing' });
  eq('kitchen moved it to preparing', await stateOf(ticket), 'preparing');
  await fn.advance({ token: tok.waiter, orderId: ticket, to: 'ready' });
  eq('waiter moved it to ready', await stateOf(ticket), 'ready');
  await throws('a skipped stage (ready → preparing)', () =>
    fn.advance({ token: tok.owner, orderId: ticket, to: 'preparing' }));
  eq('the refusal changed nothing', await stateOf(ticket), 'ready');

  head('Money is a manager tier — kitchen and waiter are refused');
  await throws('kitchen takes cash', () =>
    fn.markCashPaid({ token: tok.kitchen, orderId: ticket }));
  await throws('waiter takes cash', () =>
    fn.markCashPaid({ token: tok.waiter, orderId: ticket }));
  const beforeCash = await fn.getOrderById({ orderId: ticket });
  eq('the order is still unpaid after both refusals', beforeCash.paymentStatus, 'unpaid');
  await fn.markCashPaid({ token: tok.manager, orderId: ticket });
  eq('the manager settles it', (await fn.getOrderById({ orderId: ticket })).paymentStatus, 'paid');

  head('Cancellation is a manager tier — a waiter cannot void an order');
  const doomed = await walkIn();
  await throws('waiter cancels', () =>
    fn.cancel({ token: tok.waiter, orderId: doomed, reason: 'proof' }));
  await throws('kitchen cancels', () =>
    fn.cancel({ token: tok.kitchen, orderId: doomed, reason: 'proof' }));
  eq('the order is untouched by the refusals', await stateOf(doomed), 'submitted');
  await throws('a cancellation with no reason', () =>
    fn.cancel({ token: tok.manager, orderId: doomed, reason: '   ' }));
  await fn.cancel({ token: tok.manager, orderId: doomed, reason: 'Verify-actions proof' });
  eq('the manager cancels it', await stateOf(doomed), 'cancelled');

  head('An order leaves the board when it is finished, and only from served');
  await throws('completing a ready ticket', () =>
    fn.complete({ token: tok.owner, orderId: ticket }));
  await fn.advance({ token: tok.waiter, orderId: ticket, to: 'served' });
  await fn.complete({ token: tok.waiter, orderId: ticket, });
  eq('the served ticket completes', await stateOf(ticket), 'completed');
  const board = await fn.board({ token: tok.owner });
  const ids = new Set(board.orders.map((o) => o._id));
  eq('the completed order is off the board', ids.has(ticket), false);
  eq('the cancelled order is off the board', ids.has(doomed), false);

  head('No token is no access, whatever the action');
  await throws('advance with no token', () => fn.advance({ orderId: ticket, to: 'ready' }));
  await throws('cancel with no token', () =>
    fn.cancel({ orderId: ticket, reason: 'x' }));
  await throws('take cash with no token', () => fn.markCashPaid({ orderId: ticket }));

  finish();
}

function finish() {
  console.log(`\n${pass} passed / ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });

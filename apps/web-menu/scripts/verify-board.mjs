#!/usr/bin/env node
/**
 * build-command-center proof — the one query (tasks 1.4, 2.4).
 * One process, real auth token, against the dev backend. Exit 0 = all green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-board.mjs
 *
 * Proves: `orders:boardQuery` is staff-only; one call returns all four order
 * types on one board with no filter; rows are ordered overdue-first then by the
 * closest promise; an order past its due time reads `overdue`; and the day strip
 * counts the very rows it ships beside (open / overdue / due-within-the-hour),
 * so the strip cannot disagree with the board.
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
  markCashPaid: m('paymentState:markCashPaid'),
  board: q('orders:boardQuery'),
  leadMinutes: q('settings:getPrepLeadMinutes'),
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
    ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 70)}`);
  }
}

let token, tableTok, item;

const shapeFor = (orderType, scan, dueAt) => ({
  dine_in: { tableId: scan.tableId, tableNumber: scan.label },
  preorder: { dueAt, contact: { name: 'Board proof' } },
  delivery: {
    dueAt,
    contact: { name: 'Board proof', phone: '+420700000000' },
    address: { line1: 'Krymská 1', city: 'Praha', postcode: '10100' },
  },
  retail: { dueAt, contact: { name: 'Board proof' } },
}[orderType]);

/** A submitted, paid-where-required order of `orderType`, due at `dueAt`. */
async function orderOfType(orderType, dueAt) {
  const sessionId = `bd-${orderType}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.createOrder({ sessionId, orderType, ...shapeFor(orderType, scan, dueAt) });
  await fn.addItem({
    sessionId,
    item: { menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  if (orderType !== 'dine_in') await fn.markCashPaid({ token, orderId });
  return orderId;
}

async function main() {
  console.log(`Target: ${url}`);

  head('Access: the board is staff-only');
  await throws('boardQuery with no token', () => fn.board({}));
  await throws('boardQuery with a junk token', () => fn.board({ token: 'not-a-session' }));

  const auth = await fn.login({ email: 'owner@fulala.test', password: 'owner1234' });
  token = auth?.token;
  token ? ok(`logged in as ${auth.user.role}`) : bad('no token from login');
  if (!token) return finish();

  const codes = await fn.listActive();
  tableTok = codes[0].token;
  const items = await fn.getMenuItems();
  item = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];
  item ? ok(`using item "${item.name}"`) : bad('no menu item');
  if (!item) return finish();

  const lead = await fn.leadMinutes();
  ok(`prep lead window = ${lead} min`);

  head('One query, all four types, no filter');
  const now = Date.now();
  const made = {
    // Due two seconds out, then let it lapse — a dueAt in the past is refused at
    // create, so the only honest way to an overdue row is to wait for one.
    preorder: await orderOfType('preorder', now + 2_000),
    // Inside the lead window.
    delivery: await orderOfType('delivery', now + Math.round(lead * 0.25) * 60_000),
    // Beyond the lead window.
    retail: await orderOfType('retail', now + 3 * 60 * 60_000),
    // Due now by definition.
    dine_in: await orderOfType('dine_in', now),
  };

  await new Promise((r) => setTimeout(r, 4_000)); // let the preorder go late
  const board = await fn.board({ token });
  const mine = Object.fromEntries(
    Object.entries(made).map(([type, id]) => [type, board.orders.find((o) => o._id === id)]),
  );
  for (const [type, row] of Object.entries(mine)) {
    row ? ok(`${type} order is on the board`) : bad(`${type} order is MISSING from the board`);
  }
  if (Object.values(mine).some((r) => !r)) return finish();

  for (const [type, row] of Object.entries(mine)) eq(`${type} row states its type`, row.orderType, type);
  eq('every row carries a dueAt', board.orders.every((o) => typeof o.dueAt === 'number'), true);
  eq('every row carries a derived payment status',
    board.orders.every((o) => typeof o.paymentStatus === 'string'), true);
  eq('the board names the reader role', board.role, 'owner');

  head('Urgency reads the clock');
  eq('overdue preorder', mine.preorder.urgency, 'overdue');
  eq('delivery inside the last half of the window', mine.delivery.urgency, 'now');
  eq('retail three hours out', mine.retail.urgency, 'later');
  // A walk-in is due the moment it is typed; its promise is the kitchen window,
  // so it reads "soon" rather than being born overdue.
  eq('a walk-in just typed in', mine.dine_in.urgency, 'soon');

  head('Ordering: overdue first, then the closest promise');
  const RANK = { overdue: 0, now: 1, soon: 2, later: 3 };
  const ordered = board.orders.every((o, i) => {
    if (i === 0) return true;
    const p = board.orders[i - 1];
    return RANK[p.urgency] < RANK[o.urgency] ||
      (RANK[p.urgency] === RANK[o.urgency] && p.dueAt <= o.dueAt);
  });
  eq('rows are sorted by urgency then dueAt', ordered, true);
  eq('the overdue preorder sorts ahead of the retail pick',
    board.orders.indexOf(mine.preorder) < board.orders.indexOf(mine.retail), true);

  head('The strip counts the rows it ships beside');
  eq('summary.open', board.summary.open, board.orders.length);
  eq('summary.overdue',
    board.summary.overdue, board.orders.filter((o) => o.urgency === 'overdue').length);
  eq('summary.dueWithinHour',
    board.summary.dueWithinHour,
    board.orders.filter((o) => o.urgency !== 'overdue' && o.dueAt - board.now <= 60 * 60_000).length);
  eq('money settled today is a number', typeof board.summary.settledToday, 'number');
  eq('the three paid orders are counted as settled',
    board.summary.settledToday >= mine.preorder.total + mine.delivery.total + mine.retail.total, true);
  eq('the unpaid dine-in is outstanding, not settled',
    board.summary.outstandingToday >= mine.dine_in.total, true);

  finish();
}

function finish() {
  console.log(`\n${pass} passed / ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });

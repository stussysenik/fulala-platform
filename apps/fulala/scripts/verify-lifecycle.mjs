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
 *
 * Extended for the four order types (tasks 2.5, 3.5, 4.5): every type is refused
 * at create until it carries what it cannot do without; every type then walks
 * ITS lifecycle — retail submitted→ready in one move with `preparing`
 * unreachable, the other three through every stage; and a preorder due beyond
 * the prep lead window is off the board until its due time comes into range.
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
  createOrder: m('orders:createOrder'),
  listKitchen: q('kds:listKitchen'),
  markCashPaid: m('paymentState:markCashPaid'),
  toggleAvailability: m('menu:toggleAvailability'),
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

/** Everything each type needs at create time, per REQUIRED_FIELDS. */
const shapeFor = (orderType, scan, dueInMinutes = 10) => ({
  dine_in: { tableId: scan.tableId, tableNumber: scan.label },
  preorder: {
    dueAt: Date.now() + dueInMinutes * 60_000,
    contact: { name: 'Lifecycle proof' },
  },
  delivery: {
    dueAt: Date.now() + dueInMinutes * 60_000,
    contact: { name: 'Lifecycle proof', phone: '+420700000000' },
    address: { line1: 'Krymská 1', city: 'Praha', postcode: '10100' },
  },
  retail: { contact: { name: 'Lifecycle proof' } },
}[orderType]);

/** A submitted order of `orderType`, settled in cash unless it is dine-in. */
async function submittedOrderOfType(orderType, dueInMinutes = 10) {
  const sessionId = `lc-${orderType}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const scan = await fn.openScan({ token: tableTok });
  await fn.createOrder({ sessionId, orderType, ...shapeFor(orderType, scan, dueInMinutes) });
  await fn.addItem({
    sessionId,
    item: { menuItemId: simpleItem._id, name: simpleItem.name, quantity: 1, unitPrice: simpleItem.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  // Pay-before-prepare: every type but dine_in is held off the board until paid.
  if (orderType !== 'dine_in') await fn.markCashPaid({ token, orderId });
  return { sessionId, orderId };
}

/** The stages each type actually occupies — retail never enters `preparing`. */
const PATH = {
  dine_in: ['preparing', 'ready', 'served'],
  preorder: ['preparing', 'ready', 'served'],
  delivery: ['preparing', 'ready', 'served'],
  retail: ['ready', 'served'],
};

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

  head('2.5 — create is refused until a type carries what it needs');
  const scan = await fn.openScan({ token: tableTok });
  const badCreate = (label, args) =>
    throws(label, () => fn.createOrder({ sessionId: `bad-${Date.now()}-${Math.random()}`, ...args }));
  await badCreate('dine_in without a table', { orderType: 'dine_in' });
  await badCreate('preorder without a due time', {
    orderType: 'preorder', contact: { name: 'x' },
  });
  await badCreate('delivery without a phone', {
    orderType: 'delivery', dueAt: Date.now() + 600_000, contact: { name: 'x' },
    address: { line1: 'a', city: 'b', postcode: 'c' },
  });
  await badCreate('delivery without an address', {
    orderType: 'delivery', dueAt: Date.now() + 600_000,
    contact: { name: 'x', phone: '+420700000000' },
  });
  await badCreate('retail without a contact', { orderType: 'retail' });
  await badCreate('preorder due in the past', {
    orderType: 'preorder', dueAt: Date.now() - 60_000, contact: { name: 'x' },
  });
  await badCreate('delivery asked to be eaten in', {
    orderType: 'delivery', fulfilment: 'eat_in', dueAt: Date.now() + 600_000,
    contact: { name: 'x', phone: '+420700000000' },
    address: { line1: 'a', city: 'b', postcode: 'c' },
  });
  for (const t of ['dine_in', 'preorder', 'delivery', 'retail']) {
    const sessionId = `ok-${t}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    await fn.createOrder({ sessionId, orderType: t, ...shapeFor(t, scan) });
    const made = await fn.getLatest({ sessionId });
    made?.orderType === t && typeof made?.dueAt === 'number' && made?.fulfilment
      ? ok(`${t} created → fulfilment ${made.fulfilment}, dueAt set`)
      : bad(`${t} created as ${JSON.stringify({ t: made?.orderType, f: made?.fulfilment, d: made?.dueAt })}`);
  }

  head('4.5 — each type walks ITS lifecycle');
  for (const t of ['dine_in', 'preorder', 'delivery', 'retail']) {
    const o = await submittedOrderOfType(t);
    if (t === 'retail')
      await throws('retail → preparing is unreachable', () =>
        fn.advance({ token, orderId: o.orderId, to: 'preparing' }));
    for (const to of PATH[t]) {
      await fn.advance({ token, orderId: o.orderId, to });
      const seen = (await fn.getLatest({ sessionId: o.sessionId }))?.kdsStatus;
      seen === to ? ok(`${t}: → ${to}`) : bad(`${t}: advance ${to} → ${seen}`);
    }
    await fn.complete({ token, orderId: o.orderId });
    const done = (await fn.getLatest({ sessionId: o.sessionId }))?.status;
    done === 'completed' ? ok(`${t}: completed from served`) : bad(`${t}: final ${done}`);
    const hist = await fn.history({ orderId: o.orderId });
    hist.length >= 4 ? ok(`${t}: ${hist.length} ledger events`) : bad(`${t}: only ${hist.length} ledger events`);
  }

  head('3.5 — a preorder outside the prep lead window is off the board');
  const far = await submittedOrderOfType('preorder', 6 * 60);
  const near = await submittedOrderOfType('preorder', 10);
  const board = await fn.listKitchen();
  board.some((x) => x._id === far.orderId)
    ? bad('preorder due in 6h is on the board')
    : ok('preorder due in 6h is absent from the board');
  board.some((x) => x._id === near.orderId)
    ? ok('preorder due in 10min is on the board')
    : bad('preorder due in 10min is missing from the board');

  head('6.2/6.4 — an 86d item is refused at submit, by name');
  // 86 the item mid-cart: the guest already has it in hand when the kitchen
  // switches it off, which is the only way this refusal ever happens for real.
  const capSession = `cap-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const capScan = await fn.openScan({ token: tableTok });
  await fn.addItem({
    sessionId: capSession,
    item: { menuItemId: simpleItem._id, name: simpleItem.name, quantity: 1, unitPrice: simpleItem.price },
    tableId: capScan.tableId, tableNumber: capScan.label, source: 'qr',
  });
  await fn.toggleAvailability({ token, id: simpleItem._id });
  try {
    const refusal = await throws('submitting an 86d item', () => fn.submit({ sessionId: capSession }));
    const data = capacityData(refusal);
    data?.code === 'item_unavailable'
      ? ok('refusal carries code item_unavailable')
      : bad(`refusal carried ${JSON.stringify(data)}`);
    const named = data?.items?.[0];
    named?.name === simpleItem.name
      ? ok(`refusal names the item: "${named.name}"`)
      : bad(`refusal named ${JSON.stringify(named)} not "${simpleItem.name}"`);
    // The three names the guest surface reads — cs / en / zh — travel with it.
    named && 'nameLocal' in named && 'nameChinese' in named
      ? ok('refusal carries nameLocal + nameChinese for the cs/zh labels')
      : bad(`refusal item lacks the localised names: ${JSON.stringify(named)}`);
    const still = await fn.getLatest({ sessionId: capSession });
    still?.status === 'active'
      ? ok('the order is still active — nothing was written')
      : bad(`the order moved to ${still?.status}`);
  } finally {
    await fn.toggleAvailability({ token, id: simpleItem._id });
  }
  const back = (await fn.getMenuItems()).find((i) => i._id === simpleItem._id);
  back?.isAvailable ? ok('item switched back on') : bad('item left unavailable');
  const orderIdAfter = await fn.submit({ sessionId: capSession });
  orderIdAfter ? ok('the same cart submits once the item is back on') : bad('resubmit failed');

  finish();
}

/**
 * Pull the ConvexError payload out of whatever the HTTP client threw. The
 * client stringifies `.data` into the message when it crosses the wire, so
 * fall back to the JSON object embedded in the text.
 */
function capacityData(thrown) {
  if (thrown && typeof thrown === 'object' && thrown.data) return thrown.data;
  const text = String(thrown ?? '');
  const start = text.indexOf('{"code"');
  if (start === -1) return null;
  try {
    return JSON.parse(text.slice(start, text.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
}

function finish() {
  console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });

#!/usr/bin/env node
/**
 * End-to-end backend proof for the QR → order → kitchen loop.
 * Runs every assertion in ONE process against the local Convex backend via its
 * HTTP client (no per-call CLI spawn). Exit 0 = all green.
 *
 *   node scripts/verify-qr-loop.mjs            # uses http://127.0.0.1:3210
 *   CONVEX_URL=https://… node scripts/verify-qr-loop.mjs
 *
 * Proves: ordering provisioned, token→table mapping (all tables), session
 * idempotency, rotation killing the old printed code, bad-token rejection,
 * and the full order lifecycle (cart → submit → KDS advance → complete).
 */
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_URL || 'http://127.0.0.1:3210';
const c = new ConvexHttpClient(url);
const q = (n) => (a = {}) => c.query(makeFunctionReference(n), a);
const m = (n) => (a = {}) => c.mutation(makeFunctionReference(n), a);

const fn = {
  getOrdering: q('settings:getOrderingEnabled'),
  setOrdering: m('settings:updateOrderingEnabled'),
  listActive: q('qrCodes:listActive'),
  resolveToken: q('qrCodes:resolveToken'),
  rotate: m('qrCodes:rotate'),
  openScan: m('seating:openSessionFromScan'),
  getMenuItems: q('menu:getMenuItems'),
  addItem: m('orders:addItemToOrder'),
  submit: m('orders:submitOrder'),
  getLatest: q('orders:getLatestForSession'),
  listKitchen: q('kds:listKitchen'),
  advance: m('kds:advance'),
  complete: m('kds:complete'),
};

let pass = 0, fail = 0;
const ok = (s) => { console.log(`  ✓ ${s}`); pass++; };
const bad = (s) => { console.log(`  ✗ ${s}`); fail++; };
const head = (s) => console.log(`\n=== ${s} ===`);

async function main() {
  console.log(`Target: ${url}`);

  head('Provision: ordering kill-switch ON');
  await fn.setOrdering({ enabled: true });
  const en = await fn.getOrdering();
  en === true ? ok('getOrderingEnabled === true') : bad(`ordering is ${en}`);

  head('Token → correct table (every active code)');
  const codes = await fn.listActive();
  let mapOk = 0;
  for (const code of codes) {
    const r = await fn.resolveToken({ token: code.token });
    if (r.valid && r.label === code.label) mapOk++;
    else bad(`${code.label}: resolve -> ${JSON.stringify(r)}`);
  }
  mapOk === codes.length
    ? ok(`${mapOk}/${codes.length} tokens resolve to their own table`)
    : bad(`${mapOk}/${codes.length} correct`);

  head('Session idempotency (refresh / re-scan)');
  const t22 = codes.find((c) => c.label === '2-2');
  const s1 = await fn.openScan({ token: t22.token });
  const s2 = await fn.openScan({ token: t22.token });
  s1.sessionId === s2.sessionId
    ? ok(`re-scan reuses session (resumed=${s2.resumed})`)
    : bad(`duplicate session ${s1.sessionId} != ${s2.sessionId}`);

  head('Rotation invalidates the OLD printed code');
  const t25 = codes.find((c) => c.label === '2-5');
  const oldTok = t25.token;
  await fn.rotate({ tableId: t25.tableId });
  const after = await fn.listActive();
  const newTok = after.find((c) => c.label === '2-5').token;
  oldTok !== newTok ? ok('rotate minted a new token') : bad('token unchanged');
  const oldRes = await fn.resolveToken({ token: oldTok });
  oldRes.valid === false ? ok('OLD code now DEAD (valid:false)') : bad(`old still ${JSON.stringify(oldRes)}`);
  const newRes = await fn.resolveToken({ token: newTok });
  newRes.valid && newRes.label === '2-5' ? ok('NEW code valid -> 2-5') : bad(`new wrong ${JSON.stringify(newRes)}`);

  head('Unknown token rejected');
  const garbage = await fn.resolveToken({ token: 'not-a-real-token-xxxxxx' });
  garbage.valid === false ? ok('garbage -> valid:false') : bad(`accepted ${JSON.stringify(garbage)}`);

  head('Full order lifecycle: cart → submit → KDS → complete');
  const items = await fn.getMenuItems();
  // pick an item with no required option groups so addItem validation passes
  const simple = items.find((i) => !(i.optionGroups?.some?.((g) => g.required)) && !i.modifiers) || items[0];
  if (!simple) { bad('no menu items to order'); return finish(); }
  const sessionId = `verify-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const scan = await fn.openScan({ token: t22.token });
  await fn.addItem({
    sessionId,
    item: { menuItemId: simple._id, name: simple.name, quantity: 2, unitPrice: simple.price },
    tableId: scan.tableId,
    tableNumber: scan.label,
    source: 'qr',
  });
  const orderId = await fn.submit({ sessionId });
  orderId ? ok(`order submitted (${orderId})`) : bad('submit returned nothing');
  const latest = await fn.getLatest({ sessionId });
  latest?.status === 'submitted' ? ok('getLatestForSession sees submitted order') : bad(`status ${latest?.status}`);
  latest?.tableNumber ? ok(`order bound to table ${latest.tableNumber}`) : bad('order not table-bound');

  const board = await fn.listKitchen();
  const onBoard = board.find((o) => o._id === orderId);
  onBoard ? ok(`ticket appears on KDS board (table ${onBoard.tableNumber ?? '—'})`) : bad('ticket missing from KDS');

  for (const to of ['preparing', 'ready', 'served']) {
    await fn.advance({ orderId, to });
    const seen = (await fn.getLatest({ sessionId }))?.kdsStatus;
    seen === to ? ok(`KDS advance → ${to} reflected to guest`) : bad(`advance ${to} -> ${seen}`);
  }
  await fn.complete({ orderId });
  const gone = (await fn.listKitchen()).find((o) => o._id === orderId);
  !gone ? ok('complete() removes ticket from board') : bad('ticket still on board after complete');
  const done = await fn.getLatest({ sessionId });
  done?.status === 'completed' ? ok('order final status = completed') : bad(`final ${done?.status}`);

  finish();
}

function finish() {
  console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });

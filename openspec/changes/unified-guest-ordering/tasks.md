# Tasks — unified-guest-ordering

One front door for the four order types, French-cuisine in character, real data, trilingual,
JS-optional. `[P]` = parallelizable. Depends on the four order types + `sync-live-menu` +
`custom-floor-plan`.

## 0. Pre-flight
- [ ] 0.1 Confirm `sync-live-menu`'s `availableItems()` and `custom-floor-plan`'s design
      tokens exist — this change consumes them, it does not define them.
- [ ] 0.2 Grep every guest-facing string across the four order flows — these move into the
      single dictionary. List the migration surface.
- [ ] 0.3 Confirm the payment seam (Stripe Element) is callable from a unified submit action.

## 1. Design token source — capability `guest-ordering`
- [ ] 1.1 `src/lib/design/tokens.ts` — typed token object (typeface, weight, size scale,
      spacing scale, color palette, radii) consumed by CSS custom properties and
      components. No hard-coded values in components.
- [ ] 1.2 A `DesignTokenProvider` loads tokens from data (floor-plan white-label + app
      defaults) and exposes them to the tree.

## 2. Extend the existing dictionary to trilingual — capability `guest-ordering`
- [ ] 2.1 Extend the existing `src/lib/i18n/transitions.ts` (currently cs/en) to add
      `zh` to the `Lang` type and the `translations` map. Do not create a new
      `src/lib/dictionary/` — the existing `t(id, lang)` store and per-surface source
      files in `src/lib/i18n/strings/` are the home. Fallback to default language plus a
      missing-key warning surface keep working.
- [ ] 2.2 Add the ordering flows' message ids as new keys (extending `strings/order.ts`
      and adding a `strings/guestOrdering.ts`), migrated from the four order-type flows. A
      string is not removed from a component until its id resolves.
- [ ] 2.3 Test: `t` returns the right language including `zh`; missing key falls back and
      is recorded; every id referenced by a component has an entry in all three languages
      (lint or test).

## 3. Extend the existing cart store — capability `guest-ordering`
- [ ] 3.1 Extend the existing `$lib/stores/order` (sessionId cart, `localCart`,
      `addToCart`, totals) to carry an active `orderType` and branch-specific fields
      (slot / address+arrival / stock source). Do not create a new `src/lib/cart/cart.ts`.
      The store is dumb; type-specific rules delegate to the active order-type module
      (slots / zones / stock).
- [ ] 3.2 Test: dine-in/preorder share menu add logic; retail rejects menu items and reads
      stock; delivery requires address + arrival before the submit path is enabled.

## 4. Type branch entry — capability `guest-ordering`
- [ ] 4.1 `src/routes/order/+page.svelte` — resolves intent: table token → dine-in bound to
      the table; direct visit → type picker → branch panel. Consumes the shared cart.
- [ ] 4.2 Each branch panel (slot picker / address+arrival / stock list) is a component
      bound to its order-type module. The entry itself has no type-specific logic.

## 5. Menu + cart components — capability `guest-ordering`
- [ ] 5.1 `src/components/menu/MenuPanel.svelte` — reads `availableItems`; unavailable items
      rendered unaddable; price from live data. Photograph-led, French-menu typography
      from tokens.
- [ ] 5.2 `src/components/cart/CartSummary.svelte` — reachable at every width; shows lines,
      totals, fulfilment; dispatches intents only.
- [ ] 5.3 All components read copy from the existing `src/lib/i18n` dictionary (now
      trilingual) and style from tokens. Grep-prove zero hard-coded strings and zero
      hard-coded design values in the new surface.

## 6. JS-optional + responsive — capability `guest-ordering`
- [ ] 6.1 Every step (type → items → fulfilment → pay) is a SvelteKit form action. The
      served page works with JavaScript disabled; test it.
- [ ] 6.2 Layout flows 360px → desktop; menu and cart legible at every width. A `@media
      print`-free, touch-first layout.

## 7. Verify — capability `guest-ordering`
- [ ] 7.1 `pnpm check` green; dictionary coverage test green; cart validation tests green.
- [ ] 7.2 Manual: order preorder, delivery, and retail from one `/order` entry; confirm
      the menu, prices, and unavailable state all match the live menu.
- [ ] 7.3 Manual: switch language mid-flow; confirm full re-render.
- [ ] 7.4 Manual: disable JavaScript; complete a dine-in-equivalent preorder end-to-end.
- [ ] 7.5 Hand over the served `/order` URL — look, copy, and responsiveness is a
      `REVIEW` sitting.

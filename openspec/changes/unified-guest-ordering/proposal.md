## Why

A guest who wants Fulala today has no single front door. The dine-in flow lives behind a
table QR code; preorder, delivery, and retail each have their own `/order/<type>` route
that was built in its own change, with its own layout, its own copy, and its own idea of
what the menu looks like. None of them reads the live menu with the same discipline, and
none of them looks like it belongs to the same restaurant.

The user asked for one product: a French-cuisine-styled web app where a guest orders ahead
or sits down and orders from the same suite, with real data, trilingual, on every device.
This change is that front door. It does not rebuild the order types — it unifies their
surfaces under one design system, one menu reader, one cart model, and one order-type
branch, so the guest experience is coherent and the four flows finally feel like one
restaurant.

## What Changes

- **NEW `guest-ordering` capability** — a single `/order` entry that resolves the guest's
  intent: scan a QR → dine-in (auto-bound to the table); visit `/order` directly → choose
  preorder, delivery, or retail. One design system, one cart, one submit seam.
- **A design system, French-cuisine in character** — typography, spacing, color, and
  component tokens stored as data (from the floor plan's white-label tokens and a new
  `designTokens` source) so the surface is re-skinable without a copy. Styled to read as a
  French menu — restrained, typographically clear, photograph-led — not a generic template.
- **One cart, branch by type** — a single cart store (runes) that adapts: dine-in and
  preorder collect menu items; delivery adds an address and arrival; retail draws from
  stock. The cart is dumb — it renders and dispatches intents; the type-specific rules
  live in the order-type modules.
- **Real data everywhere** — the menu panel reads `sync-live-menu`'s `availableItems`;
  prices are current; unavailable items are unaddable. No dummy data survives this change.
- **Trilingual by construction** — cs / en / zh selected from the URL or browser, persisted,
  with every string (including refusals) sourced from one dictionary. No hard-coded copy in
  components.
- **Every surface responsive and JS-optional** — SvelteKit form actions for every step so a
  guest can order with JavaScript disabled; layout flows phone → tablet → desktop with the
  menu legible at every width.

## Impact

- Affected specs: `guest-ordering` (new), and it touches the surfaces of `preorder`,
  `delivery`, `retail`, and dine-in (which it unifies, not redefines).
- Affected code: new `src/routes/order/+page.svelte` (entry + type branch), new
  `src/lib/design/` (tokens, dictionary, cart store), new `src/components/menu/` and
  `src/components/cart/`, shared type-specific panels consumed by the four flows.
- Depends on: `sync-live-menu` (the menu source), `open-preorder-pickup`, `open-delivery`,
  `open-retail-freezer` (the four order types this unifies), `custom-floor-plan` (design
  tokens + venue name).
- Blocks: nothing. This is the last layer — it consumes the four order types, it does not
  feed them.
- Out of scope: the dine-in QR table-ordering experience itself (that is the existing
  `/t/[token]` flow, which this links to but does not rebuild); accounts, logins, loyalty.

## ADDED Requirements

### Requirement: The existing `/order` entry branches by order type
The existing `src/routes/order/+page.svelte` is the single ordering entry. It SHALL branch by
intent: a scanned table QR resolves to dine-in bound to that table (no type choice); a direct
visit offers preorder, delivery, and retail. The branch selects which rules and panels apply.
This change EXTENDS the existing route — it does not replace its cart, receipt, status, or
table-binding logic.

#### Scenario: QR scan enters dine-in
- **WHEN** a guest scans the QR on table 7
- **THEN** the session is bound to table 7 and the menu shows for dine-in
- **AND** no order-type picker is shown

#### Scenario: Direct visit offers the three advance types
- **WHEN** a guest visits `/order` with no table token
- **THEN** they choose preorder, delivery, or retail
- **AND** each branch loads its specific panel (slot picker / address + arrival / stock
      list)

### Requirement: One cart store serves all four types
The existing `$lib/stores/order` cart (sessionId lines, `localCart`, totals) SHALL hold lines
and adapt its validation and required fields to the active order type. The cart is a renderer
and intent-dispatcher only; type-specific rules live in the order-type modules. Extending the
existing store keeps one Convex `submitOrder` path with an `orderType` argument.

#### Scenario: Dine-in and preorder share the menu panel
- **WHEN** the active type is dine-in or preorder
- **THEN** the cart reads from the live menu; adding a menu item is identical

#### Scenario: Retail draws from stock, not the menu
- **WHEN** the active type is retail
- **THEN** the cart reads from stock; out-of-stock SKUs cannot be added; menu items are not
      offered

#### Scenario: Delivery requires an address before submit
- **WHEN** the active type is delivery
- **THEN** the cart is not submittable until a deliverable address and promised arrival are
      set

### Requirement: The design system is data-driven and French-cuisine in character
Typography, spacing, color, and component tokens SHALL be stored as data and consumed by
every surface. The result reads as a French menu — restrained, typographically clear,
photograph-led. No design token is hard-coded in a component. This extends the existing
`$lib/theme` / `$lib/design` tokens; new token data is additive and read by the existing
`LayoutRenderer` path.

#### Scenario: Tokens come from data
- **WHEN** the surface renders a heading, a price, a button
- **THEN** each reads its typeface, weight, size, color, and spacing from the design-token
      source
- **AND** changing the token data changes the surface without a component edit

#### Scenario: Venue name and floor art come from the floor plan
- **WHEN** the floor plan's venue name or color token changes
- **THEN** the order surface reflects it without a redeploy

### Requirement: Real data only — every item is live
The menu panel SHALL read `sync-live-menu`'s `availableItems`. Prices are current;
unavailable items are rendered unavailable and unaddable. No dummy, seed, or hard-coded
menu data is rendered on any ordering surface.

#### Scenario: Price matches the live menu
- **WHEN** the live menu lists an item at 180 Kč
- **THEN** the order surface shows 180 Kč
- **AND** a change on the live menu is reflected after the next sync

#### Scenario: Unavailable item is unaddable
- **WHEN** an item is unavailable on the live menu
- **THEN** it is rendered with an unavailable state and cannot be added to the cart
- **AND** a stale cart is re-checked at submit

### Requirement: Trilingual by construction, extending the existing dictionary
The existing `src/lib/i18n/transitions.ts` is cs/en only. This change EXTENDS it to add
`zh` (Chinese) to the `Lang` type and the `translations` map, keeping the existing cs and en
entries and the existing `t(id, lang)` store. All new and migrated guest-facing strings are
message ids; a missing translation falls back to a configured default language and is surfaced
as a warning, not a blank. D17 (trilingual is correctness) is the law this satisfies.

#### Scenario: Language switch re-renders copy
- **WHEN** a guest switches from Czech to Chinese
- **THEN** every visible string re-renders in Chinese within the same session
- **AND** the choice is persisted

#### Scenario: A refusal is translated
- **WHEN** a slot is refused as full
- **THEN** the message is rendered in the guest's language naming the alternative

#### Scenario: Missing key falls back, not blank
- **WHEN** a message id has no entry for the selected language
- **THEN** the default-language entry renders
- **AND** the missing key is recorded so it is visible to staff

### Requirement: Responsive and JavaScript-optional on top of the existing mutation path
Every step SHALL work through SvelteKit form actions (`+page.server.ts` `actions`) layered on
the existing `orders.submitOrder` Convex mutation, so a guest can order with JavaScript
disabled. The existing `browser ? useMutation : null` path is progressively enhanced by the
form action; the form action is the no-JS path. No new runtime dependency. Layout SHALL flow
phone → tablet → desktop with the menu legible at every width.

#### Scenario: Order completes without JavaScript
- **WHEN** a guest has JavaScript disabled
- **THEN** they can browse the menu, build a cart, choose fulfilment, pay, and receive a
      tracker using form submissions only

#### Scenario: Menu is legible on a phone
- **WHEN** the surface renders on a 360px-wide viewport
- **THEN** the menu, cart, and price are legible without horizontal scroll
- **AND** the cart summary is reachable without leaving the menu flow

# Design — Configure Admin Sidebar

## Model

One singleton Convex doc stores the entire configuration. Keyed by a constant
`SINGLETON_KEY = "default"` so there is exactly one row per deployment.

```
sidebarConfig: defineTable({
  key: v.literal("default"),          // singleton discriminator
  order: v.array(v.object({
    group: v.string(),                // group title, e.g. "Menu & Design"
    items: v.array(v.string()),       // item hrefs in order, e.g. ["/admin/menu", "/admin/qr-codes"]
  })),
  hidden: v.array(v.string()),        // hidden item hrefs
  updatedAt: v.number(),
  updatedBy: v.string(),              // staff user id (audit)
}).index("by_key", ["key"])
```

The `order` array carries group order AND item order within each group — a single source of
truth. `hidden` is a flat set of hrefs; an item present in `order` but also in `hidden` is
not rendered.

## API

| Function | Role | Args | Returns |
|----------|------|------|---------|
| `sidebarConfig:get` | public read | → | `{ order, hidden } \| null` |
| `sidebarConfig:save` | `MANAGER_PLUS` | `{ order, hidden }` | `{ success: true }` |
| `sidebarConfig:reset` | `MANAGER_PLUS` | → | `{ success: true }` |

`save` validates that every href in `order` and `hidden` corresponds to a known nav item
(defined in a shared `SIDEBAR_DEFAULTS` constant shared by the Convex module and the
frontend). Unknown hrefs are refused with a typed error — this keeps a stale config from
breaking the sidebar after a code change removes a route.

## Frontend

`AdminSidebar.svelte` subscribes to `sidebarConfig:get`. On data:
- Build a map from `order` → groups/items in the configured sequence.
- Filter out any item whose href is in `hidden`.
- If the query returns null (no config yet), render `SIDEBAR_DEFAULTS` hardcoded in the
  component (the current default).

`/admin/appearance` page:
- Loads the current config (or defaults).
- Renders each group as a reorderable section; each item as a row with up/down buttons and a
  visibility toggle.
- A live preview pane on the right mirrors the actual sidebar at reduced scale.
- Footer: **Save** (writes config), **Cancel** (discards local edits), **Reset to default**
  (deletes the doc). Reset requires a confirm dialog.

Reorder is implemented with up/down arrow buttons per item and per group — no drag
dependency. Svelte 5 `animate:flip` animates the reorder for polish.

## Defaults

`SIDEBAR_DEFAULTS` (shared constant, `convex/lib/sidebarConfig.ts` re-exports it for the
frontend via the generated api):

```ts
export const SIDEBAR_DEFAULTS = [
  { title: 'Overview', items: [{ label: 'Dashboard', href: '/admin', icon: 'dashboard' }] },
  { title: 'Menu & Design', items: [
    { label: 'Menu Items', href: '/admin/menu', icon: 'menu' },
    { label: 'QR Codes', href: '/admin/qr-codes', icon: 'qr' },
    { label: 'Canvas', href: '/admin/canvas', icon: 'canvas' },
    { label: 'Print Menu', href: '/admin/print', icon: 'print' },
  ]},
  // ... matches the current hardcoded navGroups exactly
]
```

The frontend imports this as a fallback; the Convex `save` validator uses the same constant
to refuse unknown hrefs.

## Gating

`/admin/appearance` is gated by the existing `requireRole(ctx, token, MANAGER_PLUS)` on the
server and a matching client-side redirect (the admin layout already reads `data.user.role`).

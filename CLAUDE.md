# Fulala — Working Agreement

This file is the **law** — what must be true for this project. The global mandate
(`~/CLAUDE.md` / `~/.claude/CLAUDE.md`) applies in full; this file adds only what is
Fulala-specific. [`docs/FACTORY.md`](docs/FACTORY.md) is the **mechanism** — how the
law is executed and verified. Where they disagree, this file wins and FACTORY.md is
the bug.

## Session Start (mandatory)

1. **Read [`DESIGN.md`](DESIGN.md)** — the design reference; functional visual is the
   primary deliverable, native-Svelte build law, surface owners. Read this before
   any UI/UX/frontend work — it is the law of how surfaces land in the user's hands.
2. **Read [`docs/CANON.md`](docs/CANON.md)** — what Fulala is, the channel model, the
   laws every change must satisfy. One page.
2. **Read [`docs/DECISIONS.md`](docs/DECISIONS.md)` — statuses, before proposing anything.
   A decision marked `agreed` is not reopened; a `contested` one is not assumed.
3. **Read [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md)` before touching any deploy, env
   var, or Convex deployment. It is the canonical map; memory is not.
4. Convex code: read `apps/web-menu/convex/_generated/ai/guidelines.md` first — its rules
   override training data.

## What this project is

A restaurant runs on it, end to end: one command-center view (`/admin`) that every staff
surface renders, fed by single-job tools (menu, floor plan, QR, KDS, stock, roles, TV
signage, history/trends, reservations, CMS). Four order types share one lifecycle and
board — `dine_in` (QR at table), `preorder` (ahead, paid now), `delivery` (to address,
paid now), `retail` (packaged goods from stock). Three tenders — `stripe`, `qerko`, `cash`
— independent of order type. One spine: one order lifecycle, hash-chained ledger,
server-computed prices, role-gated mutations, three languages. `docs/CANON.md` holds the
model in full; `openspec/changes/` holds the specs that build it.

## Native Svelte is the showcase (build law)

The guest and staff surfaces demonstrate what Svelte 5 does natively — a hard constraint
on dependencies, not a preference.

- **Runes are the state model.** `$state`, `$derived`, `$effect`, `$props`. No external
  store library, no state-management framework.
- **Platform first, then Svelte, then a dependency.** CSS transition beats a motion
  library; `<dialog>`, `popover`, View Transitions, container queries beat a component
  kit. A new runtime dependency needs a decision entry naming what native thing it beat.
- **Transitions, `animate:`, `use:` actions are the animation system.** Motion is written
  where the element is.
- **SvelteKit does routing, loading, forms.** Progressive enhancement is real: every
  ordering action works as a form post before JS improves it.
- **Convex reactivity is the realtime layer** — a live query into a rune, nothing between.
- The test: a Svelte developer reads a component and learns something about Svelte, not
  about our abstractions.

## Money is load-bearing from the first commit

Anything a guest's payment or the restaurant's books depend on is designed in, never
retrofitted. Prices are computed server-side and never trusted from a client. Every order
state transition is appended to the ledger. A payment is reconciled against a tender
(Stripe, Qerko, cash) or it did not happen.

## Decision Model

- **Claude decides, user vetoes — for process only** (tooling, sequencing, mechanics).
- **Creative and commercial outcomes always gate on the user**: guest-facing look and
  feel, menu shape, pricing, refund/cancellation policy, brand, legal. Shown before
  specs harden.
- **Veto is binding**: flips status to `contested` and reverts dependent text the same
  turn. "Locked" / "do not reopen" are forbidden unless the user typed it.
- Recommendation ≠ decision. State confidence numerically (0–1) on substantive claims.
- **Standing approval**: a change the roadmap in `docs/CANON.md` already implies is
  approved on sight — open it, spec it, build it, gate it; the user vetoes after, reading
  a working thing. Stop only for a genuine fork where either path wastes the work.

## Specs

- Managed by **OpenSpec**: changes in `openspec/changes/`, living specs in `openspec/specs/`.
- A spec must be self-contained — implementable by a model that never saw the originating
  conversation. Ambiguity in a spec is a bug in the spec, fixed there.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

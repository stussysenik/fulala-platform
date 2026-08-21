# Fulala — Working Agreement

This file is the **law** — what must be true. [`docs/FACTORY.md`](docs/FACTORY.md) is the
**mechanism** — how the law is executed and how to verify it was. Where they disagree,
this file wins and FACTORY.md is the bug.

## Svelte MCP (mandatory use)

You have access to the official Svelte MCP server (`@sveltejs/mcp`) with tools, prompts and resources that pull current Svelte 5 / SvelteKit documentation and statically analyze generated code. The skills `svelte-code-writer` and `svelte-core-bestpractices` are also loaded in `.claude/skills/`.

**Required tool usage:**

1. **`list-sections`** — call this FIRST on any Svelte/SvelteKit topic to discover available docs sections.
2. **`get-documentation`** — after `list-sections`, fetch ALL sections whose `use_cases` match the task. Never guess Svelte 5 syntax when docs are a tool call away.
3. **`svelte-autofixer`** — run on any Svelte code before showing it to the user. Loop until no issues or suggestions remain.
4. **`playground-link`** — only if the user asks for a playground link AND the code was not written to project files.

Run `npx @sveltejs/mcp --help` for the full CLI. The autofixer targets Svelte 5 by default; pass `--svelte-version 4` only when explicitly asked.

## Session Start (mandatory)

1. **Read [`docs/CANON.md`](docs/CANON.md)** — what Fulala is, the channel model, the
   laws every change must satisfy. One page.
2. **Read [`docs/DECISIONS.md`](docs/DECISIONS.md)** — statuses, before proposing anything.
   A decision marked `agreed` is not reopened; a `contested` one is not assumed.
3. **Read [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md)** before touching any deploy, env
   var, or Convex deployment. It is the canonical map; memory is not.
4. Convex code: read `apps/web-menu/convex/_generated/ai/guidelines.md` first — its rules
   override training data.

## What this project is

A restaurant runs on it, end to end. The whole feature surface, abstracted:

**One central view.** `/admin` is the command center — everything happening right now,
every order type, one screen, sorted by when it must be ready. Every other staff surface
is a rendering of the same data, never a second source.

**A series of tools that feed it.** Menu, tables and floor plan, QR codes, the kitchen
board (KDS), stock, staff and roles, the TV signage editor, order history and trends,
reservations, and the site CMS. Each tool has one job and writes into the same spine.

**Four ways an order enters** — the order types, all sharing one lifecycle and one board:

- **`dine_in`** — the guest scans the QR on a table and orders where they sit.
- **`preorder`** — the guest orders ahead for a time, pays now, and the food is ready
  when they walk in. Collected, or eaten in.
- **`delivery`** — the guest orders to an address, pays now, a courier carries it.
- **`retail`** — packaged goods, frozen dumplings above all. Sold from stock, not cooked
  to order.

**Three ways it gets paid** — the tenders: `stripe` (card), `qerko` (the guest's own app,
the Czech dine-in default), `cash`. A tender is independent of the order type; nothing in
the kitchen, on the board, or in the ledger branches on how money arrived.

**One spine underneath.** One order lifecycle, one hash-chained ledger, server-computed
prices, role-gated mutations, three languages. Everything above is a projection of it.

`docs/CANON.md` holds the model in full; `openspec/changes/` holds the specs that build it.

## Native Svelte is the showcase (build law)

The guest and staff surfaces are a demonstration of what Svelte 5 does natively, and
that is a hard constraint on dependencies, not a preference.

- **Runes are the state model.** `$state`, `$derived`, `$effect`, `$props`. No external
  store library, no state-management framework, no reactivity shim.
- **The platform first, then Svelte, then a dependency.** A CSS transition beats a
  motion library; `<dialog>`, `popover`, View Transitions, and container queries beat a
  component kit. A new runtime dependency needs a decision entry naming what native
  thing it beat and why.
- **Transitions, `animate:`, and `use:` actions are the animation system.** Motion is
  written where the element is.
- **SvelteKit does the routing, loading, and forms.** Progressive enhancement is real:
  every ordering action works as a form post before JS improves it.
- **Convex reactivity is the realtime layer** — a live query into a rune, nothing between.
- The test: a Svelte developer reads a component and learns something about Svelte, not
  about our abstractions.

## Surgical Minimalism (build law)

- **The real thing as it is.** What is on disk today *is* the product, judged as though a
  paying guest is ordering on it this afternoon — never a precursor, never a stage that
  gets replaced once things are serious. Ask before opening any unit: *if a guest were on
  this tonight, would this be the thing I fixed?* A no means it does not open.
- Every line, name, and token is justified or absent. No scaffolding, no placeholders, no
  "temporary" code, no steps beyond the minimum the outcome strictly requires.
- **Minimal ≠ small scope.** It means the fewest correct lines that fully solve the exact
  problem. A unit wanting far more than ~100 LOC is a signal to decompose, never to
  compress logic.
- **Fit before build.** The shortest path runs through code that already exists — grep for
  the seam before writing one. A new file is the longest path and needs a reason.
- Three refusals by reflex: a new file when a seam exists, a new abstraction before a
  second caller, a subsystem before the thing it would serve is real.

## Money is load-bearing from the first commit

Anything a guest's payment or the restaurant's books depend on is designed in, never
retrofitted. Prices are computed server-side and never trusted from a client. Every order
state transition is appended to the ledger. A payment is reconciled against a tender
(Stripe, Qerko, cash) or it did not happen.

## Testing Cadence — maturity first, gates last

The **spec** is what gets us to the product; verification proves we arrived.

- **The spec is where the thinking happens.** If implementation keeps discovering things,
  the spec was underwritten — fix it there, not with more test cycles.
- **Unit tests are the default channel** (vitest) plus `lint` and `typecheck`. Prove a test
  is real by making it go red against the pre-fix state.
- **Browser and device review is the user's instrument.** Build it, serve it, hand over the
  URL, stop. Never self-certify a visual gate. The two standing on-device checks — a phone
  QR scan through to the board, and a webOS TV run — are the user's to close.
- A gate is a script that exits non-zero, not a sentence that says "done". A gate that
  passes only because a string exists is a defective gate; fix the gate first.
- **Gates print what they did not prove.** A green gate beside a named unproven claim is
  worth more than a green gate that implies more than it tested.

## Decision Model

- **Claude decides, user vetoes — for process only** (tooling, sequencing, mechanics). One
  line per decision, one line of why.
- **Creative and commercial outcomes always gate on the user**: guest-facing look and feel,
  menu shape, pricing, refund and cancellation policy, brand, legal. Shown before specs
  harden.
- **Veto is binding**: a veto flips status to `contested` and reverts dependent artifact
  text the same turn. "Locked" / "do not reopen" are forbidden unless the user typed it.
- Recommendation ≠ decision. State confidence numerically (0–1) on substantive claims.
- **Standing approval**: a change the roadmap in `docs/CANON.md` already implies is approved
  on sight — open it, spec it, build it, gate it; the user vetoes after, reading a working
  thing. Stop only for a genuine fork where either path wastes the work.

## A tick is a claim

Never build on a `- [x]`, a "done", or a green claim you did not watch print. Grep for the
identifier the task names; a zero means the box is fiction, and the correct first act is to
un-tick it with the evidence inline. Tick only what you just saw print.

## Nothing load-bearing lives in chat

Any direction, verdict, or open question a future session would need goes to disk the same
session, dated — `docs/DECISIONS.md`, an openspec change, or a memory file — or it does not
exist. Conversation history is assumed lost between sessions; disk is the only memory. A
settled question is re-read, never re-derived.

## Specs

- Managed by **OpenSpec**: changes in `openspec/changes/`, living specs in `openspec/specs/`.
  Teacher sessions use `/opsx:new`; student sessions use `/opsx:apply`.
- A spec must be self-contained — implementable by a model that never saw the originating
  conversation. Ambiguity in a spec is a bug in the spec, fixed there.

## Context Budget — 150k soft, 200k hard

- **Size the unit to the budget, not the budget to the unit.** One openspec task is usually
  right.
- **Land at a checkbox, never mid-edit.** A unit ends with its `tasks.md` boxes ticked, its
  handoff written, and one `docs/journal.md` line — in that order, with budget left to do it.
- At ~105k stop opening new files: finish the proof you have, write the records, name the
  next task by number.
- Read only the lines that matter; grep narrowly; delegate broad fan-out reads to subagents
  so their dumps stay out of the main context.

## Communication Format

- **Lead with the answer or the decision, in one sentence.** Everything after it must
  survive being cut. One intention per reply.
- **Do not narrate what you are about to do and then do it.** Do it, then state the result.
- **ELI19.** Peer-level plain language, concrete nouns, real file names. If a sentence needs
  a glossary, it is the wrong sentence.
- **Speak from the guest's or the waiter's seat.** Every unit is a control, a response, and
  a latency — "she taps Add and the tray count moves before her thumb lifts", not "the
  mutation is optimistic". A description missing any of the three is plumbing.
- **Push back on complexity.** When something costs more than it buys, say so in one
  sentence, name the cheaper route, keep going. The pushback is against *speculative*
  complexity; required complexity gets built without complaint.
- **Default ceiling is five sentences**, and it persists across turns until the user changes
  it. More to say → next batch, asked for, never pushed.
- **Every reply ends with one fork** — the recommendation named first, stop/ship-it as the
  alternative when live. One fork, never a menu.

## Git Policy

- One-line conventional message. The diff tells the story.
- Commit boundaries: gate passed, phase complete, bug fixed. Not every file saved.
- **Claude never commits or stages in an attended session** unless the user asks — the user
  reviews and commits.
- `.env.local` is committed **encrypted via git-crypt**; never commit a plaintext secret and
  never print one into the transcript.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

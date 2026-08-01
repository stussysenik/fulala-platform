# The Factory

How Fulala is built. Read this to operate the system, audit it, or pick it up cold.

[`../CLAUDE.md`](../CLAUDE.md) is the law — what must be true. This file is the mechanism —
how the law is executed and how to verify it was. Where the two disagree, `CLAUDE.md` wins
and this file is the bug.

## The one-paragraph version

Fulala is built by a loop of roles working from disk, not from memory. A **scholar** reads
sources and writes evidence. A **teacher** turns evidence into one spec. A **student**
implements exactly one approved spec. The **user** holds every creative, commercial, and
one-way-door decision, is the only one who promotes a decision to `agreed`, and is the only
one who certifies a visual or on-device gate. Each pass writes its result to disk before it
ends, so the next pass — human or agent, hours or weeks later — resumes from files alone.
Nothing important lives in a conversation.

## The records

| Record | Answers | Written by |
|---|---|---|
| [`CANON.md`](CANON.md) | What we are building and the model it is built from | teacher, from user direction |
| [`DECISIONS.md`](DECISIONS.md) | Who decided what, when, at what confidence | any role; **only the user** promotes to `agreed` |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the layers fit together | teacher |
| [`DEPLOYMENTS.md`](DEPLOYMENTS.md) | What runs where, and which deployment is which | any role; canonical over memory |
| [`ENV.md`](ENV.md) | Which secret lives where and how it is set | any role |
| `openspec/changes/*/` | What exactly gets built | teacher |
| [`journal.md`](journal.md) | What happened, in order — one line per landed unit | every pass |

Plus git: one commit per completed unit, and the diff is the proof.

### The trace

Any line of code answers "why do you exist?" by walking backwards:

```
line of code
  → the task in openspec/changes/<change>/tasks.md that required it
  → the requirement in that change's spec/
  → the proposal that framed it
  → the DECISIONS.md entry the proposal cites
  → the law in CANON.md or CLAUDE.md that decision rests on
```

And forwards, from any commit:

```sh
git show <sha> -- docs/journal.md           # the one-line narrative of that commit
git log -S"<phrase>" -- docs/journal.md     # the commit that phrase describes
```

Every commit that lands a unit contains exactly one new `journal.md` line. That makes the
mapping bidirectional and total — narrative → diff and diff → narrative — with no index to
maintain and nothing that can drift.

**A claim with no reachable source is a defect**, not a style problem. An honest gap is a
record; a confident gap is a lie.

## The roles

Never mixed in one session. Mixing them is how specs acquire implementation bias and
implementations acquire scope.

**Scholar** — reads the Convex guidelines, Svelte/SvelteKit docs, Stripe and Qerko API
docs, and the existing code; writes what it found and the spec-impact line. No opinions
without a source, no spec text. Dispatched whenever a spec would otherwise rest on
confident vibes — payment rails and tax rules especially.

**Teacher** — brainstorm → converge → write ONE spec (`/opsx:new`). Zero implementation
code. Output is a change under `openspec/changes/`: proposal, spec deltas, tasks.

**Student** — implements exactly one approved spec (`/opsx:apply`). If the spec is
ambiguous, stop and flag it. Never improvise around a spec — ambiguity is a bug in the spec.

**User** — holds product shape, guest-facing look and feel, menu, pricing, refund policy,
brand, legal, and every one-way door. Promotes decisions to `agreed`. Runs the live visual
review and the on-device checks. Merges.

## Gates

A gate is a script that exits non-zero, not a sentence that says "done".

```sh
pnpm check                 # svelte-check + tsc, the type gate
pnpm lint                  # oxlint
pnpm test                  # vitest, the default proof channel
pnpm --filter web-menu test:unit    # the fast inner loop
```

Two rules that keep gates honest:

- **A gate that only passes because a string exists is a defective gate.** Fix the gate
  before the surface.
- **Gates print what they did *not* prove.** A green gate with a named unproven claim
  beside it is worth more than a green gate that implies more than it tested.

**No visual gate is ever self-certified.** Build the surface, serve it, hand over the URL,
and stop. The same holds for anything needing real hardware.

### Sittings — what is open to the user

Work that an agent cannot close is filed by **sitting** — the one occasion that can close
it. The registry is closed; a fifth sitting is added by decision.

| Sitting | Means |
|---|---|
| `DEVICE` | Needs real hardware — a phone scanning a real QR, a webOS TV, a card terminal |
| `REVIEW` | Eyes on a served surface — look and feel, copy, density |
| `DECIDE` | A `DECISIONS.md` promotion, a price, a policy |
| `PROVISION` | An account, a key, a webhook, a domain the user owns |

A verdict is written down once, with its date, and re-read by the next session.
Re-deriving a settled verdict is how a queue turns into a stream of questions.

**Standing open items** live at the bottom of `DECISIONS.md` with their sitting.

## Where the other roles attach

The factory is engineering-complete and deliberately empty elsewhere. None has speculative
content, because a playbook written before its subject exists is scaffolding.

| Role | Home | Unlocked when |
|---|---|---|
| Product / interaction design | `openspec/changes/*/design.md` — **active** | now |
| Ops / front-of-house training | `docs/` | the board replaces paper for one full service |
| Accounting / reconciliation | `docs/` | a second tender is live beside Stripe |
| Marketing / growth | `docs/` | preorder and retail are live and there is a funnel |

## Standing bars

- **Real restaurant, real money, tonight.** Judged as though a paying guest is ordering on
  it this afternoon. "It's early" is not a defense.
- **Native Svelte showcase.** A new runtime dependency needs a `DECISIONS.md` entry naming
  the native thing it beat.
- **Surgical minimalism.** Every line justified or absent.
- **Server-authoritative money.** The client never names a price.

## Failure modes this system is built against

| Failure | The mechanism that prevents it |
|---|---|
| Work lost when a session ends or compacts | Every unit is resumable from disk alone |
| A decision quietly reversed | `DECISIONS.md` status + binding veto, user-only promotion |
| A confident claim with no source | Scholar citation requirement + explicit caveat lines |
| A spec only its author can implement | Specs are self-contained; ambiguity is a spec bug |
| A green board that doesn't match reality | Gates print their own gaps; a tick is a claim |
| A 200-file diff nobody can review | One commit per unit, one `journal.md` line per commit |
| An agent asserting the surface looks right | No visual gate is self-certifiable |
| The same verdict re-derived every session | Verdicts written to disk with a date and re-read |
| Work stuck at 90% because only the user can close it | Implementation lands; proof routes to a sitting |
| A guest paying for something the kitchen never sees | Payment is a ledger event on the same order |
| Which Convex deployment is which, guessed | `DEPLOYMENTS.md` is canonical over memory |

# Fulala — Design Reference

This is the **law of the look-and-feel** for Fulala surfaces. The project
agreement (`CLAUDE.md`) is the *what*; this file is the *how it lands in the
user's hands*. Where they disagree, `CLAUDE.md` wins and this file is the bug.

## Functional visual is the primary deliverable

When a task touches UI, the most important thing you hand the user is **a
working visual** — a rendered, interactive artifact they can see and touch.
Not a description, not a spec, not a screenshot, not a list of files changed.
The *thing itself*, running.

- **Build it, then show it.** The artifact comes first; the code review comes
  after. A live surface the user can click through is the real status update.
- **Show, never describe.** "I added a toast" is a lie until the user has seen
  it fire. Ship the surface, trigger the state, let them watch it respond.
- **The visual is the decision gate.** Creative and commercial outcomes (look,
  feel, flow, brand) are owned by the user — but they decide *by looking at a
  working thing*, not by reading prose about one. Your job is to put a
  functional visual in front of them as early and as often as possible.
- **Functional > polished.** A rough surface that actually works and responds
  beats a beautiful static mock. Get the behavior real; refine the chrome
  once the user has seen it live.

This is not a lowering of craft — it is a reordering. Craft earns its keep when
the user can *see* it working.

## How a functional visual reaches the user

1. **Run it.** A dev server, a preview URL, a running simulator — whatever makes
   the surface real and reachable. If the user can't get to it, it doesn't
   exist yet.
2. **Put it in their path.** A URL they can open, an artifact they can view, a
   screen they can walk through. Don't make them hunt.
3. **Drive the state.** Pre-seed the screen into the state that matters — an
   order in `ready`, a full floor plan, a low-stock warning lit up. A default
   empty page teaches nothing.
4. **Show the response.** The value is in the *reaction* — a tally that updates,
   a modal that opens, a board that re-sorts. Trigger it, then step back.

## Native Svelte is the showcase (build law)

The guest and staff surfaces demonstrate what Svelte 5 does natively — a hard
constraint on dependencies, not a preference. This is how the functional
visual is built, not a substitute for showing it.

- **Runes are the state model.** `$state`, `$derived`, `$effect`, `$props`. No
  external store library.
- **Platform first, then Svelte, then a dependency.** CSS transition beats a
  motion library; `<dialog>`, `popover`, View Transitions, container queries
  beat a component kit. A new runtime dependency needs a decision entry naming
  what native thing it beat.
- **Transitions, `animate:`, `use:` actions are the animation system.** Motion is
  written where the element is.
- **SvelteKit does routing, loading, forms.** Progressive enhancement is real:
  every ordering action works as a form post before JS improves it.
- **Convex reactivity is the realtime layer** — a live query into a rune,
  nothing between.
- The test: a Svelte developer reads a component and learns something about
  Svelte, not about our abstractions.

## Surfaces & owners

- **Guest (ordering) flow** — the revenue surface. Every pixel earns a
  conversion. Functional visual here is the difference between "it works" and
  "it sells."
- **Admin / command center** — the staff surface. Dense, role-gated, realtime.
  Show it under load (a full board, live orders), not an empty shell.
- **TV signage** — the ambient surface on vertically-mounted webOS TVs. Show it
  at the right aspect ratio, in the right orientation, with real content laid
  out.

## Money is load-bearing from the first commit

Anything a guest's payment or the restaurant's books depend on is designed in,
never retrofitted. Prices are computed server-side and never trusted from a
client. Every order state transition is appended to the ledger. A payment is
reconciled against a tender (Stripe, Qerko, cash) or it did not happen. The
functional visual of a checkout must reflect *real* server-computed numbers —
a mock price in the UI is a defect, not a placeholder.

---

*Load-bearing for look, feel, and every user-facing behavior. Read before any
UI work; update it when a surface's contract changes.*

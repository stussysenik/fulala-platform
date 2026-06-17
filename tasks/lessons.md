# Lessons

Running log of mistakes and the rules that prevent them recurring. Reviewed at session start.

## Svelte 5: `{@const}` placement

**Mistake (2026-06-17):** Shipped `CommandPalette.svelte` with `{@const currentItems = items()}` placed directly inside a `<div>`. Build failed: `{@const} must be the immediate child of {#snippet}, {#if}, {:else if}, {:else}, {#each}, {:then}, {:catch}, <svelte:fragment>, <svelte:boundary> or <Component>`. Never verified the package compiled before declaring the work done.

**Rule:**
- `{@const}` is ONLY valid as the immediate child of a block tag — not a plain element. If a computed value is needed across an element's children, declare a `$derived` in `<script>` instead.
- When `$derived(() => {...})` holds a *function*, add a sibling value-derived (`let v = $derived(fn())`) rather than calling it via `{@const}` in markup.
- ALWAYS run `pnpm -w run build` (or the relevant package build) and see it pass before claiming a change is done. "Looks right" ≠ compiles.

## "Page not running" can be a kill switch / missing function, not a dead server

**Context (2026-06-17):** `/order` showed "Ordering coming soon" and looked dead. Real cause: the page gates on
`settings.getOrderingEnabled === true`, and that query **did not exist** → the browser's Convex websocket hit
`FunctionPathNotFound` and entered an infinite reconnect loop, so NO query (including the flag) ever resolved.

**Rule:**
- Before assuming a server is down, check console for `FunctionPathNotFound` + WebSocket reconnect loops. One missing
  function tears down the WHOLE socket → every query on the page stalls, not just the missing one.
- A surface that "ships dark behind a flag" reads as OFF for ALL of {loading, undefined, query-missing}. Verify the flag
  query exists AND returns affirmatively before debugging the UI.
- This repo runs THREE Convex backends; a UI pointed at `:3210` but importing a different backend's generated `api`
  will `FunctionPathNotFound` every call. Confirm the UI's `api` import matches the deployment serving `:3210`.

## The local Convex backend can die mid-session

**Context:** `:3210` went `ECONNREFUSED` mid-task (no convex processes at all). Restart with
`cd packages/backend && npx convex dev` (already provisioned as `anonymous:anonymous-agent`, starts non-interactively).
Always re-confirm `:3210` is listening after restarting app dev servers; a refused websocket looks identical to a
frontend bug.

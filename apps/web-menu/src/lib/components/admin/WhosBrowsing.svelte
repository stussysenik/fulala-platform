<script lang="ts">
  import { browser } from "$app/environment";
  import { t } from "$lib/i18n/store";
  import { useQuery } from "$lib/convex";
  import { api } from "../../../../convex/_generated/api";
  import type { Doc } from "../../../../convex/_generated/dataModel";

  type PresenceRow = Doc<"presence"> & { idleMs: number };

  const activeQ = browser ? useQuery(api.presence.listActive, {}) : null;
  const countQ = browser ? useQuery(api.presence.countActive, {}) : null;

  $: rows = ($activeQ ?? []) as PresenceRow[];
  $: count = $countQ ?? { total: 0, guests: 0, admins: 0 };

  function idleLabel(ms: number): string {
    const s = Math.floor(ms / 1000);
    if (s < 5) return "· just now";
    if (s < 60) return `· ${s}s`;
    return `· ${Math.floor(s / 60)}m`;
  }

  function pathLabel(path: string): string {
    if (!path || path === "/") return "Menu";
    if (path.startsWith("/order")) return "Ordering";
    if (path.startsWith("/t/")) return "QR landing";
    if (path.startsWith("/admin/board")) return "Board";
    if (path.startsWith("/admin")) return "Admin";
    return path;
  }
</script>

<section class="presence" aria-label="Who is browsing">
  <header class="head">
    <h2>
      <span class="dot" class:pulse={count.total > 0}></span>
      {$t.presenceTitle ?? "Who's browsing"}
    </h2>
    <span class="count">{count.total}</span>
  </header>

  {#if count.total === 0}
    <p class="empty">{$t.presenceEmpty ?? "No one is browsing right now."}</p>
  {:else}
    <div class="stats">
      <span class="stat"><b>{count.guests}</b> {$t.presenceGuests ?? "guests"}</span>
      <span class="stat"><b>{count.admins}</b> {$t.presenceAdmins ?? "staff"}</span>
    </div>
    <ul class="rows">
      {#each rows as r (r.sessionId)}
        <li>
          <span class="kind" class:admin={r.kind === "admin"}>
            {r.kind === "admin" ? "⌨" : "📱"}
          </span>
          <span class="where">
            {#if r.tableLabel}
              <span class="table">{$t.orderStatusTable} {r.tableLabel}</span>
            {/if}
            <span class="path">{pathLabel(r.path)}</span>
          </span>
          <span class="idle">{idleLabel(r.idleMs)}</span>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .presence {
    border: 1px solid var(--color-border, var(--border));
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--color-surface, var(--surface));
    padding: 1rem 1.25rem;
    margin-bottom: 1.5rem;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
  }
  h2 {
    font-size: 1rem;
    font-weight: 650;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--text-muted, #999);
  }
  .dot.pulse {
    background: var(--available, #16a34a);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--available, #16a34a) 25%, transparent);
    animation: pulse-dot 2s ease-in-out infinite;
  }
  @keyframes pulse-dot {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
  .count {
    font-size: 1.5rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .stats {
    display: flex;
    gap: 1rem;
    margin-bottom: 0.75rem;
  }
  .stat {
    font-size: 0.8rem;
    color: var(--text-muted, #666);
  }
  .stat b {
    color: var(--text, #1a1a1a);
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    max-height: 220px;
    overflow-y: auto;
  }
  .rows li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8rem;
  }
  .kind {
    width: 22px;
    height: 22px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: rgba(37, 99, 235, 0.08);
    font-size: 0.75rem;
  }
  .kind.admin {
    background: rgba(196, 90, 59, 0.1);
  }
  .where {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }
  .table {
    font-weight: 600;
    color: var(--text, #1a1a1a);
  }
  .path {
    color: var(--text-muted, #666);
    font-size: 0.72rem;
  }
  .idle {
    color: var(--text-muted, #999);
    font-size: 0.72rem;
    white-space: nowrap;
  }
  .empty {
    margin: 0;
    font-size: 0.85rem;
    color: var(--text-muted, #666);
    padding: 0.5rem 0;
  }
</style>

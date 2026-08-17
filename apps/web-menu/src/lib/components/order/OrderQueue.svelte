<script lang="ts">
  /**
   * Public-facing "now cooking" queue. Shows every active order's progress
   * without revealing personal detail — just the order reference and its stage.
   * This is the centralized queue the guest sees: "what's being cooked right
   * now". It reads the same board feed the staff command center uses, so the
   * two can never disagree.
   */
  import { browser } from "$app/environment";
  import { t } from "$lib/i18n/store";
  import { useQuery } from "$lib/convex";
  import { api } from "../../../../convex/_generated/api";
  import { formatOrderNumber } from "$lib/domain/orderNumber";

  const boardQ = browser ? useQuery(api.orders.boardQuery, {}) : null;

  $: orders = ($boardQ?.orders ?? []) as Array<{
    _id: string;
    state: string;
    orderType: string;
    dailyNumber?: number | null;
    dayKey?: string | null;
    source?: string;
    channel?: string;
    tableNumber?: string | null;
    createdAt: number;
  }>;

  // Only orders that are actively being worked (not completed/served/cancelled).
  $: active = orders.filter(
    (o) => o.state === "submitted" || o.state === "preparing" || o.state === "ready"
  );

  function ref(o: (typeof active)[number]): string {
    if (o.dailyNumber != null) {
      return formatOrderNumber(
        {
          dailyNumber: o.dailyNumber,
          dayKey: o.dayKey ?? undefined,
          source: o.source as "qr" | "staff" | "online" | undefined,
          channel: o.channel as "main" | "special" | undefined,
        },
        "sourced"
      );
    }
    return "·";
  }

  const stageLabel: Record<string, () => string> = {
    submitted: () => $t.aoBoardColNew ?? "New",
    preparing: () => $t.aoBoardColPreparing ?? "Preparing",
    ready: () => $t.aoBoardColReady ?? "Ready",
  };
</script>

{#if active.length > 0}
  <section class="queue" aria-label="Order queue">
    <h3>{$t.queueTitle ?? "Now cooking"}</h3>
    <ol>
      {#each active as o (o._id)}
        <li class={o.state}>
          <span class="ref">{ref(o)}</span>
          <span class="stage">{stageLabel[o.state]?.() ?? o.state}</span>
        </li>
      {/each}
    </ol>
  </section>
{/if}

<style>
  .queue {
    border: 1px solid var(--color-border, var(--border));
    border-radius: var(--radius-lg, 0.75rem);
    background: var(--color-surface, var(--surface));
    padding: 1rem 1.25rem;
    margin-bottom: 1.5rem;
  }
  h3 {
    font-size: 0.95rem;
    font-weight: 650;
    margin: 0 0 0.75rem;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.4rem 0.6rem;
    border-radius: var(--radius-sm, 0.375rem);
    font-size: 0.85rem;
  }
  li.submitted {
    background: rgba(37, 99, 235, 0.05);
  }
  li.preparing {
    background: rgba(245, 158, 11, 0.08);
  }
  li.ready {
    background: rgba(22, 163, 74, 0.08);
  }
  .ref {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    min-width: 3ch;
  }
  .stage {
    color: var(--color-text-muted, #666);
    font-size: 0.8rem;
  }
</style>

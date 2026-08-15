<script lang="ts">
  // Membership — loyalty cards, points, tiers. Placeholder until membership
  // table exists in Convex; this is the control surface ready for it.
  const members = [
    { id: '1', name: 'Tomáš Novák', phone: '+420 777 123 456', points: 1240, tier: 'Gold', visits: 28, joined: '2025-03-15' },
    { id: '2', name: 'Marie Dvořáková', phone: '+420 603 987 654', points: 890, tier: 'Silver', visits: 15, joined: '2025-06-22' },
    { id: '3', name: 'Petr Svoboda', phone: '+420 732 456 789', points: 420, tier: 'Bronze', visits: 7, joined: '2025-09-10' },
    { id: '4', name: 'Klára Černá', phone: '+420 777 111 222', points: 2100, tier: 'Platinum', visits: 52, joined: '2024-11-01' },
  ];

  const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'];
  const tierColors: Record<string, string> = {
    Bronze: 'bg-amber-100 text-amber-700',
    Silver: 'bg-neutral-200 text-neutral-700',
    Gold: 'bg-yellow-100 text-yellow-700',
    Platinum: 'bg-purple-100 text-purple-700',
  };
</script>

<svelte:head><title>Membership — FULALA Admin</title></svelte:head>

<div class="max-w-5xl">
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Membership</h1>
      <p class="text-sm text-neutral-500 mt-1">Loyalty cards, points balance, visit history.</p>
    </div>
    <button class="btn-sm bg-fulala-red text-white">+ Add Member</button>
  </header>

  <!-- Tier overview -->
  <div class="grid gap-4 sm:grid-cols-4 mb-8">
    {#each tiers as tier}
      {@const count = members.filter((m) => m.tier === tier).length}
      <div class="rounded-xl border border-neutral-200 bg-white p-4 text-center">
        <span class="inline-flex px-3 py-1 rounded-full text-xs font-semibold {tierColors[tier]}">{tier}</span>
        <p class="text-2xl font-bold text-neutral-900 mt-2">{count}</p>
        <p class="text-xs text-neutral-500">members</p>
      </div>
    {/each}
  </div>

  <!-- Member list -->
  <h2 class="font-semibold text-neutral-900 mb-3">Members</h2>
  <div class="rounded-xl border border-neutral-200 bg-white overflow-hidden">
    <table class="w-full text-sm">
      <thead class="bg-neutral-50 text-neutral-500 text-xs uppercase">
        <tr>
          <th class="text-left px-4 py-2.5">Member</th>
          <th class="text-left px-4 py-2.5">Phone</th>
          <th class="text-center px-4 py-2.5">Tier</th>
          <th class="text-right px-4 py-2.5">Points</th>
          <th class="text-right px-4 py-2.5">Visits</th>
          <th class="text-left px-4 py-2.5">Joined</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-neutral-100">
        {#each members as m (m.id)}
          <tr class="hover:bg-neutral-50">
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div class="h-9 w-9 rounded-full bg-fulala-red/10 flex items-center justify-center text-fulala-red font-semibold text-sm">
                  {m.name[0]}
                </div>
                <span class="font-medium text-neutral-900">{m.name}</span>
              </div>
            </td>
            <td class="px-4 py-3 text-neutral-500">{m.phone}</td>
            <td class="px-4 py-3 text-center">
              <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold {tierColors[m.tier]}">{m.tier}</span>
            </td>
            <td class="px-4 py-3 text-right font-semibold text-neutral-900">{m.points.toLocaleString()}</td>
            <td class="px-4 py-3 text-right text-neutral-600">{m.visits}</td>
            <td class="px-4 py-3 text-neutral-500">{m.joined}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <!-- How it works -->
  <div class="mt-8 rounded-xl border border-dashed border-neutral-300 p-6">
    <h3 class="font-semibold text-neutral-900 mb-2">How membership works</h3>
    <ul class="text-sm text-neutral-600 space-y-1.5">
      <li>• <strong>1 point per 1 Kč</strong> spent — earned on any order type</li>
      <li>• <strong>Bronze</strong> (0–499) → <strong>Silver</strong> (500–999) → <strong>Gold</strong> (1000–1999) → <strong>Platinum</strong> (2000+)</li>
      <li>• Points redeemable for discounts or free items at defined thresholds</li>
      <li>• Member card via QR — scan at table to attach order to their account</li>
    </ul>
  </div>
</div>

<style>
  .btn-sm { padding: 0.5rem 0.85rem; font-size: 0.8125rem; font-weight: 500; border-radius: 0.5rem; cursor: pointer; border: none; }
</style>

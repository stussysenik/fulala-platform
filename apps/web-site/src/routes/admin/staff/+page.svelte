<script lang="ts">
  import { useQuery } from 'convex-svelte';
  import { api } from '$convex/_generated/api';

  // Staff accounts — reads the same adminUsers table the auth system uses.
  const staffQuery = useQuery(api.auth.listUsers, () => ({}));
  let staff = $derived(staffQuery.data ?? []);

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const shifts = ['Morning', 'Evening', 'Close'];

  // Placeholder schedule — would come from a shifts table once built.
  const schedule: Record<string, Record<string, string[]>> = {
    Mon: { Morning: ['Anna', 'Petr'], Evening: ['Karel'], Close: ['Anna'] },
    Tue: { Morning: ['Petr'], Evening: ['Anna', 'Karel'], Close: ['Petr'] },
    Wed: { Morning: ['Anna'], Evening: ['Petr'], Close: ['Karel'] },
    Thu: { Morning: ['Karel', 'Anna'], Evening: ['Petr'], Close: ['Anna'] },
    Fri: { Morning: ['Petr'], Evening: ['Anna', 'Karel'], Close: ['Petr', 'Anna'] },
    Sat: { Morning: ['Anna'], Evening: ['Karel'], Close: ['Petr'] },
    Sun: { Morning: ['Karel'], Evening: ['Anna'], Close: ['Karel'] },
  };

  let clockedIn = $state<Set<string>>(new Set());

  function toggleClock(name: string) {
    const next = new Set(clockedIn);
    if (next.has(name)) next.delete(name); else next.add(name);
    clockedIn = next;
  }
</script>

<svelte:head><title>Staff & Schedule — FULALA Admin</title></svelte:head>

<div class="max-w-6xl">
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Staff & Schedule</h1>
      <p class="text-sm text-neutral-500 mt-1">Who's working, who's clocked in, who does what.</p>
    </div>
  </header>

  <!-- Staff directory -->
  <div class="mb-8">
    <h2 class="font-semibold text-neutral-900 mb-3">Team</h2>
    {#if staff.length === 0}
      <div class="rounded-xl border border-dashed border-neutral-300 p-6 text-center">
        <p class="text-neutral-500 text-sm">No staff accounts yet. Add them in Convex dashboard.</p>
      </div>
    {:else}
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {#each staff as s (s.id)}
          <div class="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4">
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-full bg-fulala-red/10 flex items-center justify-center text-fulala-red font-semibold">
                {s.name?.[0]?.toUpperCase() ?? '?'}
              </div>
              <div>
                <p class="font-medium text-neutral-900">{s.name}</p>
                <p class="text-xs text-neutral-500 capitalize">{s.role} · {s.email}</p>
              </div>
            </div>
            <button
              class="btn-sm"
              class:bg-green-50={clockedIn.has(s.name)}
              class:text-green-700={clockedIn.has(s.name)}
              class:border-green-200={clockedIn.has(s.name)}
              on:click={() => toggleClock(s.name)}
            >
              {clockedIn.has(s.name) ? '● Clocked in' : 'Clock in'}
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- Weekly schedule -->
  <h2 class="font-semibold text-neutral-900 mb-3">Weekly Schedule</h2>
  <div class="rounded-xl border border-neutral-200 bg-white overflow-x-auto">
    <table class="w-full text-sm min-w-[700px]">
      <thead class="bg-neutral-50 text-neutral-500 text-xs uppercase">
        <tr>
          <th class="text-left px-4 py-2.5">Shift</th>
          {#each days as d}
            <th class="text-center px-3 py-2.5">{d}</th>
          {/each}
        </tr>
      </thead>
      <tbody class="divide-y divide-neutral-100">
        {#each shifts as shift}
          <tr>
            <td class="px-4 py-3 font-medium text-neutral-700">{shift}</td>
            {#each days as d}
              <td class="px-3 py-3 text-center">
                <div class="flex flex-wrap gap-1 justify-center">
                  {#if schedule[d]?.[shift]?.length}
                    {#each schedule[d][shift] as name}
                      <span class="inline-flex px-2 py-0.5 rounded-full bg-neutral-100 text-xs text-neutral-700">{name}</span>
                    {/each}
                  {:else}
                    <span class="text-neutral-300 text-xs">—</span>
                  {/if}
                </div>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <!-- Salary / hours tracker -->
  <div class="mt-8 grid gap-4 sm:grid-cols-3">
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Hours This Week</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">—</p>
      <p class="text-xs text-neutral-400 mt-1">Connect a time-tracking table to populate</p>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Est. Payroll</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">—</p>
      <p class="text-xs text-neutral-400 mt-1">Hours × rate per role</p>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Clocked In Now</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">{clockedIn.size}</p>
      <p class="text-xs text-neutral-400 mt-1">Staff currently on shift</p>
    </div>
  </div>
</div>

<style>
  .btn-sm { padding: 0.4rem 0.8rem; font-size: 0.8125rem; border-radius: 0.5rem; cursor: pointer; border: 1px solid #e5e5e5; background: #fff; transition: all 0.15s; }
  .btn-sm:hover { background: #f5f5f5; }
</style>

<script lang="ts">
	// Monthly costs — recurring + one-time, categorized, with burn tracking.
	const categories = [
		{ id: 'rent', label: 'Rent & utilities', budget: 45000, spent: 43200, color: 'bg-blue-500' },
		{ id: 'staff', label: 'Staff & payroll', budget: 120000, spent: 118500, color: 'bg-green-500' },
		{ id: 'supplies', label: 'Supplies & ingredients', budget: 80000, spent: 85400, color: 'bg-amber-500' },
		{ id: 'marketing', label: 'Marketing', budget: 15000, spent: 11200, color: 'bg-purple-500' },
		{ id: 'equipment', label: 'Equipment & maintenance', budget: 10000, spent: 7800, color: 'bg-neutral-500' },
		{ id: 'other', label: 'Other', budget: 8000, spent: 5200, color: 'bg-pink-500' },
	];

	const recentBills = [
		{ id: '1', label: 'Flour order — Sokolovská mill', amount: 4200, date: '2026-08-12', cat: 'supplies' },
		{ id: '2', label: 'Gas bill', amount: 8900, date: '2026-08-10', cat: 'rent' },
		{ id: '3', label: 'Instagram ads', amount: 3500, date: '2026-08-08', cat: 'marketing' },
		{ id: '4', label: 'Dishwasher repair', amount: 2800, date: '2026-08-05', cat: 'equipment' },
		{ id: '5', label: 'Staff payroll — week 31', amount: 28400, date: '2026-08-01', cat: 'staff' },
	];

	$: totalBudget = categories.reduce((s, c) => s + c.budget, 0);
	$: totalSpent = categories.reduce((s, c) => s + c.spent, 0);
	$: pctSpent = Math.round((totalSpent / totalBudget) * 100);

	function fmt(n: number) { return n.toLocaleString('cs-CZ') + ' Kč'; }
</script>

<svelte:head><title>Monthly Costs — FULALA Admin</title></svelte:head>

<div class="max-w-5xl">
	<header class="mb-6">
		<h1 class="text-2xl font-bold text-neutral-900">Monthly Costs</h1>
		<p class="text-sm text-neutral-500 mt-1">August 2026 — {fmt(totalSpent)} of {fmt(totalBudget)} ({pctSpent}%)</p>
	</header>

	<!-- Burn bar -->
	<div class="mb-8">
		<div class="h-3 rounded-full bg-neutral-100 overflow-hidden flex">
			{#each categories as c}
				<div class="{c.color} h-full" style="width: {(c.spent / totalBudget) * 100}%" title="{c.label}: {fmt(c.spent)}"></div>
			{/each}
		</div>
		<div class="flex gap-4 mt-2 flex-wrap">
			{#each categories as c}
				<span class="inline-flex items-center gap-1.5 text-xs text-neutral-600">
					<span class="h-2.5 w-2.5 rounded-full {c.color}"></span>{c.label}
				</span>
			{/each}
		</div>
	</div>

	<!-- Category cards -->
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
		{#each categories as c}
			<div class="rounded-xl border border-neutral-200 bg-white p-4">
				<div class="flex items-center justify-between mb-2">
					<span class="font-medium text-neutral-900 text-sm">{c.label}</span>
					<span class="text-xs font-medium px-2 py-0.5 rounded-full {c.spent > c.budget ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}">
						{Math.round((c.spent / c.budget) * 100)}%
					</span>
				</div>
				<p class="text-lg font-bold text-neutral-900">{fmt(c.spent)}</p>
				<p class="text-xs text-neutral-400">of {fmt(c.budget)} budget</p>
				<div class="mt-2 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
					<div class="{c.color} h-full rounded-full" style="width: {Math.min(100, (c.spent / c.budget) * 100)}%"></div>
				</div>
			</div>
		{/each}
	</div>

	<!-- Recent bills -->
	<h2 class="font-semibold text-neutral-900 mb-3">Recent Bills</h2>
	<div class="rounded-xl border border-neutral-200 bg-white overflow-hidden">
		<table class="w-full text-sm">
			<thead class="bg-neutral-50 text-neutral-500 text-xs uppercase">
				<tr>
					<th class="text-left px-4 py-2.5">Bill</th>
					<th class="text-left px-4 py-2.5">Date</th>
					<th class="text-right px-4 py-2.5">Amount</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-neutral-100">
				{#each recentBills as b}
					<tr class="hover:bg-neutral-50">
						<td class="px-4 py-2.5 text-neutral-900">{b.label}</td>
						<td class="px-4 py-2.5 text-neutral-500">{b.date}</td>
						<td class="px-4 py-2.5 text-right font-medium text-neutral-900">{fmt(b.amount)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

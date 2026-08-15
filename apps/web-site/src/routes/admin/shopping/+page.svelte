<script lang="ts">
	// Shopping lists — procurement for the restaurant, tied to stock and prep.
	const lists = [
		{
			id: '1',
			name: 'Weekly produce',
			due: '2026-08-15',
			items: [
				{ name: 'Napa cabbage', qty: '5 kg', done: true },
				{ name: 'Spring onions', qty: '2 kg', done: true },
				{ name: 'Fresh ginger', qty: '500 g', done: false },
				{ name: 'Garlic', qty: '1 kg', done: false },
			],
		},
		{
			id: '2',
			name: 'Dry goods restock',
			due: '2026-08-18',
			items: [
				{ name: 'Wheat flour', qty: '25 kg', done: false },
				{ name: 'Rice noodles', qty: '10 kg', done: false },
				{ name: 'Sesame oil', qty: '2 L', done: false },
				{ name: 'Soy sauce', qty: '5 L', done: true },
			],
		},
		{
			id: '3',
			name: 'Proteins',
			due: '2026-08-14',
			items: [
				{ name: 'Pork shoulder', qty: '8 kg', done: true },
				{ name: 'Chicken thighs', qty: '5 kg', done: false },
				{ name: 'Shrimp (21/25)', qty: '3 kg', done: false },
			],
		},
	];

	function progress(items: { done: boolean }[]) {
		const done = items.filter((i) => i.done).length;
		return Math.round((done / items.length) * 100);
	}
</script>

<svelte:head><title>Shopping Lists — FULALA Admin</title></svelte:head>

<div class="max-w-4xl">
	<header class="mb-6 flex items-end justify-between">
		<div>
			<h1 class="text-2xl font-bold text-neutral-900">Shopping Lists</h1>
			<p class="text-sm text-neutral-500 mt-1">What to buy, when, how much.</p>
		</div>
		<button class="btn-sm bg-fulala-red text-white">+ New list</button>
	</header>

	<div class="grid gap-5 lg:grid-cols-2">
		{#each lists as list (list.id)}
			<div class="rounded-xl border border-neutral-200 bg-white p-5">
				<div class="flex items-center justify-between mb-3">
					<h2 class="font-semibold text-neutral-900">{list.name}</h2>
					<span class="text-xs text-neutral-500">Due {list.due}</span>
				</div>

				<div class="h-1.5 rounded-full bg-neutral-100 mb-3 overflow-hidden">
					<div class="h-full rounded-full bg-green-500" style="width: {progress(list.items)}%"></div>
				</div>

				<ul class="space-y-1.5">
					{#each list.items as item}
						<li class="flex items-center gap-3 text-sm">
							<span class="h-4 w-4 rounded border flex items-center justify-center {item.done ? 'bg-green-500 border-green-500' : 'border-neutral-300'}">
								{#if item.done}<span class="text-white text-xs">✓</span>{/if}
							</span>
							<span class="{item.done ? 'text-neutral-400 line-through' : 'text-neutral-900'}">{item.name}</span>
							<span class="ml-auto text-xs text-neutral-500">{item.qty}</span>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
</div>

<style>
	.btn-sm { padding: 0.5rem 0.85rem; font-size: 0.8125rem; font-weight: 500; border-radius: 0.5rem; cursor: pointer; border: none; }
</style>

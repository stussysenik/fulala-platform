<script lang="ts">
	// Quests — staff tasks, challenges, achievements. Gamifies the routine:
	// daily prep checks, upsell targets, cleanliness streaks, training modules.
	const quests = [
		{
			id: '1',
			title: 'Perfect prep check',
			desc: 'Complete the opening prep checklist before 11:00 for 5 days straight.',
			reward: '150 pts',
			progress: 3,
			total: 5,
			category: 'daily',
			color: 'bg-green-500',
		},
		{
			id: '2',
			title: 'Upsell master',
			desc: 'Get 20 guests to add a drink or side this week.',
			reward: '300 pts',
			progress: 14,
			total: 20,
			category: 'weekly',
			color: 'bg-blue-500',
		},
		{
			id: '3',
			title: 'Cleanliness streak',
			desc: 'Pass 3 health & safety walk-throughs with zero issues.',
			reward: '500 pts',
			progress: 1,
			total: 3,
			category: 'quality',
			color: 'bg-purple-500',
		},
		{
			id: '4',
			title: 'Menu certification',
			desc: 'Taste and describe every dish on the current menu.',
			reward: '400 pts',
			progress: 18,
			total: 28,
			category: 'training',
			color: 'bg-amber-500',
		},
		{
			id: '5',
			title: 'Speed target',
			desc: 'Average order-to-serve under 12 minutes for a full shift.',
			reward: '250 pts',
			progress: 0,
			total: 1,
			category: 'daily',
			color: 'bg-red-500',
		},
	];

	const categories = ['all', 'daily', 'weekly', 'quality', 'training'];
	let active = $state('all');
	let visible = $derived(active === 'all' ? quests : quests.filter((q) => q.category === active));
</script>

<svelte:head><title>Quests — FULALA Admin</title></svelte:head>

<div class="max-w-4xl">
	<header class="mb-6">
		<h1 class="text-2xl font-bold text-neutral-900">Quests</h1>
		<p class="text-sm text-neutral-500 mt-1">Staff tasks, challenges, achievements.</p>
	</header>

	<!-- Category filter -->
	<div class="flex gap-2 mb-6">
		{#each categories as c}
			<button
				class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
				class:bg-neutral-900={active === c}
				class:text-white={active === c}
				class:bg-neutral-100={active !== c}
				class:text-neutral-600={active !== c}
				on:click={() => active = c}
			>{c}</button>
		{/each}
	</div>

	<div class="grid gap-4 sm:grid-cols-2">
		{#each visible as q (q.id)}
			<div class="rounded-xl border border-neutral-200 bg-white p-5">
				<div class="flex items-start justify-between mb-2">
					<span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold text-white {q.color}">{q.category}</span>
					<span class="text-sm font-semibold text-fulala-red">{q.reward}</span>
				</div>
				<h3 class="font-semibold text-neutral-900 mb-1">{q.title}</h3>
				<p class="text-xs text-neutral-500 mb-3">{q.desc}</p>
				<div class="flex items-center gap-3">
					<div class="flex-1 h-2 rounded-full bg-neutral-100 overflow-hidden">
						<div class="h-full rounded-full {q.color}" style="width: {(q.progress / q.total) * 100}%"></div>
					</div>
					<span class="text-xs text-neutral-500 tabular-nums">{q.progress}/{q.total}</span>
				</div>
			</div>
		{/each}
	</div>
</div>

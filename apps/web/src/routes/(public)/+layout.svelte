<script lang="ts">
	import Navigation from '$lib/components/Navigation.svelte';
	import IdleHelper from '$lib/components/IdleHelper.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';

	let { children } = $props();
	let mounted = $state(false);

	onMount(() => {
		mounted = true;
	});
</script>

<div class="min-h-screen flex flex-col">
	<Navigation />

	<main class="flex-1">
		{#key $page?.url?.pathname}
			<div class="page-transition">
				{@render children()}
			</div>
		{/key}
	</main>

	<footer class="relative z-10 border-t-2 border-solid border-fulala-red bg-tiger-orange/40 py-5 px-6">
		<nav aria-label="Footer navigation" class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
			<a href="/menu" class="hover:text-fulala-red transition-colors">Menu</a>
			<a href="/reservations" class="hover:text-fulala-red transition-colors">Reservations</a>
			<a href="/story" class="hover:text-fulala-red transition-colors">Our Story</a>
			<a href="/contact" class="hover:text-fulala-red transition-colors">Contact</a>
		</nav>
		<p class="text-center text-xs opacity-50 mt-2">&copy; {new Date().getFullYear()} FULALA</p>
	</footer>

	<!-- Idle helper tooltip -->
	{#if mounted}
		<IdleHelper />
	{/if}
</div>

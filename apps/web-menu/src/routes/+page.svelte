<script lang="ts">
	import { page } from '$app/stores';
	import { lang, t, locale } from '$lib/i18n/store';
	import type { StaticMenuItem, StaticCategory } from '$lib/data/menu';

	// SSG: data comes from +page.ts load(), prerendered at build time.
	export let data: {
		categories: (StaticCategory & { items: StaticMenuItem[] })[];
		totalItems: number;
	};

	const schedule = { weekNumber: 32, startDate: '2026-08-04', endDate: '2026-08-10', year: 2026 };

	function formatWeekDate(sched: any, currentLang: string): string {
		const s = new Date(sched.startDate);
		const e = new Date(sched.endDate);
		return currentLang === 'cs'
			? `${s.getDate()}.–${e.getDate()}. ${s.toLocaleString('cs-CZ', { month: 'long' })} ${sched.year}`
			: `${s.toLocaleString('en-US', { month: 'short' })} ${s.getDate()}–${e.getDate()}, ${sched.year}`;
	}

	$: tabTitle = `FULALA.CZ · ${$t.schedulePrefix} #${schedule.weekNumber} · ${formatWeekDate(schedule, $lang)}`;
</script>

<svelte:head>
	<title>{tabTitle}</title>
	<meta name="description" content="Fulala — čerstvé nudle, parní knedlíčky a čínská specialita v Praze. Fresh noodles, dumplings & Chinese cuisine in Prague." />
</svelte:head>

<article class="menu-page">
	<!-- ── Hero ──────────────────────────────────────────────────────── -->
	<header class="hero">
		<h1 class="hero-title">FULALA</h1>
		<p class="hero-subtitle">{$t.subtitle}</p>
		<p class="hero-week">
			{$t.schedulePrefix} #{schedule.weekNumber} · {formatWeekDate(schedule, $lang)}
		</p>
	</header>

	<!-- ── Menu sections ─────────────────────────────────────────────── -->
	<div class="menu-sections">
		{#each data.categories as category (category._id)}
			<section class="menu-section" id={category.name}>
				<h2 class="section-title">
					<span class="section-title-local">{category.displayNameLocal}</span>
					{#if category.subtitle}
						<span class="section-subtitle">{category.subtitle}</span>
					{/if}
				</h2>
				<ul class="item-list">
					{#each category.items as item (item._id)}
						<li class="item-row" class:unavailable={!item.isAvailable}>
							<div class="item-main">
								<div class="item-header">
									<span class="item-name">
										{$lang === 'cs' ? item.nameLocal : item.name}
										{#if item.signatureEmoji}<span class="item-emoji">{item.signatureEmoji}</span>{/if}
									</span>
									<span class="item-price">{item.price},– Kč</span>
								</div>
								{#if item.nameChinese}
									<span class="item-name-zh">{item.nameChinese}</span>
								{/if}
								<p class="item-desc">
									{$lang === 'cs' ? item.descriptionLocal : item.description}
								</p>
								{#if item.portionGrams || item.dietaryTags?.length}
									<div class="item-meta">
										{#if item.portionGrams}
											<span class="item-weight">{item.portionGrams} g</span>
										{/if}
										{#if item.dietaryTags?.length}
											<span class="item-dietary">
												{#each item.dietaryTags as tag}
													<span class="dietary-pill">{tag}</span>
												{/each}
											</span>
										{/if}
									</div>
								{/if}
							</div>
							{#if item.allergenCodes?.length}
								<div class="item-allergens">
									{#each item.allergenCodes as code}
										<span class="allergen-dot" title="Alergen {code}">{code}</span>
									{/each}
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>

	<!-- ── Allergen legend ───────────────────────────────────────────── -->
	<section class="allergen-section">
		<h2 class="footer-title">{$t.allergens}</h2>
		<p class="footer-note">{$t.allergensSubtitle}</p>
		<div class="allergen-grid">
			<div class="allergen-item"><span class="allergen-num">1</span> Obiloviny s lepkem</div>
			<div class="allergen-item"><span class="allergen-num">2</span> Korýši</div>
			<div class="allergen-item"><span class="allergen-num">3</span> Vejce</div>
			<div class="allergen-item"><span class="allergen-num">4</span> Ryby</div>
			<div class="allergen-item"><span class="allergen-num">5</span> Arašídy</div>
			<div class="allergen-item"><span class="allergen-num">6</span> Sója</div>
			<div class="allergen-item"><span class="allergen-num">7</span> Mléko</div>
			<div class="allergen-item"><span class="allergen-num">8</span> Skořápkové plody</div>
			<div class="allergen-item"><span class="allergen-num">9</span> Celer</div>
			<div class="allergen-item"><span class="allergen-num">10</span> Hořčice</div>
			<div class="allergen-item"><span class="allergen-num">11</span> Sezam</div>
			<div class="allergen-item"><span class="allergen-num">12</span> Oxid siřičitý</div>
			<div class="allergen-item"><span class="allergen-num">13</span> Vlčí bob</div>
			<div class="allergen-item"><span class="allergen-num">14</span> Měkkýši</div>
		</div>
	</section>

	<!-- ── Footer info ───────────────────────────────────────────────── -->
	<footer class="page-footer">
		<p class="footer-note">{$t.pricesNote}</p>
		<p class="footer-brand">© {schedule.year} FULALA.CZ</p>
	</footer>
</article>

<style>
	/* ───────────────────────────────────────────────────────────────────
	   Typography & spacing system.
	   Line-heights are tuned so text never breaks awkwardly — body text
	   gets generous leading (1.6), headings tighter (1.1-1.2). All sizes
	       use rem so the whole page scales with the user's root font-size.
	   ─────────────────────────────────────────────────────────────────── */
	.menu-page {
		max-width: 42rem;
		margin: 0 auto;
		padding: 3rem 1.5rem 5rem;
		font-family: var(--font-body, 'Inter Variable', system-ui, sans-serif);
		color: var(--color-text, #1a1a1a);
		line-height: 1.6;
		/* Optimal measure: 60-75 characters per line for readability */
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		text-rendering: optimizeLegibility;
	}

	/* ── Hero ───────────────────────────────────────────────────────── */
	.hero {
		text-align: center;
		padding-bottom: 2.5rem;
		margin-bottom: 2rem;
		border-bottom: 2px solid var(--color-text, #1a1a1a);
	}

	.hero-title {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: clamp(2.5rem, 8vw, 4rem);
		font-weight: 700;
		letter-spacing: 0.15em;
		line-height: 1.1;
		margin: 0 0 0.25rem;
		color: var(--color-text, #1a1a1a);
	}

	.hero-subtitle {
		font-size: 0.875rem;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--color-text-muted, #666);
		margin: 0 0 0.5rem;
		line-height: 1.4;
	}

	.hero-week {
		font-size: 0.8125rem;
		color: var(--color-text-muted, #666);
		margin: 0;
		letter-spacing: 0.04em;
	}

	/* ── Menu sections ──────────────────────────────────────────────── */
	.menu-sections {
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
	}

	.menu-section {
		scroll-margin-top: 2rem;
	}

	.section-title {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: 1.5rem;
		font-weight: 600;
		line-height: 1.2;
		margin: 0 0 0.25rem;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}

	.section-title-local {
		display: block;
	}

	.section-subtitle {
		display: block;
		font-family: var(--font-body, 'Inter Variable', system-ui, sans-serif);
		font-size: 0.75rem;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--color-text-muted, #888);
		margin-top: 0.125rem;
	}

	/* ── Item list ──────────────────────────────────────────────────── */
	.item-list {
		list-style: none;
		padding: 0;
		margin: 0.75rem 0 0;
		display: flex;
		flex-direction: column;
	}

	.item-row {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		padding: 0.625rem 0;
		border-bottom: 1px solid var(--color-border, #f0f0f0);
		transition: opacity 0.15s ease;
	}

	.item-row:last-child {
		border-bottom: none;
	}

	.item-row.unavailable {
		opacity: 0.45;
	}

	.item-main {
		flex: 1;
		min-width: 0;
	}

	.item-header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		line-height: 1.3;
	}

	.item-name {
		font-weight: 600;
		font-size: 0.9375rem;
		color: var(--color-text, #1a1a1a);
	}

	.item-emoji {
		margin-left: 0.25rem;
		font-size: 0.85em;
	}

	.item-price {
		font-weight: 600;
		font-size: 0.9375rem;
		color: var(--color-text, #1a1a1a);
		white-space: nowrap;
		flex-shrink: 0;
		font-variant-numeric: tabular-nums;
	}

	.item-name-zh {
		display: block;
		font-size: 0.8125rem;
		color: var(--color-text-muted, #888);
		line-height: 1.3;
	}

	.item-desc {
		font-size: 0.8125rem;
		color: var(--color-text-muted, #777);
		margin: 0.2rem 0 0;
		line-height: 1.5;
		/* Prevent awkward orphans: let descriptions breathe */
		max-width: 55ch;
	}

	.item-meta {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.25rem;
		flex-wrap: wrap;
	}

	.item-weight {
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--color-text-muted, #999);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.item-dietary {
		display: flex;
		gap: 0.25rem;
		flex-wrap: wrap;
	}

	.dietary-pill {
		font-size: 0.625rem;
		font-weight: 500;
		padding: 1px 6px;
		border-radius: 6px;
		background: var(--color-surface, #f5f5f3);
		color: var(--color-text-muted, #777);
		text-transform: lowercase;
		letter-spacing: 0.02em;
		white-space: nowrap;
	}

	/* ── Allergens ──────────────────────────────────────────────────── */
	.item-allergens {
		display: flex;
		gap: 0.1875rem;
		flex-shrink: 0;
		align-self: flex-start;
		padding-top: 0.125rem;
	}

	.allergen-dot {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 50%;
		border: 1.5px solid var(--color-accent, #c41e3a);
		font-size: 0.625rem;
		font-weight: 600;
		color: var(--color-accent, #c41e3a);
		font-variant-numeric: tabular-nums;
	}

	/* ── Allergen legend ────────────────────────────────────────────── */
	.allergen-section {
		margin-top: 3rem;
		padding-top: 2rem;
		border-top: 2px solid var(--color-text, #1a1a1a);
	}

	.footer-title {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: 1.25rem;
		font-weight: 600;
		margin: 0 0 0.25rem;
	}

	.footer-note {
		font-size: 0.75rem;
		color: var(--color-text-muted, #888);
		margin: 0;
	}

	.allergen-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 0.5rem;
		margin-top: 1rem;
	}

	.allergen-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--color-text, #333);
	}

	.allergen-num {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 1.5px solid var(--color-accent, #c41e3a);
		font-size: 0.625rem;
		font-weight: 700;
		color: var(--color-accent, #c41e3a);
		flex-shrink: 0;
	}

	/* ── Footer ─────────────────────────────────────────────────────── */
	.page-footer {
		margin-top: 2.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--color-border, #e5e5e5);
		text-align: center;
	}

	.footer-brand {
		font-size: 0.75rem;
		color: var(--color-text-muted, #999);
		letter-spacing: 0.05em;
	}

	/* ── Responsive ─────────────────────────────────────────────────── */
	@media (max-width: 480px) {
		.menu-page {
			padding: 2rem 1rem 3rem;
		}

		.item-header {
			flex-direction: column;
			gap: 0.125rem;
		}

		.item-price {
			align-self: flex-start;
		}

		.allergen-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}
</style>

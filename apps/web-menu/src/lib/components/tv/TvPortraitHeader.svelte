<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { t, lang } from '$lib/i18n/store';

	export let currentTime: string = '';
	/** Holiday decor: extra emoji after the brand while a holiday is enabled. */
	export let holidayEmoji: string = '';

	const schedule = browser ? useQuery(api.settings.getMenuSchedule, {}) : null;

	import type { Lang } from '$lib/i18n/translations';

	// Date range in the active signage language: "10.–16. června" (cs) vs
	// "Jun 10–16" (en) / "6月10日–16日" (zh).
	function formatDateRange(start: string, end: string, l: Lang): string {
		const s = new Date(start);
		const e = new Date(end);
		if (l === 'cs') {
			const month = s.toLocaleString('cs-CZ', { month: 'long' });
			return `${s.getDate()}.–${e.getDate()}. ${month}`;
		}
		if (l === 'zh') {
			return `${s.getMonth() + 1}月${s.getDate()}日–${e.getDate()}日`;
		}
		const month = s.toLocaleString('en-US', { month: 'short' });
		return `${month} ${s.getDate()}–${e.getDate()}`;
	}
</script>

<header class="tv-header">
	<div class="tv-header-top">
		<div class="tv-brand">
			<h1 class="tv-brand-name">
				FULALA.CZ <span class="tv-tiger">🐯</span>{#if holidayEmoji}
					<span class="tv-holiday-emoji">{holidayEmoji}</span>{/if}
			</h1>
		</div>
		{#if currentTime}
			<time class="tv-clock">{currentTime}</time>
		{/if}
	</div>
	{#if $schedule}
		<div class="tv-schedule">
			<span class="tv-schedule-week">{$t.tvScheduleWeek} #{$schedule.weekNumber}</span>
			<span class="tv-schedule-sep">·</span>
			<span class="tv-schedule-period">{$schedule.monthLabel} {$schedule.year}</span>
			{#if $schedule.startDate && $schedule.endDate}
				<span class="tv-schedule-sep">·</span>
				<span class="tv-schedule-dates">{formatDateRange($schedule.startDate, $schedule.endDate, $lang)}</span>
			{/if}
		</div>
	{/if}
</header>

<style>
	.tv-header {
		flex-shrink: 0;
		padding-bottom: 20px;
		border-bottom: 4px solid var(--color-accent, #E83636);
		margin-bottom: 28px;
	}

	.tv-header-top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}

	.tv-brand-name {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: var(--tv-header-brand-size, 48px);
		font-weight: 700;
		letter-spacing: 0.04em;
		line-height: 1;
		color: var(--color-text, #2C2C2C);
	}

	.tv-tiger {
		color: #E88636;
	}

	.tv-clock {
		font-family: var(--font-price, 'DM Mono', monospace);
		font-size: var(--tv-clock-size, 32px);
		font-weight: 500;
		color: var(--color-text-muted, #6B6B6B);
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}

	.tv-schedule {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 12px;
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: var(--tv-schedule-size, 24px);
		color: var(--color-text-muted, #6B6B6B);
		flex-wrap: wrap;
	}

	.tv-schedule-week {
		font-weight: 600;
		color: var(--color-text, #2C2C2C);
	}

	.tv-schedule-sep {
		opacity: 0.4;
	}

	.tv-schedule-dates {
		font-variant-numeric: tabular-nums;
	}
</style>

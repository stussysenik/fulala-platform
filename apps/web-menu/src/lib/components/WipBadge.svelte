<!--
  WipBadge — a small "work in progress" marker.

  Used to flag surfaces/features that are wired but not yet fully proven, so the
  owner can tell at a glance what is production-ready vs still settling. Per the
  build rule: anything not fully together ships behind one of these.
-->
<script lang="ts">
	export let label = 'WIP';
	export let title = 'Work in progress — wired but still being verified';
	/** 'solid' for a strong callout, 'soft' for an inline hint. */
	export let variant: 'solid' | 'soft' = 'soft';
</script>

<span class="wip {variant}" {title} aria-label={title}>
	<span class="dot" aria-hidden="true"></span>
	{label}
</span>

<style>
	.wip {
		display: inline-flex;
		align-items: center;
		gap: 0.35em;
		font-size: 0.65rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 2px 8px;
		border-radius: 999px;
		white-space: nowrap;
		line-height: 1.4;
	}
	.wip.soft {
		color: #b45309;
		background: rgba(245, 158, 11, 0.14);
		border: 1px solid rgba(245, 158, 11, 0.35);
	}
	.wip.solid {
		color: #fff;
		background: #d97706;
		border: 1px solid #b45309;
	}
	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: currentColor;
		animation: wip-pulse 1.6s ease-in-out infinite;
	}
	@keyframes wip-pulse {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 1;
		}
	}
</style>

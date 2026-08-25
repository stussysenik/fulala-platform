<script lang="ts">
	import type { SeasonDecor as DecorKind } from '@fulala/domain';

	/** Which referenced accent set to render. 'none' renders nothing. */
	export let decor: DecorKind = 'none';
</script>

<!-- Seasonal decorative accent — one shared decor slot, not per-season CSS.
     aria-hidden, pointer-events:none: purely decorative, never interactive. -->
{#if decor === 'valentine'}
	<div class="season-decor season-decor-valentine" aria-hidden="true">
		<div class="sd-heart sd-heart-1">♥</div>
		<div class="sd-heart sd-heart-2">♥</div>
		<div class="sd-heart sd-heart-3">♥</div>
	</div>
{:else if decor === 'christmas'}
	<div class="season-decor season-decor-christmas" aria-hidden="true">
		<div class="sd-snow sd-snow-1">❄</div>
		<div class="sd-snow sd-snow-2">❄</div>
		<div class="sd-snow sd-snow-3">❄</div>
	</div>
{:else if decor === 'easter'}
	<div class="season-decor season-decor-easter" aria-hidden="true">
		<div class="sd-egg sd-egg-1">🥚</div>
		<div class="sd-egg sd-egg-2">🐣</div>
	</div>
{:else if decor === 'mid-autumn'}
	<div class="season-decor season-decor-mid-autumn" aria-hidden="true">
		<div class="sd-moon">🥮</div>
		<div class="sd-lantern">🏮</div>
	</div>
{/if}

<style>
	.season-decor {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		overflow: hidden;
	}

	/* Valentine: soft hearts drifting in the corners, low opacity. */
	.sd-heart {
		position: absolute;
		font-size: 64px;
		opacity: 0.08;
		color: var(--color-accent, #E8527E);
	}
	.sd-heart-1 { top: 8%; left: 5%; transform: rotate(-15deg); }
	.sd-heart-2 { top: 45%; right: 8%; transform: rotate(20deg); font-size: 48px; }
	.sd-heart-3 { bottom: 12%; left: 15%; transform: rotate(10deg); font-size: 56px; }

	/* Christmas: snowflakes top corners. */
	.sd-snow {
		position: absolute;
		font-size: 40px;
		opacity: 0.1;
		color: #4a90d9;
	}
	.sd-snow-1 { top: 5%; right: 10%; }
	.sd-snow-2 { top: 15%; left: 8%; font-size: 32px; }
	.sd-snow-3 { bottom: 20%; right: 20%; font-size: 36px; }

	/* Easter: eggs bottom corners. */
	.sd-egg {
		position: absolute;
		font-size: 44px;
		opacity: 0.1;
	}
	.sd-egg-1 { bottom: 10%; left: 12%; }
	.sd-egg-2 { bottom: 18%; right: 10%; }

	/* Mid-Autumn: moon + lantern. */
	.sd-moon {
		position: absolute;
		top: 6%;
		right: 8%;
		font-size: 52px;
		opacity: 0.1;
	}
	.sd-lantern {
		position: absolute;
		bottom: 14%;
		left: 10%;
		font-size: 48px;
		opacity: 0.1;
	}
</style>

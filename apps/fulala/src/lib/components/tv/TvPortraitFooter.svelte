<script lang="ts">
	// Footer prices note — rendered in the active signage language ($lang).
	import { t } from '$lib/i18n/store';
</script>

<footer class="tv-footer">
	<p class="tv-footer-note">{$t.tvFooterPrices}</p>
</footer>

<style>
	.tv-footer {
		flex-shrink: 0;
		padding-top: 16px;
		border-top: 2px solid var(--color-border, #E8E8E4);
		margin-top: auto;
		text-align: center;
	}

	.tv-footer-note {
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: var(--tv-footer-size, 24px);
		color: var(--color-text-muted, #6B6B6B);
		line-height: 1.4;
	}
</style>

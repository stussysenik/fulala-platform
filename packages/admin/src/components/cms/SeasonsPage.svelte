<script lang="ts">
	/**
	 * Seasons admin — list, create/edit, assign, preview, archive.
	 *
	 * A season is a time-bounded variant a screen can show instead of its
	 * proceeding composition. It can override content (a different section
	 * config per slug), skin (palette + greeting + decor), or both.
	 *
	 * Writes are MANAGER_PLUS (useAdminMutation attaches the session token).
	 * The content override for each slug is validated by validateSectionConfig
	 * on save — truth at the boundary, the same rail as drafts.
	 */
	import { useQuery, useAdminMutation } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { t } from '../../i18n/store';
	import {
		DEFAULT_SECTION_CONFIGS,
		seasonStatus,
		type DisplaySectionConfig,
		type Season,
		type SeasonDecor,
		type SeasonStatus,
	} from '@fulala/domain';

	// --- Server state --------------------------------------------------------
	const catalogQuery = useQuery(api.seasons.getSeasons, {});
	const screensQuery = useQuery(api.screenRegistry.getScreens, {});

	const upsertMutation = useAdminMutation(api.seasons.upsertSeason);
	const archiveMutation = useAdminMutation(api.seasons.archiveSeason);
	const assignMutation = useAdminMutation(api.seasons.assignSeason);

	// Published configs (for content override: copy a slug's proceeding
	// composition into the season as a starting point).
	const allConfigsQuery = useQuery(api.displaySections.getAllConfigs, {});
	const assignmentsQuery = useQuery(api.seasons.getAssignments, {});

	// --- Derived -------------------------------------------------------------
	let catalog = $derived(($catalogQuery ?? {}) as Record<string, Season>);
	let seasons = $derived(Object.values(catalog).toSorted((a, b) => b.createdAt - a.createdAt));
	let screens = $derived(($screensQuery ?? []) as Array<{ slug: string; title: string; isTvScreen: boolean; archived: boolean }>);
	let activeScreens = $derived(screens.filter((s) => !s.archived && s.isTvScreen));
	let publishedMap = $derived(
		(($allConfigsQuery as { published?: Record<string, DisplaySectionConfig> } | undefined)?.published) ?? {}
	);
	let assignments = $derived(
		(($assignmentsQuery as Record<string, string | "global" | null> | undefined) ?? {}) as Record<
			string,
			string | "global" | null
		>
	);

	/** Is `seasonId` currently assigned to `slug` (directly, or via a global assignment)? */
	function isAssigned(slug: string, seasonId: string): boolean {
		const a = assignments[slug];
		return a === seasonId || a === "global";
	}

	// --- Content override ----------------------------------------------------
	function copyPublishedAsOverride(season: Season, slug: string) {
		const published = publishedMap[slug] ?? DEFAULT_SECTION_CONFIGS[slug];
		if (!published) return;
		const content = { ...(season.content ?? {}), [slug]: structuredClone(published) };
		upsertMutation({ season: { ...season, content } });
	}

	function removeOverride(season: Season, slug: string) {
		const content = { ...(season.content ?? {}) };
		delete content[slug];
		upsertMutation({ season: { ...season, content } });
	}

	// Holiday-key options (mirrors holidays.ts; kept local so the admin doesn't
	// import the whole domain holiday table for four fixed keys).
	const HOLIDAY_KEYS = [
		{ value: 'valentyn', label: "Valentine's Day" },
		{ value: 'velikonoce', label: 'Easter' },
		{ value: 'vanoce', label: 'Christmas' },
		{ value: 'stred-podzimu', label: 'Mid-Autumn' },
	];

	const DECOR_OPTIONS = $derived([
		{ value: 'none' as SeasonDecor, label: $t.seasonDecorNone },
		{ value: 'valentine' as SeasonDecor, label: $t.seasonDecorValentine },
		{ value: 'christmas' as SeasonDecor, label: $t.seasonDecorChristmas },
		{ value: 'easter' as SeasonDecor, label: $t.seasonDecorEaster },
		{ value: 'mid-autumn' as SeasonDecor, label: $t.seasonDecorMidAutumn },
	]);

	const STATUS_ORDER: SeasonStatus[] = ['live', 'upcoming', 'past'];

	function statusLabel(status: SeasonStatus): string {
		if (status === 'live') return $t.seasonStatusLive;
		if (status === 'upcoming') return $t.seasonStatusUpcoming;
		return $t.seasonStatusPast;
	}

	function statusClass(status: SeasonStatus): string {
		return `status-badge status-${status}`;
	}

	// --- Create / edit -------------------------------------------------------
	let editingId = $state<string | null>(null);
	let form = $state(emptyForm());
	let formError = $state('');
	let saving = $state(false);
	let showForm = $state(false);

	function emptyForm() {
		return {
			id: '',
			name: '',
			slug: '',
			holidayKey: '' as string | '',
			startsAt: '',
			endsAt: '',
			greeting: '',
			decor: 'none' as SeasonDecor,
			paletteBg: '',
			paletteSurface: '',
			paletteAccent: '',
			paletteText: '',
			paletteMuted: '',
			palettePrice: '',
		};
	}

	function startCreate() {
		editingId = null;
		form = emptyForm();
		formError = '';
		showForm = true;
	}

	function startEdit(season: Season) {
		editingId = season.id;
		const s = season.skin ?? {};
		const p = s.palette ?? {};
		form = {
			id: season.id,
			name: season.name,
			slug: season.slug,
			holidayKey: season.holidayKey ?? '',
			startsAt: season.startsAt ? toDateInput(season.startsAt) : '',
			endsAt: season.endsAt ? toDateInput(season.endsAt) : '',
			greeting: s.greeting ?? '',
			decor: s.decor ?? 'none',
			paletteBg: p.bg ?? '',
			paletteSurface: p.surface ?? '',
			paletteAccent: p.accent ?? '',
			paletteText: p.text ?? '',
			paletteMuted: p.muted ?? '',
			palettePrice: p.price ?? '',
		};
		formError = '';
		showForm = true;
	}

	function cancelForm() {
		showForm = false;
		editingId = null;
		formError = '';
	}

	function toDateInput(epochMs: number): string {
		// UTC midnight → YYYY-MM-DD for the date input.
		const d = new Date(epochMs);
		return d.toISOString().split('T')[0];
	}

	function fromDateInput(dateStr: string): number {
		// YYYY-MM-DD → epoch ms at UTC midnight.
		return new Date(`${dateStr}T00:00:00Z`).getTime();
	}

	async function saveForm(e?: Event) {
		e?.preventDefault();
		formError = '';
		saving = true;
		try {
			const holidayKey = form.holidayKey || undefined;
			const startsAt = holidayKey ? 0 : fromDateInput(form.startsAt);
			const endsAt = holidayKey ? 0 : fromDateInput(form.endsAt);

			if (!holidayKey && !form.startsAt) throw new Error('Start date is required');
			if (!holidayKey && !form.endsAt) throw new Error('End date is required');

			const season: Season = {
				id: editingId ?? form.id.trim(),
				name: form.name.trim(),
				slug: form.slug.trim(),
				startsAt,
				endsAt,
				holidayKey,
				skin: {
					palette: {
						bg: form.paletteBg || undefined,
						surface: form.paletteSurface || undefined,
						accent: form.paletteAccent || undefined,
						text: form.paletteText || undefined,
						muted: form.paletteMuted || undefined,
						price: form.palettePrice || undefined,
					},
					greeting: form.greeting || undefined,
					decor: form.decor,
				},
				archived: false,
				createdAt: editingId ? catalog[editingId]!.createdAt : Date.now(),
			};

			await upsertMutation({ season });
			showForm = false;
			editingId = null;
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			saving = false;
		}
	}

	async function archiveSeason(id: string, name: string) {
		if (!confirm($t.seasonArchiveConfirm.replace('{name}', name))) return;
		await archiveMutation({ id });
	}

	// --- Assignment ----------------------------------------------------------
	async function assign(slug: string, seasonId: string | null) {
		await assignMutation({ slug, seasonId: seasonId || null });
	}

	// --- Preview -------------------------------------------------------------
	function previewUrl(season: Season): string {
		const slug = activeScreens[0]?.slug ?? 'tv-dumplings';
		return `/tv/${slug}?season=${season.id}`;
	}

	// --- Status for a season (pure) ------------------------------------------
	function statusOf(season: Season): SeasonStatus {
		return seasonStatus(season, Date.now());
	}
</script>

<div class="seasons-admin">
	<header class="page-header">
		<div>
			<h1>{$t.seasonListTitle}</h1>
			<p class="subtitle">{$t.seasonNoSeasons}</p>
		</div>
		<button type="button" class="create-btn" onclick={startCreate}>{$t.seasonCreate}</button>
	</header>

	{#if showForm}
		<form class="season-form" onsubmit={saveForm}>
			<h2>{editingId ? $t.seasonEditTitle : $t.seasonNewTitle}</h2>

			<div class="form-grid">
				<label class="field">
					<span class="field-label">{$t.seasonName}</span>
					<input type="text" bind:value={form.name} placeholder="Valentine's Day" required />
				</label>

				<label class="field">
					<span class="field-label">{$t.seasonSlug}</span>
					<input type="text" bind:value={form.slug} placeholder="valentine" required />
				</label>

				<label class="field">
					<span class="field-label">{$t.seasonHolidayKey}</span>
					<select bind:value={form.holidayKey}>
						<option value="">{$t.seasonHolidayKeyNone}</option>
						{#each HOLIDAY_KEYS as hk}
							<option value={hk.value}>{hk.label}</option>
						{/each}
					</select>
				</label>

				{#if !form.holidayKey}
					<label class="field">
						<span class="field-label">{$t.seasonStartsAt}</span>
						<input type="date" bind:value={form.startsAt} required />
					</label>
					<label class="field">
						<span class="field-label">{$t.seasonEndsAt}</span>
						<input type="date" bind:value={form.endsAt} required />
					</label>
				{/if}
			</div>

			<h3 class="section-label">{$t.seasonSkin}</h3>
			<div class="form-grid">
				<label class="field">
					<span class="field-label">{$t.seasonGreeting}</span>
					<input type="text" bind:value={form.greeting} placeholder="Happy Valentine's Day" />
				</label>

				<label class="field">
					<span class="field-label">{$t.seasonDecor}</span>
					<select bind:value={form.decor}>
						{#each DECOR_OPTIONS as opt}
							<option value={opt.value}>{opt.label}</option>
						{/each}
					</select>
				</label>
			</div>

			<h4 class="palette-label">{$t.seasonPalette}</h4>
			<div class="form-grid palette-grid">
				<label class="field">
					<span class="field-label">{$t.seasonPaletteBg}</span>
					<input type="text" bind:value={form.paletteBg} placeholder="#FFFFFF" />
				</label>
				<label class="field">
					<span class="field-label">{$t.seasonPaletteSurface}</span>
					<input type="text" bind:value={form.paletteSurface} placeholder="#FFFFFF" />
				</label>
				<label class="field">
					<span class="field-label">{$t.seasonPaletteAccent}</span>
					<input type="text" bind:value={form.paletteAccent} placeholder="#E8527E" />
				</label>
				<label class="field">
					<span class="field-label">{$t.seasonPaletteText}</span>
					<input type="text" bind:value={form.paletteText} placeholder="#3A1A24" />
				</label>
				<label class="field">
					<span class="field-label">{$t.seasonPaletteMuted}</span>
					<input type="text" bind:value={form.paletteMuted} placeholder="#8B6B73" />
				</label>
				<label class="field">
					<span class="field-label">{$t.seasonPalettePrice}</span>
					<input type="text" bind:value={form.palettePrice} placeholder="#B8355A" />
				</label>
			</div>

			{#if formError}
				<div class="form-error" role="alert">{formError}</div>
			{/if}

			<div class="form-actions">
				<button type="button" class="btn-cancel" onclick={cancelForm}>{$t.cmsCancel}</button>
				<button type="submit" class="btn-save" disabled={saving}>
					{saving ? $t.seasonSaving : $t.seasonSave}
				</button>
			</div>
		</form>
	{/if}

	{#if seasons.length === 0}
		<p class="empty">{$t.seasonNoSeasons}</p>
	{:else}
		<div class="seasons-list">
			{#each seasons as season (season.id)}
				{@const status = statusOf(season)}
				<section class="season-card">
					<div class="card-head">
						<div>
							<h2>{season.name}</h2>
							<code class="season-slug">/{season.slug}</code>
						</div>
						<span class={statusClass(status)}>{statusLabel(status)}</span>
					</div>

					<div class="card-meta">
						{#if season.holidayKey}
							<span class="meta-item">{$t.seasonHolidayKey}: <code>{season.holidayKey}</code></span>
						{:else}
							<span class="meta-item">{toDateInput(season.startsAt)} → {toDateInput(season.endsAt)}</span>
						{/if}
						{#if season.skin?.greeting}
							<span class="meta-item">“{season.skin.greeting}”</span>
						{/if}
						{#if season.skin?.decor && season.skin.decor !== 'none'}
							<span class="meta-item">{$t.seasonDecor}: {season.skin.decor}</span>
						{/if}
					</div>

					<div class="card-assign">
						<span class="assign-label">{$t.seasonAssign}:</span>
						<div class="assign-slugs">
							{#each activeScreens as screen (screen.slug)}
								<label class="slug-toggle">
									<input
										type="checkbox"
										checked={isAssigned(screen.slug, season.id)}
										onchange={(e) => assign(screen.slug, e.currentTarget.checked ? season.id : null)}
									/>
									<span>{screen.title}</span>
								</label>
							{/each}
						</div>
					</div>

					<div class="card-content-override">
						<span class="assign-label">{$t.seasonContentOverride}:</span>
						<div class="override-slugs">
							{#each activeScreens as screen (screen.slug)}
								{@const hasOverride = !!season.content?.[screen.slug]}
								<div class="override-slug">
									<span class="override-slug-name">{screen.title}</span>
									{#if hasOverride}
										<span class="override-badge">✓</span>
										<button
											type="button"
											class="action action-danger"
											onclick={() => removeOverride(season, screen.slug)}
										>
											{$t.cmsDelete}
										</button>
									{:else}
										<button
											type="button"
											class="action"
											onclick={() => copyPublishedAsOverride(season, screen.slug)}
										>
											Copy published
										</button>
									{/if}
								</div>
							{/each}
						</div>
					</div>

					<div class="card-actions">
						<button type="button" class="action" onclick={() => startEdit(season)}>{$t.cmsEdit}</button>
						<a class="action" href={previewUrl(season)} target="_blank" rel="noopener">{$t.seasonPreview}</a>
						<button type="button" class="action action-danger" onclick={() => archiveSeason(season.id, season.name)}>
							{$t.seasonArchive}
						</button>
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

<style>
	.seasons-admin {
		max-width: 960px;
	}

	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.page-header h1 {
		font-size: 1.5rem;
		font-weight: 700;
		color: #2c2c2c;
		margin-bottom: 0.25rem;
	}

	.subtitle {
		font-size: 0.875rem;
		color: #6b6b6b;
	}

	.create-btn {
		flex-shrink: 0;
		padding: 8px 18px;
		font-size: 0.875rem;
		font-weight: 600;
		font-family: inherit;
		background: #2c2c2c;
		color: #fff;
		border: none;
		border-radius: 8px;
		cursor: pointer;
		transition: background 0.1s;
	}

	.create-btn:hover {
		background: #1a1a1a;
	}

	.empty {
		color: #6b6b6b;
		font-size: 0.9rem;
		padding: 2rem 0;
	}

	/* --- Form --- */
	.season-form {
		background: #fafaf8;
		border: 1px solid #e8e8e4;
		border-radius: 12px;
		padding: 1.25rem 1.5rem;
		margin-bottom: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.season-form h2 {
		font-size: 1.1rem;
		font-weight: 700;
		color: #2c2c2c;
	}

	.section-label {
		font-size: 0.8rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #6b6b6b;
		margin-bottom: -0.5rem;
	}

	.palette-label {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #9ca3af;
		margin-bottom: -0.5rem;
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 0.875rem;
	}

	.palette-grid {
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}

	.field-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: #6b6b6b;
	}

	.field input,
	.field select {
		padding: 7px 10px;
		font-size: 0.875rem;
		font-family: inherit;
		border: 1px solid #e8e8e4;
		border-radius: 8px;
		background: #fff;
		color: #2c2c2c;
		outline: none;
		transition: border-color 0.1s;
	}

	.field input:focus,
	.field select:focus {
		border-color: #2c2c2c;
	}

	.form-error {
		background: #fef2f2;
		border: 1px solid #fecaca;
		border-radius: 8px;
		padding: 0.625rem 0.875rem;
		font-size: 0.8125rem;
		color: #dc2626;
	}

	.form-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
	}

	.btn-cancel {
		padding: 7px 16px;
		font-size: 0.875rem;
		font-weight: 500;
		font-family: inherit;
		background: none;
		border: 1px solid #e8e8e4;
		border-radius: 8px;
		cursor: pointer;
		color: #6b6b6b;
	}

	.btn-cancel:hover {
		border-color: #2c2c2c;
		color: #2c2c2c;
	}

	.btn-save {
		padding: 7px 18px;
		font-size: 0.875rem;
		font-weight: 600;
		font-family: inherit;
		background: #16a34a;
		color: #fff;
		border: none;
		border-radius: 8px;
		cursor: pointer;
		transition: background 0.1s;
	}

	.btn-save:hover:not(:disabled) {
		background: #15803d;
	}

	.btn-save:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	/* --- Season list --- */
	.seasons-list {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.season-card {
		border: 1px solid #e8e8e4;
		border-radius: 12px;
		padding: 1.25rem;
		background: #fff;
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
	}

	.card-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}

	.card-head h2 {
		font-size: 1.05rem;
		font-weight: 650;
		color: #2c2c2c;
	}

	.season-slug {
		font-size: 0.75rem;
		color: #6b6b6b;
		background: #f5f5f2;
		border-radius: 4px;
		padding: 1px 6px;
	}

	.status-badge {
		flex-shrink: 0;
		font-size: 0.6875rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		padding: 3px 10px;
		border-radius: 999px;
	}

	.status-live {
		background: #f0fdf4;
		color: #15803d;
	}

	.status-upcoming {
		background: #eff6ff;
		color: #1d4ed8;
	}

	.status-past {
		background: #f5f5f2;
		color: #9ca3af;
	}

	.card-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		font-size: 0.8125rem;
		color: #6b6b6b;
	}

	.meta-item code {
		background: #f5f5f2;
		padding: 0 4px;
		border-radius: 3px;
		font-size: 0.7rem;
	}

	.card-assign {
		border-top: 1px solid #f0f0ec;
		padding-top: 0.75rem;
	}

	.assign-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: #6b6b6b;
		display: block;
		margin-bottom: 0.5rem;
	}

	.assign-slugs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.slug-toggle {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.8125rem;
		color: #2c2c2c;
		cursor: pointer;
	}

	.slug-toggle input {
		accent-color: #16a34a;
	}

	.card-content-override {
		border-top: 1px solid #f0f0ec;
		padding-top: 0.75rem;
	}

	.override-slugs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
	}

	.override-slug {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
	}

	.override-slug-name {
		color: #2c2c2c;
	}

	.override-badge {
		color: #16a34a;
		font-weight: 600;
		font-size: 0.75rem;
	}

	.card-actions {
		display: flex;
		gap: 1rem;
		border-top: 1px solid #f0f0ec;
		padding-top: 0.875rem;
	}

	.action {
		font-size: 0.8125rem;
		font-weight: 550;
		color: #2563eb;
		text-decoration: none;
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		font-family: inherit;
	}

	.action:hover {
		text-decoration: underline;
	}

	.action-danger {
		color: #9ca3af;
		margin-left: auto;
	}

	.action-danger:hover {
		color: #dc2626;
		text-decoration: none;
	}
</style>

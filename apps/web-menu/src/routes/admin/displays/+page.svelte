<script lang="ts">
  import { browser } from "$app/environment";
  import { useQuery, useMutation } from "$lib/convex";
  import { api } from "../../../../convex/_generated/api";
  import SectionComposer from "$lib/components/admin/SectionComposer.svelte";

  // In-page composer: clicking "Compose sections" splits this page into a
  // cards rail + composer panel (CSS grid) — no navigation, the live
  // preview opens where you already are.
  let composing: string | null = null;

  // Local type matching convex/screenRegistry.ts ScreenMeta + slug.
  // Replaced by the generated type once `npx convex dev` regenerates api.d.ts.
  type ScreenRow = {
    slug: string;
    title: string;
    subtitle: string;
    defaultCategory: string;
    isTvScreen: boolean;
    archived: boolean;
    createdAt: number;
  };

  // api.screenRegistry.* is not in the generated types yet — needs `npx convex dev`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const _api = api as any;

  // Screen registry — replaces the static MANAGED_PAGES array.
  // Sorted by createdAt (active first), archived entries last.
  const screens = browser ? (useQuery(_api.screenRegistry.getScreens) as import('svelte/store').Readable<ScreenRow[] | undefined>) : null;

  const pageSettings = browser ? useQuery(api.settings.getPageSettings, {}) : null;
  const updatePageSetting = browser ? useMutation(api.settings.updatePageSetting) : null;
  const updateScreenMetaMutation = browser ? (useMutation(_api.screenRegistry.updateScreenMeta) as (args: { slug: string; title?: string; subtitle?: string }) => Promise<void>) : null;
  const archiveScreenMutation = browser ? (useMutation(_api.screenRegistry.archiveScreen) as (args: { slug: string }) => Promise<void>) : null;
  const registerScreenMutation = browser ? (useMutation(_api.screenRegistry.registerScreen) as (args: { slug: string; title: string; subtitle?: string; defaultCategory: string; isTvScreen?: boolean }) => Promise<void>) : null;
  const saveDraftMutation = browser ? useMutation(api.displaySections.saveDraft) : null;
  const categoriesQuery = browser ? useQuery(api.menu.getCategories) : null;

  const TOGGLE_LABELS: Record<string, string> = {
    showImages: "Show images",
    showChinese: "Show Chinese names",
    showAllergens: "Show allergens",
  };

  const TV_TOGGLES = ["showImages", "showChinese", "showAllergens"] as const;
  const NON_TV_TOGGLES = ["showImages", "showChinese", "showAllergens"] as const;

  function togglesFor(isTvScreen: boolean): readonly string[] {
    return isTvScreen ? TV_TOGGLES : NON_TV_TOGGLES;
  }

  function flagValue(slug: string, flag: string): boolean {
    const v = ($pageSettings as Record<string, Record<string, boolean>> | undefined)?.[slug]?.[flag];
    return v ?? true;
  }

  async function toggle(slug: string, flag: string) {
    await updatePageSetting?.({ slug, patch: { [flag]: !flagValue(slug, flag) } });
  }

  function layoutValue(slug: string): 'list' | 'bento' {
    const settings = ($pageSettings as Record<string, import('../../../../convex/settings').PageSettings> | undefined);
    return settings?.[slug]?.layout ?? 'list';
  }

  async function setLayout(slug: string, value: 'list' | 'bento') {
    await updatePageSetting?.({ slug, patch: { layout: value } });
  }

  $: settingsMap = ($pageSettings ?? {}) as Record<string, Record<string, boolean>>;

  function displayOn(settings: Record<string, Record<string, boolean>>, slug: string, isTvScreen: boolean): boolean {
    return !isTvScreen || (settings[slug]?.isActive ?? true);
  }

  $: allScreens = ($screens ?? []) as ScreenRow[];
  $: activeScreens = allScreens.filter((s: ScreenRow) => !s.archived && displayOn(settingsMap, s.slug, s.isTvScreen));
  $: offScreens = allScreens.filter((s: ScreenRow) => !s.archived && !displayOn(settingsMap, s.slug, s.isTvScreen));
  $: archivedScreens = allScreens.filter((s: ScreenRow) => s.archived);

  // --- Edit-in-place (title / subtitle) ---
  let editingField: { slug: string; field: 'title' | 'subtitle' } | null = null;
  let editingValue = '';

  function startEdit(slug: string, field: 'title' | 'subtitle', current: string) {
    editingField = { slug, field };
    editingValue = current;
  }

  async function saveEdit() {
    if (!editingField) return;
    const { slug, field } = editingField;
    editingField = null;
    if (field === 'title') {
      await updateScreenMetaMutation?.({ slug, title: editingValue });
    } else {
      await updateScreenMetaMutation?.({ slug, subtitle: editingValue });
    }
  }

  function onEditKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') saveEdit();
    if (e.key === 'Escape') editingField = null;
  }

  // --- Archive ---
  async function archive(slug: string, title: string) {
    if (!confirm(`Archive "${title}"?\n\nThe screen will move to the Archived section and show standby on the TV.`)) return;
    await archiveScreenMutation?.({ slug });
  }

  // --- New screen form ---
  let showNewForm = false;
  let newSlug = '';
  let newTitle = '';
  let newSubtitle = '';
  let newCategory = '';
  let newScreenSuccess: string | null = null;
  let submitting = false;

  $: slugValid = /^tv-[a-z0-9-]+$/.test(newSlug);
  $: formValid = slugValid && newTitle.trim().length > 0 && newCategory.length > 0;

  async function submitNewScreen() {
    if (!formValid || submitting) return;
    submitting = true;
    try {
      await registerScreenMutation?.({
        slug: newSlug,
        title: newTitle.trim(),
        subtitle: newSubtitle.trim() || undefined,
        defaultCategory: newCategory,
        isTvScreen: true,
      });
      await saveDraftMutation?.({
        slug: newSlug,
        config: {
          sections: [{
            id: `${newCategory}-main`,
            type: 'menu-category',
            props: { categoryName: newCategory },
            visible: true,
          }],
        },
      });
      newScreenSuccess = newSlug;
      showNewForm = false;
      newSlug = ''; newTitle = ''; newSubtitle = ''; newCategory = '';
    } finally {
      submitting = false;
    }
  }

  function openNewForm() {
    showNewForm = true;
    newScreenSuccess = null;
  }
</script>

<div class="displays-admin" class:split={composing !== null}>
  <header class="page-header">
    <div class="header-row">
      <div>
        <h1>Displays</h1>
        <p class="subtitle">
          Manage each screen individually — changes apply live to open displays.
        </p>
      </div>
      <button type="button" class="new-screen-btn" on:click={showNewForm ? () => (showNewForm = false) : openNewForm}>
        {showNewForm ? 'Cancel' : '+ New screen'}
      </button>
    </div>

    {#if newScreenSuccess}
      <div class="success-banner">
        Screen <code>/{newScreenSuccess}</code> created.
        <a href="/{newScreenSuccess}" target="_blank" rel="noopener">Open ↗</a>
      </div>
    {/if}

    {#if showNewForm}
      <form class="new-screen-form" on:submit|preventDefault={submitNewScreen}>
        <div class="form-row">
          <label class="form-field">
            <span class="form-label">Slug <span class="form-required">*</span></span>
            <input
              type="text"
              bind:value={newSlug}
              placeholder="tv-specials"
              pattern="^tv-[a-z0-9-]+$"
              class:input-error={newSlug.length > 0 && !slugValid}
            />
            <span class="form-hint">
              {#if newSlug.length > 0}
                {#if slugValid}
                  URL: <code>/{newSlug}</code>
                {:else}
                  Must match <code>tv-[a-z0-9-]+</code>
                {/if}
              {:else}
                Must start with <code>tv-</code>
              {/if}
            </span>
          </label>

          <label class="form-field">
            <span class="form-label">Title <span class="form-required">*</span></span>
            <input type="text" bind:value={newTitle} placeholder="TV — Specials" />
          </label>
        </div>

        <div class="form-row">
          <label class="form-field">
            <span class="form-label">Subtitle <span class="form-optional">(optional)</span></span>
            <input type="text" bind:value={newSubtitle} placeholder="Short description" />
          </label>

          <label class="form-field">
            <span class="form-label">Default category <span class="form-required">*</span></span>
            <select bind:value={newCategory}>
              <option value="" disabled>Choose category…</option>
              {#each $categoriesQuery ?? [] as cat (cat.name)}
                <option value={cat.name}>{cat.displayName}</option>
              {/each}
            </select>
            <span class="form-hint">Seeds the first draft section</span>
          </label>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-create" disabled={!formValid || submitting}>
            {submitting ? 'Creating…' : 'Create screen'}
          </button>
        </div>
      </form>
    {/if}
  </header>

  <div class="cards-rail">
  {#each [
    { title: "Active displays", screens: activeScreens, variant: 'active' },
    { title: "Switched off", screens: offScreens, variant: 'off' },
    { title: "Archived", screens: archivedScreens, variant: 'archived' },
  ] as group (group.title)}
    {#if group.screens.length > 0}
      <h2 class="group-title" class:group-off={group.variant === 'off'} class:group-archived={group.variant === 'archived'}>{group.title}</h2>
      <div class="display-grid" class:grid-off={group.variant === 'off'} class:grid-archived={group.variant === 'archived'}>
    {#each group.screens as screen (screen.slug)}
      <section class="display-card" class:card-off={group.variant === 'off'} class:card-archived={group.variant === 'archived'}>
        <div class="card-head">
          <div class="card-head-text">
            {#if editingField?.slug === screen.slug && editingField?.field === 'title'}
              <!-- svelte-ignore a11y-autofocus -->
              <input
                class="edit-input edit-title"
                autofocus
                bind:value={editingValue}
                on:blur={saveEdit}
                on:keydown={onEditKeydown}
              />
            {:else}
              <h2 class="editable" on:click={() => startEdit(screen.slug, 'title', screen.title)} title="Click to edit">{screen.title}</h2>
            {/if}
            {#if editingField?.slug === screen.slug && editingField?.field === 'subtitle'}
              <!-- svelte-ignore a11y-autofocus -->
              <input
                class="edit-input edit-subtitle"
                autofocus
                bind:value={editingValue}
                on:blur={saveEdit}
                on:keydown={onEditKeydown}
              />
            {:else}
              <p class="card-subtitle editable" on:click={() => startEdit(screen.slug, 'subtitle', screen.subtitle)} title="Click to edit">{screen.subtitle || '–'}</p>
            {/if}
          </div>
          <code class="slug">/{screen.slug === "home" ? "" : screen.slug}</code>
        </div>

        {#if screen.isTvScreen && !screen.archived}
          <label class="toggle-row master-row">
            <span class="toggle-label master-label">Display on</span>
            <button
              type="button"
              class="switch"
              class:on={displayOn(settingsMap, screen.slug, screen.isTvScreen)}
              role="switch"
              aria-checked={displayOn(settingsMap, screen.slug, screen.isTvScreen)}
              aria-label={`Display on — ${screen.title}`}
              on:click={() => toggle(screen.slug, "isActive")}
            >
              <span class="knob"></span>
            </button>
          </label>
        {/if}

        {#if !screen.archived}
          <div class="toggles">
            {#each togglesFor(screen.isTvScreen) as flag (flag)}
              <label class="toggle-row">
                <span class="toggle-label">{TOGGLE_LABELS[flag]}</span>
                <button
                  type="button"
                  class="switch"
                  class:on={flagValue(screen.slug, flag)}
                  role="switch"
                  aria-checked={flagValue(screen.slug, flag)}
                  aria-label={`${TOGGLE_LABELS[flag]} — ${screen.title}`}
                  on:click={() => toggle(screen.slug, flag)}
                >
                  <span class="knob"></span>
                </button>
              </label>
            {/each}
          </div>

          {#if screen.isTvScreen}
            <div class="layout-row">
              <span class="toggle-label">Layout <span class="dev-chip">Dev</span></span>
              <div class="pill-group" role="group" aria-label="Layout mode">
                {#each (['list', 'bento'] as const) as mode}
                  <button
                    type="button"
                    class="pill"
                    class:pill-active={layoutValue(screen.slug) === mode}
                    on:click={() => setLayout(screen.slug, mode)}
                  >
                    {mode === 'list' ? 'List' : 'Bento'}
                  </button>
                {/each}
              </div>
            </div>
          {/if}
        {/if}

        <div class="card-actions">
          <a class="action" href={screen.slug === "home" ? "/" : `/${screen.slug}`} target="_blank" rel="noopener">
            Open page ↗
          </a>
          <a class="action" href="/admin/menu">Edit menu items</a>
          {#if screen.isTvScreen && !screen.archived}
            <button
              type="button"
              class="action action-btn"
              class:action-active={composing === screen.slug}
              on:click={() => (composing = composing === screen.slug ? null : screen.slug)}
            >
              {composing === screen.slug ? "Close composer" : "Compose sections"}
            </button>
            <a class="action" href={`/admin/displays/compose/${screen.slug}`}>
              Edit page ↗
            </a>
          {/if}
          {#if !screen.archived}
            <button
              type="button"
              class="action action-btn action-danger"
              on:click={() => archive(screen.slug, screen.title)}
            >
              Archive
            </button>
          {/if}
        </div>
      </section>
    {/each}
      </div>
    {/if}
  {/each}
  </div>

  {#if composing !== null}
    <aside class="composer-panel">
      <div class="composer-panel-head">
        <h2>Compose — <code>/{composing}</code></h2>
        <div class="composer-panel-actions">
          <a class="action" href={`/admin/displays/compose/${composing}`}>
            Open edit page ↗
          </a>
          <button
            type="button"
            class="panel-close"
            aria-label="Close composer"
            on:click={() => (composing = null)}>✕</button
          >
        </div>
      </div>
      {#key composing}
        <SectionComposer slug={composing} />
      {/key}
    </aside>
  {/if}
</div>

<style>
  .displays-admin {
    max-width: 960px;
  }

  .displays-admin.split {
    max-width: none;
    display: grid;
    grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
    gap: 1.5rem;
    align-items: start;
  }

  .displays-admin.split .page-header {
    grid-column: 1 / -1;
  }

  .displays-admin.split .display-grid {
    grid-template-columns: 1fr;
  }

  .composer-panel {
    border: 1px solid #e8e8e4;
    border-radius: 12px;
    background: #fff;
    padding: 1rem 1.25rem;
    min-width: 0;
  }

  .composer-panel-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid #f0f0ec;
  }

  .composer-panel-head h2 {
    font-size: 1.05rem;
    font-weight: 650;
    color: #2c2c2c;
  }

  .composer-panel-head code {
    font-size: 0.9rem;
    background: #f5f5f2;
    border-radius: 6px;
    padding: 1px 8px;
  }

  .composer-panel-actions {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .panel-close {
    width: 30px;
    height: 30px;
    border: 1px solid #e8e8e4;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
    font-size: 0.875rem;
    line-height: 1;
  }

  .panel-close:hover {
    border-color: #2c2c2c;
  }

  @media (max-width: 1000px) {
    .displays-admin.split {
      grid-template-columns: 1fr;
    }

    .displays-admin.split .cards-rail {
      display: none;
    }
  }

  /* Header */
  .page-header {
    margin-bottom: 1.5rem;
  }

  .header-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 0.75rem;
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

  .new-screen-btn {
    flex-shrink: 0;
    padding: 6px 14px;
    font-size: 0.8125rem;
    font-weight: 600;
    font-family: inherit;
    background: #2c2c2c;
    color: #fff;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.1s;
  }

  .new-screen-btn:hover {
    background: #1a1a1a;
  }

  /* Success banner */
  .success-banner {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 8px;
    padding: 0.625rem 0.875rem;
    font-size: 0.875rem;
    color: #15803d;
    margin-bottom: 0.75rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .success-banner code {
    background: #dcfce7;
    padding: 1px 5px;
    border-radius: 4px;
  }

  .success-banner a {
    color: #15803d;
    font-weight: 600;
    text-decoration: none;
  }

  .success-banner a:hover {
    text-decoration: underline;
  }

  /* New screen form */
  .new-screen-form {
    background: #fafaf8;
    border: 1px solid #e8e8e4;
    border-radius: 12px;
    padding: 1rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.875rem;
  }

  @media (max-width: 640px) {
    .form-row {
      grid-template-columns: 1fr;
    }
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .form-label {
    font-size: 0.8125rem;
    font-weight: 600;
    color: #2c2c2c;
  }

  .form-required {
    color: #dc2626;
    margin-left: 1px;
  }

  .form-optional {
    color: #9ca3af;
    font-weight: 400;
    font-size: 0.75rem;
  }

  .form-field input,
  .form-field select {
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

  .form-field input:focus,
  .form-field select:focus {
    border-color: #2c2c2c;
  }

  .input-error {
    border-color: #dc2626 !important;
  }

  .form-hint {
    font-size: 0.75rem;
    color: #6b6b6b;
  }

  .form-hint code {
    background: #f0f0ec;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 0.7rem;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
  }

  .btn-create {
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

  .btn-create:hover:not(:disabled) {
    background: #15803d;
  }

  .btn-create:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* Cards */
  .display-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
    gap: 1rem;
  }

  .group-title {
    font-size: 0.8125rem;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #6b6b6b;
    margin: 1.25rem 0 0.625rem;
  }

  .group-off {
    color: #b45309;
  }

  .group-archived {
    color: #9ca3af;
  }

  .card-off {
    opacity: 0.65;
    background: #fafaf8;
  }

  .card-archived {
    opacity: 0.5;
    background: #fafaf8;
  }

  .master-row {
    border-bottom: 1px solid #f0f0ec;
    padding-bottom: 0.75rem;
  }

  .master-label {
    font-weight: 650;
  }

  .display-card {
    border: 1px solid #e8e8e4;
    border-radius: 12px;
    padding: 1.25rem;
    background: #fff;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .card-head-text {
    flex: 1;
    min-width: 0;
  }

  .card-head h2 {
    font-size: 1.05rem;
    font-weight: 650;
    color: #2c2c2c;
  }

  .card-subtitle {
    font-size: 0.8125rem;
    color: #6b6b6b;
    margin-top: 2px;
  }

  .editable {
    cursor: text;
    border-radius: 4px;
    padding: 1px 3px;
    margin: -1px -3px;
    transition: background 0.1s;
  }

  .editable:hover {
    background: #f5f5f2;
  }

  .edit-input {
    width: 100%;
    padding: 2px 4px;
    font-family: inherit;
    border: 1px solid #2c2c2c;
    border-radius: 4px;
    background: #fff;
    outline: none;
    box-sizing: border-box;
  }

  .edit-title {
    font-size: 1.05rem;
    font-weight: 650;
    color: #2c2c2c;
  }

  .edit-subtitle {
    font-size: 0.8125rem;
    color: #6b6b6b;
    margin-top: 2px;
  }

  .slug {
    font-size: 0.75rem;
    color: #6b6b6b;
    background: #f5f5f2;
    border-radius: 6px;
    padding: 2px 8px;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .toggles {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .toggle-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
  }

  .toggle-label {
    font-size: 0.875rem;
    color: #2c2c2c;
  }

  .switch {
    position: relative;
    width: 42px;
    height: 24px;
    border-radius: 999px;
    border: none;
    background: #d4d4d0;
    cursor: pointer;
    transition: background 0.15s ease;
    padding: 0;
    flex-shrink: 0;
  }

  .switch.on {
    background: #16a34a;
  }

  .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s ease;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  }

  .switch.on .knob {
    transform: translateX(18px);
  }

  .layout-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
  }

  .dev-chip {
    display: inline-block;
    font-size: 0.65rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    background: #fef3c7;
    color: #92400e;
    border-radius: 4px;
    padding: 1px 5px;
    vertical-align: middle;
    margin-left: 4px;
  }

  .pill-group {
    display: flex;
    border: 1px solid #e8e8e4;
    border-radius: 8px;
    overflow: hidden;
  }

  .pill {
    padding: 4px 14px;
    font-size: 0.8125rem;
    font-weight: 550;
    font-family: inherit;
    background: #fff;
    border: none;
    cursor: pointer;
    color: #6b6b6b;
    transition: background 0.1s, color 0.1s;
  }

  .pill:not(:last-child) {
    border-right: 1px solid #e8e8e4;
  }

  .pill-active {
    background: #2c2c2c;
    color: #fff;
  }

  .card-actions {
    display: flex;
    gap: 0.75rem;
    border-top: 1px solid #f0f0ec;
    padding-top: 0.875rem;
    flex-wrap: wrap;
  }

  .action {
    font-size: 0.8125rem;
    font-weight: 550;
    color: #2563eb;
    text-decoration: none;
  }

  .action:hover {
    text-decoration: underline;
  }

  .action-btn {
    border: none;
    background: none;
    padding: 0;
    cursor: pointer;
    font-family: inherit;
  }

  .action-active {
    color: #b45309;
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

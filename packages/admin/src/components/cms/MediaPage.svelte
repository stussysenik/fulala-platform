<script lang="ts">
	/** Shared media-library admin. Public reads, guarded writes, scoped tokens. */
	import { useQuery, useAdminMutation } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { t } from '../../i18n/store';

	const mediaItems = useQuery(api.media.list, {});

	const generateUploadUrl = useAdminMutation(api.media.generateUploadUrl);
	const saveFile = useAdminMutation(api.media.saveFile);
	const update = useAdminMutation(api.media.update);
	const remove = useAdminMutation(api.media.remove);

	let uploading = $state(false);
	let uploadProgress = $state(0);
	let showEditDialog = $state(false);
	let editAlt = $state('');
	let dragOver = $state(false);
	let editDialog = $state<HTMLDialogElement | null>(null);

	// Typed view of the subscribed store (Readable<T | undefined> — read via `$`).
	const media = $derived($mediaItems ?? []);
	let selected = $state<typeof media[number] | null>(null);

	async function handleFiles(files: FileList | null) {
		if (!files || files.length === 0) return;
		uploading = true;
		uploadProgress = 0;
		try {
			for (let i = 0; i < files.length; i++) {
				const file = files[i];
				if (!file) continue;
				const uploadUrl = await generateUploadUrl({});
				const res = await fetch(uploadUrl, {
					method: 'POST',
					headers: { 'Content-Type': file.type },
					body: file,
				});
				const { storageId } = await res.json();
				await saveFile({ storageId, filename: file.name, contentType: file.type });
				uploadProgress = ((i + 1) / files.length) * 100;
			}
		} catch (e) {
			console.error('Upload failed:', e);
		} finally {
			uploading = false;
			uploadProgress = 0;
		}
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragOver = false;
		void handleFiles(e.dataTransfer?.files ?? null);
	}

	function openEdit(m: NonNullable<typeof selected>) {
		selected = m;
		editAlt = m.alt ?? '';
		showEditDialog = true;
		editDialog?.showModal();
	}

	async function handleUpdate() {
		if (!selected) return;
		await update({ id: selected._id as never, alt: editAlt || undefined });
		showEditDialog = false;
		selected = null;
		editDialog?.close();
	}

	async function handleDelete(m: NonNullable<typeof selected>) {
		if (confirm($t.cmsMediaDeleteConfirm)) await remove({ id: m._id as never });
	}

	function formatSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
	}

	function formatDate(ts: number): string {
		return new Date(ts).toLocaleDateString('cs-CZ');
	}
</script>

<svelte:head>
	<title>{$t.cmsMediaTitle} · Fulala</title>
</svelte:head>

<header class="page-head">
	<div>
		<h2>{$t.cmsMediaTitle}</h2>
		<p class="sub">{$t.cmsMediaSubtitle}</p>
	</div>
	<div class="actions">
		<label class="btn primary">
			{$t.cmsMediaUpload}
			<input
				type="file"
				multiple
				accept="image/*"
				class="vis-hidden"
				onchange={(e) => handleFiles((e.target as HTMLInputElement).files)}
			/>
		</label>
	</div>
</header>

<!-- Upload zone -->
<div
	class="dropzone"
	class:over={dragOver}
	ondrop={onDrop}
	ondragover={(e) => {
		e.preventDefault();
		dragOver = true;
	}}
	ondragleave={() => (dragOver = false)}
	role="button"
	tabindex="0"
>
	{#if uploading}
		<div class="progress">
			<div class="bar"><div class="fill" style="width: {uploadProgress}%"></div></div>
			<p>{$t.cmsMediaUploading} {Math.round(uploadProgress)}%</p>
		</div>
	{:else}
		<svg class="upload-icon" viewBox="0 0 24 24">
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
			/>
		</svg>
		<p>
			{$t.cmsMediaDropHere}
			<label class="link">
				{$t.cmsMediaBrowse}
				<input
					type="file"
					multiple
					accept="image/*"
					class="vis-hidden"
					onchange={(e) => handleFiles((e.target as HTMLInputElement).files)}
				/>
			</label>
		</p>
		<p class="hint">{$t.cmsMediaFormats}</p>
	{/if}
</div>

<!-- Grid -->
<div class="grid">
	{#if $mediaItems === undefined}
		{#each Array(12) as _}
			<div class="skel"></div>
		{/each}
	{:else if media.length === 0}
		<div class="empty">
			<p>{$t.cmsMediaNoFiles}</p>
		</div>
	{:else}
		{#each media as m (m._id)}
			<div class="card">
				{#if m.url}
					<img src={m.url} alt={m.alt ?? m.filename} />
				{:else}
					<div class="placeholder">🖼️</div>
				{/if}

				<div class="overlay">
					<p class="name">{m.filename}</p>
					<p class="meta">{formatDate(m.uploadedAt)}</p>
				</div>

				<div class="tools">
					<button type="button" title={$t.cmsEdit} onclick={() => openEdit(m)}>
						<svg class="icon" viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
							/>
						</svg>
					</button>
					<button type="button" class="danger" title={$t.cmsDelete} onclick={() => handleDelete(m)}>
						<svg class="icon" viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
							/>
						</svg>
					</button>
				</div>
			</div>
		{/each}
	{/if}
</div>

<!-- Edit dialog -->
<dialog bind:this={editDialog} aria-labelledby="med-edit-title" onclose={() => (showEditDialog = false)}>
	<form method="dialog" onsubmit={handleUpdate}>
		<h3 id="med-edit-title">{$t.cmsMediaEditTitle}</h3>

		{#if selected}
			<div class="preview">
				<img src={selected.url} alt={selected.alt ?? selected.filename} />
			</div>
			<p class="meta">{selected.filename} · {selected.contentType}</p>

			<label class="field">
				<span>{$t.cmsMediaAltText}</span>
				<input bind:value={editAlt} placeholder={$t.cmsMediaAltPlaceholder} />
			</label>
		{/if}

		<menu>
			<button type="button" class="btn" onclick={() => editDialog?.close()}>{$t.cmsCancel}</button>
			<button type="submit" class="btn primary">{$t.cmsSave}</button>
		</menu>
	</form>
</dialog>

<style>
	.page-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
	}

	.sub {
		margin: 0.2rem 0 0;
		font-size: 0.85rem;
		color: var(--muted, #666);
	}

	.actions {
		display: flex;
		gap: 0.5rem;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font: inherit;
		font-size: 0.82rem;
		padding: 0.45rem 0.85rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.5rem;
		background: var(--surface, #fff);
		color: inherit;
		cursor: pointer;
	}

	.btn.primary {
		background: var(--accent, #2563eb);
		border-color: var(--accent, #2563eb);
		color: #fff;
	}

	.vis-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}

	.dropzone {
		margin-bottom: 1.25rem;
		padding: 2rem;
		text-align: center;
		border: 2px dashed var(--border, #d8d8d8);
		border-radius: 0.75rem;
		background: color-mix(in oklab, var(--muted, #666) 4%, transparent);
		transition: border-color 160ms, background 160ms;
	}

	.dropzone.over {
		border-color: var(--accent, #2563eb);
		background: color-mix(in oklab, var(--accent, #2563eb) 6%, transparent);
	}

	.upload-icon {
		width: 2.5rem;
		height: 2.5rem;
		margin: 0 auto 0.5rem;
		fill: none;
		stroke: var(--muted, #999);
	}

	.dropzone p {
		margin: 0;
		color: var(--text, #333);
	}

	.link {
		color: var(--accent, #2563eb);
		text-decoration: underline;
		cursor: pointer;
	}

	.hint {
		margin-top: 0.4rem !important;
		font-size: 0.78rem;
		color: var(--muted, #888) !important;
	}

	.progress {
		max-width: 20rem;
		margin: 0 auto;
	}

	.bar {
		height: 0.4rem;
		overflow: hidden;
		border-radius: 999px;
		background: color-mix(in oklab, var(--muted, #666) 20%, transparent);
	}

	.fill {
		height: 100%;
		background: var(--accent, #2563eb);
		transition: width 200ms ease;
	}

	.progress p {
		margin: 0.5rem 0 0;
		font-size: 0.8rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.75rem;
	}

	.card {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 0.6rem;
		background: color-mix(in oklab, var(--muted, #666) 8%, transparent);
	}

	.card img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.placeholder {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		font-size: 2rem;
	}

	.overlay {
		position: absolute;
		inset: auto 0 0 0;
		padding: 0.5rem;
		background: linear-gradient(to top, rgb(0 0 0 / 0.7), transparent);
		color: #fff;
		opacity: 0;
		transition: opacity 160ms ease;
	}

	.card:hover .overlay {
		opacity: 1;
	}

	.overlay .name {
		margin: 0;
		font-size: 0.72rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.overlay .meta {
		margin: 0;
		font-size: 0.68rem;
		opacity: 0.7;
	}

	.tools {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
		display: flex;
		gap: 0.25rem;
		opacity: 0;
		transition: opacity 160ms ease;
	}

	.card:hover .tools {
		opacity: 1;
	}

	.tools button {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border: 0;
		border-radius: 0.35rem;
		background: rgb(255 255 255 / 0.9);
		color: #333;
		cursor: pointer;
	}

	.tools button:hover {
		background: #fff;
	}

	.tools button.danger {
		color: #b3261e;
	}

	.icon {
		width: 0.85rem;
		height: 0.85rem;
		fill: none;
		stroke: currentColor;
	}

	.skel {
		aspect-ratio: 1;
		border-radius: 0.6rem;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 25%,
			color-mix(in oklab, var(--muted, #666) 14%, transparent) 50%,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 75%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.empty {
		grid-column: 1 / -1;
		text-align: center;
		padding: 3rem;
		color: var(--muted, #666);
	}

	dialog {
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.7rem;
		padding: 1.1rem 1.25rem;
		max-width: 24rem;
		width: 100%;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}

	dialog h3 {
		margin: 0 0 0.8rem;
		font-size: 1rem;
	}

	.preview {
		max-width: 12rem;
		margin: 0 auto 0.5rem;
		overflow: hidden;
		border-radius: 0.5rem;
	}

	.preview img {
		width: 100%;
		display: block;
	}

	.meta {
		text-align: center;
		font-size: 0.78rem;
		color: var(--muted, #666);
		margin: 0 0 0.8rem;
	}

	.field {
		display: grid;
		gap: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	.field input {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
		background: var(--surface, #fff);
		color: inherit;
	}

	menu {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		list-style: none;
		margin: 0.8rem 0 0;
		padding: 0;
	}
</style>

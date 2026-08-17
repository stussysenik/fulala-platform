<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { adminSession } from '$lib/auth/session';
	import { t } from '$lib/i18n/store';
	import { generateReadablePassphrase, generateHighEntropyPassword } from '$lib/domain/credentialManager';
	import type { Id } from '../../../../convex/_generated/dataModel';

	const token = $derived($adminSession?.token ?? '');
	const staffQ = browser ? useQuery(api.auth.listStaffWithStatus, {}) : null;
	const issueMutation = browser ? useMutation(api.auth.issueStaffCredential) : null;
	const deleteMutation = browser ? useMutation(api.auth.deleteUser) : null;

	let staffList = $derived($staffQ ?? []);

	// New user form state
	let showCreateModal = $state(false);
	let newEmail = $state('');
	let newName = $state('');
	let newRole = $state<'owner' | 'manager' | 'waiter' | 'kitchen'>('waiter');
	let generatedPassword = $state(generateReadablePassphrase(3));

	// Success modal / Copy credential dialog
	let issuedCredential = $state<{
		email: string;
		name: string;
		role: string;
		plainPassword: string;
		isNew: boolean;
	} | null>(null);

	let copied = $state(false);
	let busy = $state(false);
	let errorMessage = $state('');

	function refreshGeneratedPassword() {
		generatedPassword = generateReadablePassphrase(3);
	}

	function generateComplexPassword() {
		generatedPassword = generateHighEntropyPassword(16);
	}

	async function handleIssueNew() {
		if (!issueMutation || !token || busy) return;
		busy = true;
		errorMessage = '';
		try {
			const res = await issueMutation({
				token,
				email: newEmail,
				name: newName,
				role: newRole,
				customPassword: generatedPassword,
			});
			issuedCredential = res;
			showCreateModal = false;
			newEmail = '';
			newName = '';
			newRole = 'waiter';
			refreshGeneratedPassword();
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : 'Failed to issue staff credentials';
		} finally {
			busy = false;
		}
	}

	async function handleRotate(userId: Id<'adminUsers'>, name: string, email: string) {
		if (!issueMutation || !token || busy) return;
		const confirmRotate = browser ? window.confirm(`Generate and issue a fresh password for ${name} (${email})? Existing sessions will be signed out.`) : false;
		if (!confirmRotate) return;

		busy = true;
		errorMessage = '';
		try {
			const pwd = generateReadablePassphrase(3);
			const res = await issueMutation({
				token,
				targetUserId: userId,
				customPassword: pwd,
			});
			issuedCredential = res;
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : 'Failed to rotate password';
		} finally {
			busy = false;
		}
	}

	async function handleDelete(userId: Id<'adminUsers'>, name: string) {
		if (!deleteMutation || !token || busy) return;
		const confirmDelete = browser ? window.confirm(`Delete staff account for ${name}?`) : false;
		if (!confirmDelete) return;

		busy = true;
		try {
			await deleteMutation({ token, id: userId });
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : 'Failed to delete staff user';
		} finally {
			busy = false;
		}
	}

	async function copyToClipboard(text: string) {
		if (browser) {
			await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => { copied = false; }, 2000);
		}
	}
</script>

<svelte:head>
	<title>{$t.adminNavStaff} — Fulala Admin</title>
</svelte:head>

<div class="staff-page">
	<header class="page-header">
		<div>
			<div class="badge-row">
				<span class="security-pill">CENTRALIZED CREDENTIAL MANAGEMENT</span>
				<span class="d20-pill">PBKDF2-HMAC-SHA256 (210k)</span>
			</div>
			<h1>{$t.adminNavStaff}</h1>
			<p class="subtitle">
				One-click password issuance and role administration. Staff credentials are generated and never typed or guessed.
			</p>
		</div>
		<button class="primary-btn" on:click={() => (showCreateModal = true)}>+ Issue Staff Credential</button>
	</header>

	{#if errorMessage}
		<div class="error-banner">{errorMessage}</div>
	{/if}

	<!-- Staff Directory Grid -->
	<section class="staff-grid">
		{#each staffList as user (user._id)}
			<div class="staff-card" class:inactive={!user.isActive}>
				<div class="card-header">
					<div class="user-avatar" class:owner={user.role === 'owner'} class:manager={user.role === 'manager'}>
						{user.name.charAt(0).toUpperCase()}
					</div>
					<div class="user-info">
						<h3 class="user-name">{user.name}</h3>
						<p class="user-email">{user.email}</p>
					</div>
					<span class="role-badge {user.role}">{user.role}</span>
				</div>

				<div class="card-meta">
					<div class="meta-row">
						<span class="meta-lbl">Last Active:</span>
						<span class="meta-val">
							{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('cs-CZ') : 'Never (New Account)'}
						</span>
					</div>
					<div class="meta-row">
						<span class="meta-lbl">Created:</span>
						<span class="meta-val">{new Date(user.createdAt).toLocaleDateString('cs-CZ')}</span>
					</div>
				</div>

				<div class="card-actions">
					<button class="action-btn rotate" on:click={() => handleRotate(user._id, user.name, user.email)}>
						🔄 Rotate Password
					</button>
					{#if user.role !== 'owner'}
						<button class="action-btn delete" on:click={() => handleDelete(user._id, user.name)}>
							🗑 Delete
						</button>
					{/if}
				</div>
			</div>
		{/each}
	</section>

	<!-- Create Staff Modal -->
	{#if showCreateModal}
		<div class="modal-backdrop" on:click={() => (showCreateModal = false)}>
			<div class="modal-content" on:click|stopPropagation>
				<div class="modal-header">
					<h2>Issue Staff Credentials</h2>
					<button class="close-btn" on:click={() => (showCreateModal = false)}>✕</button>
				</div>

				<form on:submit|preventDefault={handleIssueNew} class="modal-form">
					<div class="form-group">
						<label for="staff-name">Staff Full Name</label>
						<input id="staff-name" type="text" bind:value={newName} placeholder="e.g. Petr Svoboda" required />
					</div>

					<div class="form-group">
						<label for="staff-email">Login Email</label>
						<input id="staff-email" type="email" bind:value={newEmail} placeholder="staff@fulala.cz" required />
					</div>

					<div class="form-group">
						<label for="staff-role">Role Tier (Server-Gated)</label>
						<select id="staff-role" bind:value={newRole}>
							<option value="waiter">Waiter (Order entry, KDS service, Table view)</option>
							<option value="kitchen">Kitchen (KDS preparation board only)</option>
							<option value="manager">Manager (Menu, refunds, voids, history, calendar)</option>
							<option value="owner">Owner (Full control &amp; superadmin credentials)</option>
						</select>
					</div>

					<div class="form-group">
						<label for="staff-pwd">Generated Secure Passphrase (D20)</label>
						<div class="pwd-input-group">
							<input id="staff-pwd" type="text" bind:value={generatedPassword} class="pwd-input" readonly />
							<button type="button" class="gen-btn" on:click={refreshGeneratedPassword} title="Generate new memorable passphrase">🔄 Readable</button>
							<button type="button" class="gen-btn" on:click={generateComplexPassword} title="Generate high-entropy 16-char password">⚡ Complex</button>
						</div>
						<p class="pwd-hint">Password will be hashed immediately with PBKDF2-HMAC-SHA256 (210,000 rounds).</p>
					</div>

					<div class="modal-actions">
						<button type="button" class="btn-cancel" on:click={() => (showCreateModal = false)}>Cancel</button>
						<button type="submit" class="btn-submit" disabled={busy}>
							{busy ? 'Issuing…' : 'Issue & View Credential'}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	<!-- Issued Credential Dialog (One-Time Display) -->
	{#if issuedCredential}
		<div class="modal-backdrop" on:click={() => (issuedCredential = null)}>
			<div class="modal-content credential-dialog" on:click|stopPropagation>
				<div class="modal-header">
					<h2>✅ Credential Issued Successfully</h2>
					<button class="close-btn" on:click={() => (issuedCredential = null)}>✕</button>
				</div>

				<div class="credential-body">
					<p class="one-time-notice">
						Copy this credential now. For security, passwords are stored as PBKDF2 one-way hashes and cannot be shown again.
					</p>

					<div class="credential-card">
						<div class="cred-row">
							<span class="cred-lbl">Name:</span>
							<span class="cred-val">{issuedCredential.name}</span>
						</div>
						<div class="cred-row">
							<span class="cred-lbl">Email:</span>
							<span class="cred-val font-mono">{issuedCredential.email}</span>
						</div>
						<div class="cred-row">
							<span class="cred-lbl">Role:</span>
							<span class="cred-val font-bold">{issuedCredential.role}</span>
						</div>
						<div class="cred-row password-highlight">
							<span class="cred-lbl">Password:</span>
							<span class="cred-val font-mono password-text">{issuedCredential.plainPassword}</span>
						</div>
					</div>

					<div class="copy-actions">
						<button
							class="copy-btn"
							on:click={() => copyToClipboard(`Fulala Staff Login:\nEmail: ${issuedCredential?.email}\nPassword: ${issuedCredential?.plainPassword}\nRole: ${issuedCredential?.role}\nURL: https://menu.fulala.cz/admin/login`)}
						>
							{copied ? '✓ Copied to Clipboard!' : '📋 Copy Login Details'}
						</button>
						<button class="done-btn" on:click={() => (issuedCredential = null)}>Done</button>
					</div>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.staff-page { max-width: 1100px; margin: 0 auto; padding-bottom: 40px; }
	.page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 24px; }
	.badge-row { display: flex; gap: 8px; margin-bottom: 6px; }
	.security-pill { font-size: 0.65rem; font-weight: 800; background: #0f172a; color: #fff; padding: 2px 8px; border-radius: 4px; letter-spacing: 0.05em; }
	.d20-pill { font-size: 0.65rem; font-weight: 700; background: #ecfdf5; color: #047857; padding: 2px 8px; border-radius: 4px; }
	h1 { margin: 0 0 4px; font-size: 1.6rem; font-weight: 700; color: #111; }
	.subtitle { margin: 0; font-size: 0.875rem; color: #666; max-width: 600px; }

	.primary-btn { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; transition: background 0.15s; }
	.primary-btn:hover { background: #1d4ed8; }

	.error-banner { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; font-size: 0.875rem; }

	.staff-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 18px; }
	.staff-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px; box-shadow: 0 1px 3px rgba(0,0,0,0.03); display: flex; flex-direction: column; justify-content: space-between; }
	.card-header { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
	.user-avatar { width: 42px; height: 42px; border-radius: 50%; background: #e0e7ff; color: #3730a3; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1.1rem; flex-shrink: 0; }
	.user-avatar.owner { background: #fee2e2; color: #991b1b; }
	.user-avatar.manager { background: #fef3c7; color: #92400e; }
	.user-info { flex: 1; min-width: 0; }
	.user-name { margin: 0; font-size: 1rem; font-weight: 600; color: #111; }
	.user-email { margin: 2px 0 0; font-size: 0.75rem; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: ui-monospace, monospace; }

	.role-badge { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; padding: 3px 8px; border-radius: 6px; letter-spacing: 0.04em; }
	.role-badge.owner { background: #fee2e2; color: #991b1b; }
	.role-badge.manager { background: #fef3c7; color: #92400e; }
	.role-badge.waiter { background: #e0e7ff; color: #3730a3; }
	.role-badge.kitchen { background: #f3f4f6; color: #374151; }

	.card-meta { background: #f9fafb; border-radius: 8px; padding: 10px 12px; margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; font-size: 0.75rem; }
	.meta-row { display: flex; justify-content: space-between; }
	.meta-lbl { color: #6b7280; }
	.meta-val { color: #111; font-weight: 500; }

	.card-actions { display: flex; gap: 8px; }
	.action-btn { flex: 1; border: 1px solid #e5e7eb; background: #fff; border-radius: 6px; padding: 6px 10px; font-size: 0.75rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
	.action-btn.rotate:hover { background: #f0fdf4; border-color: #86efac; color: #166534; }
	.action-btn.delete { flex: 0 0 auto; color: #dc2626; }
	.action-btn.delete:hover { background: #fef2f2; border-color: #fca5a5; }

	.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 100; display: flex; align-items: center; justify-content: center; padding: 20px; }
	.modal-content { background: #fff; border-radius: 12px; width: 100%; max-width: 480px; padding: 24px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1); }
	.modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
	.modal-header h2 { margin: 0; font-size: 1.25rem; font-weight: 700; }
	.close-btn { border: none; background: #f3f4f6; border-radius: 50%; width: 28px; height: 28px; cursor: pointer; }

	.modal-form { display: flex; flex-direction: column; gap: 16px; }
	.form-group { display: flex; flex-direction: column; gap: 6px; }
	.form-group label { font-size: 0.8rem; font-weight: 600; color: #374151; }
	.form-group input, .form-group select { border: 1px solid #d1d5db; border-radius: 6px; padding: 8px 12px; font-size: 0.875rem; outline: none; }
	.pwd-input-group { display: flex; gap: 6px; }
	.pwd-input { flex: 1; font-family: ui-monospace, monospace; background: #f9fafb; font-weight: 600; }
	.gen-btn { border: 1px solid #e5e7eb; background: #fff; border-radius: 6px; padding: 0 10px; font-size: 0.75rem; cursor: pointer; }
	.pwd-hint { margin: 0; font-size: 0.7rem; color: #6b7280; }

	.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
	.btn-cancel { border: 1px solid #d1d5db; background: #fff; border-radius: 6px; padding: 8px 14px; font-size: 0.875rem; cursor: pointer; }
	.btn-submit { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 8px 16px; font-size: 0.875rem; font-weight: 600; cursor: pointer; }

	.one-time-notice { font-size: 0.8rem; color: #92400e; background: #fef3c7; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 12px; margin-bottom: 16px; }
	.credential-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px; font-size: 0.875rem; }
	.cred-row { display: flex; justify-content: space-between; }
	.cred-lbl { color: #64748b; font-weight: 500; }
	.cred-val { color: #0f172a; }
	.password-highlight { background: #f1f5f9; padding: 6px 8px; border-radius: 6px; border: 1px dashed #94a3b8; }
	.password-text { color: #0284c7; font-weight: 700; }

	.copy-actions { display: flex; gap: 10px; }
	.copy-btn { flex: 1; background: #16a34a; color: #fff; border: none; border-radius: 6px; padding: 10px; font-weight: 600; cursor: pointer; font-size: 0.875rem; }
	.done-btn { border: 1px solid #cbd5e1; background: #fff; border-radius: 6px; padding: 10px 16px; cursor: pointer; font-size: 0.875rem; }
</style>

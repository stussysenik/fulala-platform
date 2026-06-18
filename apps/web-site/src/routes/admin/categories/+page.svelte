<script lang="ts">
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$canonical/_generated/api';
  import { AdminHeader } from '$lib/components/admin';
  import { Button, Input, Card, Dialog } from '$lib/components/ui';

  // Convex client for mutations
  const client = useConvexClient();

  // Reads come from the canonical kernel: `menu.listCategories` returns active
  // categories sorted by `sortOrder`. (The old page called api.categories.list /
  // .create / .update / .remove — none of which exist — so every query looped on
  // FunctionPathNotFound and the page rendered blank. Writes now go through
  // `menuAdmin.*`, the menu write surface.)
  const categoriesQuery = useQuery(api.menu.listCategories, () => ({}));

  // State
  let showCreateDialog = $state(false);
  let showEditDialog = $state(false);
  let showDeleteDialog = $state(false);
  let selectedCategory = $state<NonNullable<typeof categoriesQuery.data>[number] | null>(null);
  let errorMessage = $state('');

  // Form state — mirrors the real `categories` schema: `name` is the internal
  // label, `displayName` is what guests see, `subtitle` is an optional tagline.
  let formData = $state({
    name: '',
    displayName: '',
    subtitle: '',
  });

  function openCreateDialog() {
    formData = { name: '', displayName: '', subtitle: '' };
    errorMessage = '';
    showCreateDialog = true;
  }

  function openEditDialog(category: NonNullable<typeof selectedCategory>) {
    selectedCategory = category;
    formData = {
      name: category.name,
      displayName: category.displayName || '',
      subtitle: category.subtitle || '',
    };
    errorMessage = '';
    showEditDialog = true;
  }

  function openDeleteDialog(category: NonNullable<typeof selectedCategory>) {
    selectedCategory = category;
    errorMessage = '';
    showDeleteDialog = true;
  }

  async function handleCreate() {
    errorMessage = '';
    try {
      await client.mutation(api.menuAdmin.createCategory, {
        name: formData.name,
        displayName: formData.displayName || formData.name,
        subtitle: formData.subtitle || undefined,
      });
      showCreateDialog = false;
    } catch (e) {
      errorMessage = e instanceof Error ? e.message : 'Failed to create category';
    }
  }

  async function handleUpdate() {
    if (!selectedCategory) return;
    errorMessage = '';
    try {
      await client.mutation(api.menuAdmin.updateCategory, {
        id: selectedCategory._id,
        name: formData.name,
        displayName: formData.displayName || formData.name,
        subtitle: formData.subtitle || undefined,
      });
      showEditDialog = false;
      selectedCategory = null;
    } catch (e) {
      errorMessage = e instanceof Error ? e.message : 'Failed to update category';
    }
  }

  async function handleDelete() {
    if (!selectedCategory) return;
    errorMessage = '';
    try {
      await client.mutation(api.menuAdmin.deleteCategory, { id: selectedCategory._id });
      showDeleteDialog = false;
      selectedCategory = null;
    } catch (e) {
      // The backend refuses to orphan menu items — surface its message instead
      // of silently swallowing the rejection.
      errorMessage = e instanceof Error ? e.message : 'Failed to delete category';
    }
  }
</script>

<svelte:head>
  <title>Categories - FULALA Admin</title>
</svelte:head>

<AdminHeader
  title="Categories"
  subtitle="Organize your menu items"
  breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Categories' }]}
>
  {#snippet actions()}
    <Button onclick={openCreateDialog}>
      <svg class="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      Add Category
    </Button>
  {/snippet}
</AdminHeader>

<!-- Categories Grid -->
<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
  {#if categoriesQuery.data === undefined}
    {#each Array(6) as _}
      <Card>
        <div class="animate-pulse">
          <div class="h-6 w-1/2 rounded bg-neutral-200"></div>
          <div class="mt-2 h-4 w-3/4 rounded bg-neutral-200"></div>
        </div>
      </Card>
    {/each}
  {:else if categoriesQuery.data.length === 0}
    <div class="col-span-full">
      <Card class="py-12 text-center">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100">
          <svg class="h-6 w-6 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
          </svg>
        </div>
        <h3 class="text-lg font-medium text-neutral-900">No categories yet</h3>
        <p class="mt-1 text-neutral-500">Create your first category to organize menu items</p>
        <Button class="mt-4" onclick={openCreateDialog}>Add Category</Button>
      </Card>
    </div>
  {:else}
    {#each categoriesQuery.data as category, index}
      <Card
        interactive
        onclick={() => openEditDialog(category)}
        class="group"
      >
        <div class="flex items-start justify-between">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-fulala-red/10 text-fulala-red font-bold">
              {index + 1}
            </div>
            <div>
              <h3 class="font-medium text-neutral-900">{category.displayName || category.name}</h3>
              <p class="text-sm text-neutral-500">{category.name}</p>
            </div>
          </div>
          <div class="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              class="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
              onclick={(e) => { e.stopPropagation(); openEditDialog(category); }}
            >
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              class="rounded p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
              onclick={(e) => { e.stopPropagation(); openDeleteDialog(category); }}
            >
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
        {#if category.subtitle}
          <p class="mt-3 text-sm text-neutral-600">{category.subtitle}</p>
        {/if}
      </Card>
    {/each}
  {/if}
</div>

<!-- Create Dialog -->
<Dialog
  bind:open={showCreateDialog}
  title="Add Category"
  description="Create a new category to organize menu items"
>
  <form onsubmit={(e) => { e.preventDefault(); handleCreate(); }} class="space-y-4">
    <Input
      label="Display name"
      placeholder="e.g., Dumplings"
      bind:value={formData.displayName}
      hint="What guests see on the menu"
      required
    />

    <Input
      label="Internal name"
      placeholder="e.g., dumplings"
      bind:value={formData.name}
      hint="Canonical label used internally"
      required
    />

    <div>
      <label class="mb-1.5 block text-sm font-medium text-neutral-700">Subtitle (optional)</label>
      <textarea
        class="w-full rounded-lg border border-neutral-300 px-3 py-2 focus:border-fulala-red focus:outline-none focus:ring-2 focus:ring-fulala-red focus:ring-offset-1"
        rows="2"
        placeholder="Short tagline shown under the category..."
        bind:value={formData.subtitle}
      ></textarea>
    </div>

    {#if errorMessage}
      <p class="text-sm text-red-600">{errorMessage}</p>
    {/if}
  </form>

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showCreateDialog = false)}>Cancel</Button>
    <Button onclick={handleCreate}>Create Category</Button>
  {/snippet}
</Dialog>

<!-- Edit Dialog -->
<Dialog
  bind:open={showEditDialog}
  title="Edit Category"
>
  <form onsubmit={(e) => { e.preventDefault(); handleUpdate(); }} class="space-y-4">
    <Input
      label="Display name"
      bind:value={formData.displayName}
      hint="What guests see on the menu"
      required
    />

    <Input
      label="Internal name"
      bind:value={formData.name}
      hint="Canonical label used internally"
      required
    />

    <div>
      <label class="mb-1.5 block text-sm font-medium text-neutral-700">Subtitle (optional)</label>
      <textarea
        class="w-full rounded-lg border border-neutral-300 px-3 py-2 focus:border-fulala-red focus:outline-none focus:ring-2 focus:ring-fulala-red focus:ring-offset-1"
        rows="2"
        bind:value={formData.subtitle}
      ></textarea>
    </div>

    {#if errorMessage}
      <p class="text-sm text-red-600">{errorMessage}</p>
    {/if}
  </form>

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showEditDialog = false)}>Cancel</Button>
    <Button onclick={handleUpdate}>Save Changes</Button>
  {/snippet}
</Dialog>

<!-- Delete Dialog -->
<Dialog
  bind:open={showDeleteDialog}
  title="Delete Category"
  description="Categories with menu items can't be deleted until those items are reassigned."
  size="sm"
>
  {#if selectedCategory}
    <p class="text-neutral-600">
      You are about to delete <strong>{selectedCategory.displayName || selectedCategory.name}</strong>.
    </p>
  {/if}

  {#if errorMessage}
    <p class="mt-3 text-sm text-red-600">{errorMessage}</p>
  {/if}

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showDeleteDialog = false)}>Cancel</Button>
    <Button variant="danger" onclick={handleDelete}>Delete</Button>
  {/snippet}
</Dialog>

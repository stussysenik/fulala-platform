<script lang="ts">
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$canonical/_generated/api';
  import { AdminHeader } from '$lib/components/admin';
  import { Button, Input, Select, Card, Badge, Dialog, DataTable } from '$lib/components/ui';
  import type { Id } from '$canonical/_generated/dataModel';

  // Convex client for mutations
  const client = useConvexClient();

  // Queries — canonical backend. `getMenuItems` returns ALL items (available or
  // not) with an on-read `imageUrl` resolved from the media registry, which is
  // exactly what an admin surface needs. `listCategories` returns active
  // categories. (The old page called api.menu.list / api.categories.list, which
  // don't exist — every subscription resolved to FunctionPathNotFound, so the
  // page rendered blank.)
  const menuItemsQuery = useQuery(api.menu.getMenuItems, () => ({}));
  const categoriesQuery = useQuery(api.menu.listCategories, () => ({}));

  // All money is stored as integer cents (haléř). The form edits whole Kč for
  // sanity; we convert at the mutation boundary.
  function czk(cents: number): string {
    return (cents / 100).toLocaleString('cs-CZ') + ' Kč';
  }

  // State
  let showCreateDialog = $state(false);
  let showEditDialog = $state(false);
  let showDeleteDialog = $state(false);
  let selectedItem = $state<NonNullable<typeof menuItemsQuery.data>[number] | null>(null);
  let searchQuery = $state('');
  let categoryFilter = $state('all');
  let saving = $state(false);

  // Form state — `priceKc` is whole crowns; converted to cents on save.
  let formData = $state({
    name: '',
    description: '',
    priceKc: 0,
    categoryId: '' as string,
    isAvailable: true,
  });

  // categoryId → display name, for rendering an item's category label.
  const categoryNameById = $derived.by(() => {
    const map = new Map<string, string>();
    for (const c of categoriesQuery.data ?? []) {
      map.set(c._id, c.displayName || c.name);
    }
    return map;
  });

  // Filter menu items (name/description search + category filter).
  const filteredItems = $derived.by(() => {
    const menuItems = menuItemsQuery.data;
    if (!menuItems) return [];
    const q = searchQuery.toLowerCase();
    return menuItems.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'all' || item.categoryId === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  });

  // Category options for the filter dropdown (value = category _id).
  const categoryOptions = $derived.by(() => {
    const base = [{ value: 'all', label: 'All Categories' }];
    const cats = categoriesQuery.data ?? [];
    return [...base, ...cats.map((c) => ({ value: c._id as string, label: c.displayName || c.name }))];
  });

  const categoryOptionsForForm = $derived.by(() =>
    (categoriesQuery.data ?? []).map((c) => ({ value: c._id as string, label: c.displayName || c.name }))
  );

  function openCreateDialog() {
    const categories = categoriesQuery.data;
    formData = {
      name: '',
      description: '',
      priceKc: 0,
      categoryId: (categories?.[0]?._id as string) || '',
      isAvailable: true,
    };
    showCreateDialog = true;
  }

  function openEditDialog(item: NonNullable<typeof selectedItem>) {
    selectedItem = item;
    formData = {
      name: item.name,
      description: item.description ?? '',
      priceKc: Math.round(item.price / 100),
      categoryId: item.categoryId as string,
      isAvailable: item.isAvailable,
    };
    showEditDialog = true;
  }

  function openDeleteDialog(item: NonNullable<typeof selectedItem>) {
    selectedItem = item;
    showDeleteDialog = true;
  }

  async function handleCreate() {
    if (!formData.name || !formData.categoryId) return;
    saving = true;
    try {
      await client.mutation(api.menuAdmin.createMenuItem, {
        name: formData.name,
        description: formData.description || undefined,
        price: Math.round(formData.priceKc * 100),
        categoryId: formData.categoryId as Id<'categories'>,
        isAvailable: formData.isAvailable,
        editor: 'admin',
      });
      showCreateDialog = false;
    } finally {
      saving = false;
    }
  }

  async function handleUpdate() {
    if (!selectedItem) return;
    saving = true;
    try {
      await client.mutation(api.menuAdmin.updateMenuItem, {
        id: selectedItem._id,
        name: formData.name,
        description: formData.description || undefined,
        price: Math.round(formData.priceKc * 100),
        categoryId: formData.categoryId as Id<'categories'>,
        isAvailable: formData.isAvailable,
        editor: 'admin',
      });
      showEditDialog = false;
      selectedItem = null;
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    if (!selectedItem) return;
    saving = true;
    try {
      await client.mutation(api.menuAdmin.deleteMenuItem, { id: selectedItem._id, editor: 'admin' });
      showDeleteDialog = false;
      selectedItem = null;
    } finally {
      saving = false;
    }
  }

  type MenuRow = NonNullable<typeof menuItemsQuery.data>[number];

  // Table columns. `render` is a per-column snippet (item, index) — defined in
  // the markup below. `columns` is $derived so those snippet references resolve
  // at render time (when the markup snippets are in scope).
  const columns = $derived([
    { key: 'name', label: 'Item', sortable: true, render: nameCell },
    { key: 'category', label: 'Category', sortable: true, render: categoryCell },
    { key: 'price', label: 'Price', sortable: true, align: 'right' as const, render: priceCell },
    { key: 'isAvailable', label: 'Status', render: statusCell },
    { key: 'actions', label: '', render: actionsCell },
  ]);
</script>

<svelte:head>
  <title>Menu Management - FULALA Admin</title>
</svelte:head>

<AdminHeader
  title="Menu Management"
  subtitle="Manage your menu items and categories"
  breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Menu' }]}
>
  {#snippet actions()}
    <Button onclick={openCreateDialog}>
      <svg class="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      Add Item
    </Button>
  {/snippet}
</AdminHeader>

<!-- Filters -->
<Card class="mb-6">
  <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex flex-1 gap-4">
      <div class="max-w-xs flex-1">
        <Input
          type="search"
          placeholder="Search menu items..."
          bind:value={searchQuery}
        />
      </div>
      <div class="w-48">
        <Select
          options={categoryOptions}
          bind:value={categoryFilter}
        />
      </div>
    </div>
    <p class="text-sm text-neutral-500">
      {filteredItems.length} items
    </p>
  </div>
</Card>

<!-- Per-column cell renderers (referenced from `columns` above). -->
{#snippet nameCell(item: MenuRow)}
  <div class="flex items-center gap-3">
    {#if item.imageUrl}
      <img src={item.imageUrl} alt={item.name} class="h-10 w-10 rounded-lg object-cover" />
    {:else}
      <div class="h-10 w-10 rounded-lg bg-neutral-100 flex items-center justify-center">
        <span class="text-lg">🥟</span>
      </div>
    {/if}
    <div>
      <p class="font-medium text-neutral-900">{item.name}</p>
      <p class="text-sm text-neutral-500 line-clamp-1">{item.nameLocal ?? item.description ?? ''}</p>
    </div>
  </div>
{/snippet}

{#snippet categoryCell(item: MenuRow)}
  <Badge variant="default">{categoryNameById.get(item.categoryId) ?? '—'}</Badge>
{/snippet}

{#snippet priceCell(item: MenuRow)}
  <span class="font-medium tabular-nums">{czk(item.price)}</span>
{/snippet}

{#snippet statusCell(item: MenuRow)}
  <Badge variant={item.isAvailable ? 'success' : 'danger'} dot>
    {item.isAvailable ? 'Available' : 'Unavailable'}
  </Badge>
{/snippet}

{#snippet actionsCell(item: MenuRow)}
  <div class="flex items-center gap-2" onclick={(e) => e.stopPropagation()}>
    <button
      class="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
      onclick={() => openEditDialog(item)}
    >
      <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    </button>
    <button
      class="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-600"
      onclick={() => openDeleteDialog(item)}
    >
      <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </button>
  </div>
{/snippet}

<!-- Menu Items Table -->
<DataTable
  data={filteredItems}
  {columns}
  loading={menuItemsQuery.data === undefined}
  emptyMessage="No menu items found"
  hoverable
  onRowClick={(item) => openEditDialog(item)}
/>

<!-- Create Dialog -->
<Dialog
  bind:open={showCreateDialog}
  title="Add Menu Item"
  description="Create a new item for your menu"
>
  <form onsubmit={(e) => { e.preventDefault(); handleCreate(); }} class="space-y-4">
    <Input
      label="Name"
      placeholder="e.g., Pork Dumplings"
      bind:value={formData.name}
      required
    />

    <div>
      <label class="mb-1.5 block text-sm font-medium text-neutral-700">Description</label>
      <textarea
        class="w-full rounded-lg border border-neutral-300 px-3 py-2 focus:border-fulala-red focus:outline-none focus:ring-2 focus:ring-fulala-red focus:ring-offset-1"
        rows="3"
        placeholder="Describe the dish..."
        bind:value={formData.description}
      ></textarea>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <Input
        type="number"
        label="Price (Kč)"
        placeholder="185"
        bind:value={formData.priceKc}
        required
      />
      <Select
        label="Category"
        options={categoryOptionsForForm}
        bind:value={formData.categoryId}
      />
    </div>

    <label class="flex items-center gap-2">
      <input
        type="checkbox"
        bind:checked={formData.isAvailable}
        class="h-4 w-4 rounded border-neutral-300 text-fulala-red focus:ring-fulala-red"
      />
      <span class="text-sm text-neutral-700">Available for ordering</span>
    </label>
  </form>

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showCreateDialog = false)}>Cancel</Button>
    <Button onclick={handleCreate} disabled={saving}>Create Item</Button>
  {/snippet}
</Dialog>

<!-- Edit Dialog -->
<Dialog
  bind:open={showEditDialog}
  title="Edit Menu Item"
  description="Update item details"
>
  <form onsubmit={(e) => { e.preventDefault(); handleUpdate(); }} class="space-y-4">
    <Input
      label="Name"
      bind:value={formData.name}
      required
    />

    <div>
      <label class="mb-1.5 block text-sm font-medium text-neutral-700">Description</label>
      <textarea
        class="w-full rounded-lg border border-neutral-300 px-3 py-2 focus:border-fulala-red focus:outline-none focus:ring-2 focus:ring-fulala-red focus:ring-offset-1"
        rows="3"
        bind:value={formData.description}
      ></textarea>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <Input
        type="number"
        label="Price (Kč)"
        bind:value={formData.priceKc}
        required
      />
      <Select
        label="Category"
        options={categoryOptionsForForm}
        bind:value={formData.categoryId}
      />
    </div>

    <label class="flex items-center gap-2">
      <input
        type="checkbox"
        bind:checked={formData.isAvailable}
        class="h-4 w-4 rounded border-neutral-300 text-fulala-red focus:ring-fulala-red"
      />
      <span class="text-sm text-neutral-700">Available for ordering</span>
    </label>
  </form>

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showEditDialog = false)}>Cancel</Button>
    <Button onclick={handleUpdate} disabled={saving}>Save Changes</Button>
  {/snippet}
</Dialog>

<!-- Delete Dialog -->
<Dialog
  bind:open={showDeleteDialog}
  title="Delete Menu Item"
  description="Are you sure you want to delete this item? This action cannot be undone."
  size="sm"
>
  {#if selectedItem}
    <p class="text-neutral-600">
      You are about to delete <strong>{selectedItem.name}</strong>.
    </p>
  {/if}

  {#snippet footer()}
    <Button variant="ghost" onclick={() => (showDeleteDialog = false)}>Cancel</Button>
    <Button variant="danger" onclick={handleDelete} disabled={saving}>Delete</Button>
  {/snippet}
</Dialog>

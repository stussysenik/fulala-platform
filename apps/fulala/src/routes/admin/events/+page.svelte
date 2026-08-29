<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import MenuCardPreview from '$lib/components/admin/MenuCardPreview.svelte';
	import { t } from '$lib/i18n/store';

	// Tab state
	let activeTab: 'events' | 'catering' | 'schools' = 'events';

	// Queries
	const eventPackagesQuery = browser ? useQuery(api.events.getEventPackages, {}) : null;
	const cateringMenusQuery = browser ? useQuery(api.events.getCateringMenus, {}) : null;
	const schoolMealsQuery = browser ? useQuery(api.events.getSchoolMeals, {}) : null;
	// Full menu (categories with items) feeds the dish picker in every form.
	const fullMenuQuery = browser ? useQuery(api.menu.getFullMenu) : null;

	$: eventPackages = $eventPackagesQuery ?? [];
	$: cateringMenus = $cateringMenusQuery ?? [];
	$: schoolMeals = $schoolMealsQuery ?? [];
	$: menuCategories = $fullMenuQuery ?? [];
	$: itemNameById = new Map(
		menuCategories.flatMap((c: any) =>
			c.items.map((i: any) => [i._id, i.nameLocal || i.name])
		)
	);

	// --- Dish picker -----------------------------------------------------------
	// One selection buffer shared by whichever form is open (only one form is
	// ever open at a time); plain checkboxes, the menu composes the package.
	let pickedItemIds: string[] = [];

	function toggleItem(id: string) {
		pickedItemIds = pickedItemIds.includes(id)
			? pickedItemIds.filter((x) => x !== id)
			: [...pickedItemIds, id];
	}

	function pickedNames(ids: string[]): string {
		return ids.map((id) => itemNameById.get(id) ?? '?').join(', ');
	}

	// Mutations
	const createEventPackage = browser ? useAdminMutation(api.events.createEventPackage) : null;
	const updateEventPackage = browser ? useAdminMutation(api.events.updateEventPackage) : null;
	const deleteEventPackage = browser ? useAdminMutation(api.events.deleteEventPackage) : null;

	const createCateringMenu = browser ? useAdminMutation(api.events.createCateringMenu) : null;
	const updateCateringMenu = browser ? useAdminMutation(api.events.updateCateringMenu) : null;
	const deleteCateringMenu = browser ? useAdminMutation(api.events.deleteCateringMenu) : null;

	const createSchoolMeal = browser ? useAdminMutation(api.events.createSchoolMeal) : null;
	const updateSchoolMeal = browser ? useAdminMutation(api.events.updateSchoolMeal) : null;
	const deleteSchoolMeal = browser ? useAdminMutation(api.events.deleteSchoolMeal) : null;

	// Toast
	let toast: { message: string; type: 'success' | 'error' } | null = null;

	function showToast(message: string, type: 'success' | 'error' = 'success') {
		toast = { message, type };
		setTimeout(() => (toast = null), 3000);
	}

	// Event form — one form handles create AND edit; editingEventId decides.
	let showEventForm = false;
	let editingEventId: string | null = null;
	const emptyEventForm = () => ({
		name: '',
		description: '',
		minGuests: 10,
		maxGuests: 50,
		pricePerPerson: 2500,
		depositRequired: 5000,
		isActive: true,
	});
	let eventFormData = emptyEventForm();

	function openEventForm(pkg: any = null) {
		editingEventId = pkg?._id ?? null;
		eventFormData = pkg
			? {
					name: pkg.name,
					description: pkg.description ?? '',
					minGuests: pkg.minGuests,
					maxGuests: pkg.maxGuests,
					pricePerPerson: pkg.pricePerPerson,
					depositRequired: pkg.depositRequired,
					isActive: pkg.isActive,
				}
			: emptyEventForm();
		pickedItemIds = pkg ? [...pkg.includedItems] : [];
		showEventForm = true;
	}

	async function handleSubmitEventPackage() {
		try {
			if (editingEventId) {
				await updateEventPackage?.({
					id: editingEventId as any,
					...eventFormData,
					includedItems: pickedItemIds as any,
				});
				showToast($t.acEvEventUpdated);
			} else {
				await createEventPackage?.({
					...eventFormData,
					includedItems: pickedItemIds as any,
				});
				showToast($t.acEvEventCreated);
			}
			showEventForm = false;
			editingEventId = null;
			eventFormData = emptyEventForm();
			pickedItemIds = [];
		} catch (error) {
			showToast($t.acEvEventSaveFailed, 'error');
		}
	}

	async function handleToggleEventActive(id: string, isActive: boolean) {
		if (!updateEventPackage) return;
		try {
			await updateEventPackage({ id: id as any, isActive: !isActive });
			showToast(isActive ? $t.acEvPackageDeactivated : $t.acEvPackageActivated);
		} catch (error) {
			showToast($t.acEvPackageUpdateFailed, 'error');
		}
	}

	async function handleDeleteEvent(id: string) {
		if (!deleteEventPackage || !confirm($t.acEvDeleteEventConfirm)) return;
		try {
			await deleteEventPackage({ id: id as any });
			showToast($t.acEvPackageDeleted);
		} catch (error) {
			showToast($t.acEvPackageDeleteFailed, 'error');
		}
	}

	// Catering form
	let showCateringForm = false;
	let editingCateringId: string | null = null;
	const emptyCateringForm = () => ({
		name: '',
		description: '',
		minOrderAmount: 10000,
		deliveryRadius: 20,
		isActive: true,
	});
	let cateringFormData = emptyCateringForm();

	function openCateringForm(menu: any = null) {
		editingCateringId = menu?._id ?? null;
		cateringFormData = menu
			? {
					name: menu.name,
					description: menu.description ?? '',
					minOrderAmount: menu.minOrderAmount,
					deliveryRadius: menu.deliveryRadius ?? 20,
					isActive: menu.isActive,
				}
			: emptyCateringForm();
		pickedItemIds = menu ? [...menu.items] : [];
		showCateringForm = true;
	}

	async function handleSubmitCateringMenu() {
		try {
			if (editingCateringId) {
				await updateCateringMenu?.({
					id: editingCateringId as any,
					...cateringFormData,
					items: pickedItemIds as any,
				});
				showToast($t.acEvCateringUpdated);
			} else {
				await createCateringMenu?.({
					...cateringFormData,
					items: pickedItemIds as any,
				});
				showToast($t.acEvCateringCreated);
			}
			showCateringForm = false;
			editingCateringId = null;
			cateringFormData = emptyCateringForm();
			pickedItemIds = [];
		} catch (error) {
			showToast($t.acEvCateringSaveFailed, 'error');
		}
	}

	async function handleToggleCateringActive(id: string, isActive: boolean) {
		if (!updateCateringMenu) return;
		try {
			await updateCateringMenu({ id: id as any, isActive: !isActive });
			showToast(isActive ? $t.acEvMenuDeactivated : $t.acEvMenuActivated);
		} catch (error) {
			showToast($t.acEvMenuUpdateFailed, 'error');
		}
	}

	async function handleDeleteCatering(id: string) {
		if (!deleteCateringMenu || !confirm($t.acEvDeleteCateringConfirm)) return;
		try {
			await deleteCateringMenu({ id: id as any });
			showToast($t.acEvMenuDeleted);
		} catch (error) {
			showToast($t.acEvMenuDeleteFailed, 'error');
		}
	}

	// School meal form
	let showSchoolForm = false;
	let editingSchoolId: string | null = null;
	let schoolFormData = {
		weekNumber: 1,
		year: new Date().getFullYear(),
		dayOfWeek: 'monday' as 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday',
		pricePerMeal: 1500,
		isActive: true,
	};

	function openSchoolForm(meal: any = null) {
		editingSchoolId = meal?._id ?? null;
		if (meal) {
			schoolFormData = {
				weekNumber: meal.weekNumber,
				year: meal.year,
				dayOfWeek: meal.dayOfWeek,
				pricePerMeal: meal.pricePerMeal,
				isActive: meal.isActive,
			};
		}
		pickedItemIds = meal ? [...meal.items] : [];
		showSchoolForm = true;
	}

	$: daysOfWeek = [
		{ value: 'monday', label: $t.acEvMonday },
		{ value: 'tuesday', label: $t.acEvTuesday },
		{ value: 'wednesday', label: $t.acEvWednesday },
		{ value: 'thursday', label: $t.acEvThursday },
		{ value: 'friday', label: $t.acEvFriday },
	];

	async function handleSubmitSchoolMeal() {
		try {
			if (editingSchoolId) {
				await updateSchoolMeal?.({
					id: editingSchoolId as any,
					...schoolFormData,
					items: pickedItemIds as any,
				});
				showToast($t.acEvSchoolUpdated);
			} else {
				await createSchoolMeal?.({
					...schoolFormData,
					items: pickedItemIds as any,
				});
				showToast($t.acEvSchoolCreated);
			}
			showSchoolForm = false;
			editingSchoolId = null;
			pickedItemIds = [];
		} catch (error: any) {
			showToast(error.message || $t.acEvSchoolSaveFailed, 'error');
		}
	}

	async function handleToggleSchoolActive(id: string, isActive: boolean) {
		if (!updateSchoolMeal) return;
		try {
			await updateSchoolMeal({ id: id as any, isActive: !isActive });
			showToast(isActive ? $t.acEvMealDeactivated : $t.acEvMealActivated);
		} catch (error) {
			showToast($t.acEvMealUpdateFailed, 'error');
		}
	}

	async function handleDeleteSchoolMeal(id: string) {
		if (!deleteSchoolMeal || !confirm($t.acEvDeleteSchoolConfirm)) return;
		try {
			await deleteSchoolMeal({ id: id as any });
			showToast($t.acEvMealDeleted);
		} catch (error) {
			showToast($t.acEvMealDeleteFailed, 'error');
		}
	}

	function formatPrice(cents: number): string {
		return (cents / 100).toFixed(2);
	}
</script>

<svelte:head>
	<title>{$t.acEvHeadTitle}</title>
</svelte:head>

<div class="events-admin">
	<header class="page-header">
		<h1>{$t.acEvTitle}</h1>
		<p class="subtitle">{$t.acEvSubtitle}</p>
	</header>

	{#if toast}
		<div class="toast" class:error={toast.type === 'error'}>
			{toast.message}
		</div>
	{/if}

	<nav class="tab-nav">
		<button
			class="tab-btn"
			class:active={activeTab === 'events'}
			on:click={() => (activeTab = 'events')}
		>
			{$t.acEvTabEvents}
		</button>
		<button
			class="tab-btn"
			class:active={activeTab === 'catering'}
			on:click={() => (activeTab = 'catering')}
		>
			{$t.acEvTabCatering}
		</button>
		<button
			class="tab-btn"
			class:active={activeTab === 'schools'}
			on:click={() => (activeTab = 'schools')}
		>
			{$t.acEvTabSchools}
		</button>
	</nav>

	<!-- Event Packages Tab -->
	{#if activeTab === 'events'}
		<section class="tab-content">
			<div class="section-header">
				<h2>{$t.acEvTabEvents}</h2>
				<button class="btn primary" on:click={() => openEventForm()}>
					{$t.acEvNewPackage}
				</button>
			</div>

			{#if showEventForm}
				<form class="form-card" on:submit|preventDefault={handleSubmitEventPackage}>
				<div class="form-split">
					<div class="form-main">
					<h3>{editingEventId ? $t.acEvEditEvent : $t.acEvCreateEvent}</h3>
					<div class="form-grid">
						<label class="form-field">
							<span>{$t.acEvPackageName}</span>
							<input type="text" bind:value={eventFormData.name} required />
						</label>
						<label class="form-field full">
							<span>{$t.acEvDescription}</span>
							<textarea bind:value={eventFormData.description} rows="2"></textarea>
						</label>
						<label class="form-field">
							<span>{$t.acEvMinGuests}</span>
							<input type="number" bind:value={eventFormData.minGuests} min="1" />
						</label>
						<label class="form-field">
							<span>{$t.acEvMaxGuests}</span>
							<input type="number" bind:value={eventFormData.maxGuests} min="1" />
						</label>
						<label class="form-field">
							<span>{$t.acEvPricePerson}</span>
							<input type="number" bind:value={eventFormData.pricePerPerson} min="0" />
						</label>
						<label class="form-field">
							<span>{$t.acEvDeposit}</span>
							<input type="number" bind:value={eventFormData.depositRequired} min="0" />
						</label>
					</div>
					<fieldset class="item-picker">
						<legend>{$t.acEvDishesLegend} ({pickedItemIds.length} {$t.acEvPicked})</legend>
						{#each menuCategories as category (category._id)}
							{#if category.items.length > 0}
								<div class="picker-category">
									<h4>{category.displayNameLocal || category.displayName}</h4>
									<div class="picker-grid">
										{#each category.items as item (item._id)}
											<label class="picker-item">
												<input
													type="checkbox"
													checked={pickedItemIds.includes(item._id)}
													on:change={() => toggleItem(item._id)}
												/>
												<span>{item.nameLocal || item.name}</span>
											</label>
										{/each}
									</div>
								</div>
							{/if}
						{/each}
					</fieldset>
					<div class="form-actions">
						<button type="button" class="btn" on:click={() => (showEventForm = false)}>
							{$t.acEvCancel}
						</button>
						<button type="submit" class="btn primary">{editingEventId ? $t.acEvSave : $t.acEvCreate}</button>
					</div>
				</div>
					<MenuCardPreview
						title={eventFormData.name}
						subtitle={`${eventFormData.minGuests}–${eventFormData.maxGuests} ${$t.acEvGuests}`}
						priceLine={`${(eventFormData.pricePerPerson / 100).toFixed(0)} Kč / ${$t.acEvPerson}`}
						{pickedItemIds}
						{menuCategories}
					/>
				</div>
			</form>
			{/if}

			<div class="items-grid">
				{#each eventPackages as pkg}
					<article class="item-card" class:inactive={!pkg.isActive}>
						<div class="item-header">
							<h3>{pkg.name}</h3>
							{#if pkg.isActive}
								<span class="status-badge active">{$t.acEvActive}</span>
							{:else}
								<span class="status-badge">{$t.acEvInactive}</span>
							{/if}
						</div>
						{#if pkg.description}
							<p class="item-desc">{pkg.description}</p>
						{/if}
						<div class="item-details">
							<span>{pkg.minGuests} - {pkg.maxGuests} {$t.acEvGuests}</span>
							<span>${formatPrice(pkg.pricePerPerson)}/{$t.acEvPerson}</span>
							<span>{$t.acEvDepositLabel} ${formatPrice(pkg.depositRequired)}</span>
						</div>
						{#if pkg.includedItems.length > 0}
							<p class="item-dishes">🍽 {pickedNames(pkg.includedItems)}</p>
						{/if}
						<div class="item-actions">
							<button class="btn sm" on:click={() => openEventForm(pkg)}>{$t.acEvEdit}</button>
							<button class="btn sm" on:click={() => handleToggleEventActive(pkg._id, pkg.isActive)}>
								{pkg.isActive ? $t.acEvDeactivate : $t.acEvActivate}
							</button>
							<button class="btn sm danger" on:click={() => handleDeleteEvent(pkg._id)}>
								{$t.acEvDelete}
							</button>
						</div>
					</article>
				{:else}
					<p class="empty-state">{$t.acEvNoEvents}</p>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Catering Menus Tab -->
	{#if activeTab === 'catering'}
		<section class="tab-content">
			<div class="section-header">
				<h2>{$t.acEvTabCatering}</h2>
				<button class="btn primary" on:click={() => openCateringForm()}>
					{$t.acEvNewMenu}
				</button>
			</div>

			{#if showCateringForm}
				<form class="form-card" on:submit|preventDefault={handleSubmitCateringMenu}>
				<div class="form-split">
					<div class="form-main">
					<h3>{editingCateringId ? $t.acEvEditCatering : $t.acEvCreateCatering}</h3>
					<div class="form-grid">
						<label class="form-field">
							<span>{$t.acEvMenuName}</span>
							<input type="text" bind:value={cateringFormData.name} required />
						</label>
						<label class="form-field full">
							<span>{$t.acEvDescription}</span>
							<textarea bind:value={cateringFormData.description} rows="2"></textarea>
						</label>
						<label class="form-field">
							<span>{$t.acEvMinOrder}</span>
							<input type="number" bind:value={cateringFormData.minOrderAmount} min="0" />
						</label>
						<label class="form-field">
							<span>{$t.acEvDeliveryRadius}</span>
							<input type="number" bind:value={cateringFormData.deliveryRadius} min="0" />
						</label>
					</div>
					<fieldset class="item-picker">
						<legend>{$t.acEvDishesLegend} ({pickedItemIds.length} {$t.acEvPicked})</legend>
						{#each menuCategories as category (category._id)}
							{#if category.items.length > 0}
								<div class="picker-category">
									<h4>{category.displayNameLocal || category.displayName}</h4>
									<div class="picker-grid">
										{#each category.items as item (item._id)}
											<label class="picker-item">
												<input
													type="checkbox"
													checked={pickedItemIds.includes(item._id)}
													on:change={() => toggleItem(item._id)}
												/>
												<span>{item.nameLocal || item.name}</span>
											</label>
										{/each}
									</div>
								</div>
							{/if}
						{/each}
					</fieldset>
					<div class="form-actions">
						<button type="button" class="btn" on:click={() => (showCateringForm = false)}>
							{$t.acEvCancel}
						</button>
						<button type="submit" class="btn primary">{editingCateringId ? $t.acEvSave : $t.acEvCreate}</button>
					</div>
				</div>
					<MenuCardPreview
						title={cateringFormData.name}
						subtitle={cateringFormData.deliveryRadius ? `${$t.acEvDeliveryUpTo} ${cateringFormData.deliveryRadius} km` : ''}
						priceLine={`${$t.acEvMinOrderShort} ${(cateringFormData.minOrderAmount / 100).toFixed(0)} Kč`}
						{pickedItemIds}
						{menuCategories}
					/>
				</div>
			</form>
			{/if}

			<div class="items-grid">
				{#each cateringMenus as menu}
					<article class="item-card" class:inactive={!menu.isActive}>
						<div class="item-header">
							<h3>{menu.name}</h3>
							{#if menu.isActive}
								<span class="status-badge active">{$t.acEvActive}</span>
							{:else}
								<span class="status-badge">{$t.acEvInactive}</span>
							{/if}
						</div>
						{#if menu.description}
							<p class="item-desc">{menu.description}</p>
						{/if}
						<div class="item-details">
							<span>{$t.acEvMinOrderLabel} ${formatPrice(menu.minOrderAmount)}</span>
							{#if menu.deliveryRadius}
								<span>{$t.acEvDeliveryLabel} {menu.deliveryRadius}km</span>
							{/if}
						</div>
						{#if menu.items.length > 0}
							<p class="item-dishes">🍽 {pickedNames(menu.items)}</p>
						{/if}
						<div class="item-actions">
							<button class="btn sm" on:click={() => openCateringForm(menu)}>{$t.acEvEdit}</button>
							<button class="btn sm" on:click={() => handleToggleCateringActive(menu._id, menu.isActive)}>
								{menu.isActive ? $t.acEvDeactivate : $t.acEvActivate}
							</button>
							<button class="btn sm danger" on:click={() => handleDeleteCatering(menu._id)}>
								{$t.acEvDelete}
							</button>
						</div>
					</article>
				{:else}
					<p class="empty-state">{$t.acEvNoCatering}</p>
				{/each}
			</div>
		</section>
	{/if}

	<!-- School Meals Tab -->
	{#if activeTab === 'schools'}
		<section class="tab-content">
			<div class="section-header">
				<h2>{$t.acEvSchoolProgram}</h2>
				<button class="btn primary" on:click={() => openSchoolForm()}>
					{$t.acEvNewMeal}
				</button>
			</div>

			{#if showSchoolForm}
				<form class="form-card" on:submit|preventDefault={handleSubmitSchoolMeal}>
				<div class="form-split">
					<div class="form-main">
					<h3>{editingSchoolId ? $t.acEvEditSchool : $t.acEvCreateSchool}</h3>
					<div class="form-grid">
						<label class="form-field">
							<span>{$t.acEvYear}</span>
							<input type="number" bind:value={schoolFormData.year} min="2024" max="2030" />
						</label>
						<label class="form-field">
							<span>{$t.acEvWeekNumber}</span>
							<input type="number" bind:value={schoolFormData.weekNumber} min="1" max="52" />
						</label>
						<label class="form-field">
							<span>{$t.acEvDayOfWeek}</span>
							<select bind:value={schoolFormData.dayOfWeek}>
								{#each daysOfWeek as day}
									<option value={day.value}>{day.label}</option>
								{/each}
							</select>
						</label>
						<label class="form-field">
							<span>{$t.acEvPricePerMeal}</span>
							<input type="number" bind:value={schoolFormData.pricePerMeal} min="0" />
						</label>
					</div>
					<fieldset class="item-picker">
						<legend>{$t.acEvDishesLegend} ({pickedItemIds.length} {$t.acEvPicked})</legend>
						{#each menuCategories as category (category._id)}
							{#if category.items.length > 0}
								<div class="picker-category">
									<h4>{category.displayNameLocal || category.displayName}</h4>
									<div class="picker-grid">
										{#each category.items as item (item._id)}
											<label class="picker-item">
												<input
													type="checkbox"
													checked={pickedItemIds.includes(item._id)}
													on:change={() => toggleItem(item._id)}
												/>
												<span>{item.nameLocal || item.name}</span>
											</label>
										{/each}
									</div>
								</div>
							{/if}
						{/each}
					</fieldset>
					<div class="form-actions">
						<button type="button" class="btn" on:click={() => (showSchoolForm = false)}>
							{$t.acEvCancel}
						</button>
						<button type="submit" class="btn primary">{editingSchoolId ? $t.acEvSave : $t.acEvCreate}</button>
					</div>
				</div>
					<MenuCardPreview
						title={`${$t.acEvSchoolMenuPrefix}${schoolFormData.dayOfWeek}`}
						subtitle={`${$t.acEvWeekLabel} ${schoolFormData.weekNumber}, ${schoolFormData.year}`}
						priceLine={`${(schoolFormData.pricePerMeal / 100).toFixed(0)} Kč / ${$t.acEvPerMeal}`}
						{pickedItemIds}
						{menuCategories}
					/>
				</div>
			</form>
			{/if}

			<div class="items-grid">
				{#each schoolMeals as meal}
					<article class="item-card" class:inactive={!meal.isActive}>
						<div class="item-header">
							<h3 class="capitalize">{meal.dayOfWeek}</h3>
							{#if meal.isActive}
								<span class="status-badge active">{$t.acEvActive}</span>
							{:else}
								<span class="status-badge">{$t.acEvInactive}</span>
							{/if}
						</div>
						<div class="item-details">
							<span>{$t.acEvWeekLabel} {meal.weekNumber}, {meal.year}</span>
							<span>${formatPrice(meal.pricePerMeal)}/{$t.acEvPerMeal}</span>
							<span>{meal.items.length} {$t.acEvItems}</span>
						</div>
						{#if meal.items.length > 0}
							<p class="item-dishes">🍽 {pickedNames(meal.items)}</p>
						{/if}
						<div class="item-actions">
							<button class="btn sm" on:click={() => openSchoolForm(meal)}>{$t.acEvEdit}</button>
							<button class="btn sm" on:click={() => handleToggleSchoolActive(meal._id, meal.isActive)}>
								{meal.isActive ? $t.acEvDeactivate : $t.acEvActivate}
							</button>
							<button class="btn sm danger" on:click={() => handleDeleteSchoolMeal(meal._id)}>
								{$t.acEvDelete}
							</button>
						</div>
					</article>
				{:else}
					<p class="empty-state">{$t.acEvNoSchools}</p>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	.events-admin {
		max-width: 1200px;
		margin: 0 auto;
	}

	.page-header {
		margin-bottom: var(--space-4, 1rem);
	}

	.page-header h1 {
		font-size: var(--text-2xl, 1.5rem);
		font-weight: 700;
		margin: 0 0 var(--space-1, 0.25rem);
	}

	.subtitle {
		color: var(--color-text-muted, #666);
		margin: 0;
	}

	.toast {
		position: fixed;
		top: var(--space-4, 1rem);
		right: var(--space-4, 1rem);
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: #16a34a;
		color: white;
		border-radius: var(--radius-md, 8px);
		font-weight: 500;
		z-index: 100;
	}

	.toast.error {
		background: #dc2626;
	}

	.tab-nav {
		display: flex;
		gap: var(--space-2, 0.5rem);
		margin-bottom: var(--space-5, 1.5rem);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
		padding-bottom: var(--space-2, 0.5rem);
	}

	.tab-btn {
		padding: var(--space-2, 0.5rem) var(--space-4, 1rem);
		border: none;
		background: transparent;
		font-size: var(--text-body, 1rem);
		font-weight: 500;
		color: var(--color-text-muted, #666);
		cursor: pointer;
		border-radius: var(--radius-md, 8px);
		transition: all 0.15s ease;
	}

	.tab-btn:hover {
		background: rgba(0, 0, 0, 0.05);
	}

	.tab-btn.active {
		background: var(--color-accent, #c45a3b);
		color: white;
	}

	.section-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--space-4, 1rem);
	}

	.section-header h2 {
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		margin: 0;
	}

	.btn {
		padding: var(--space-2, 0.5rem) var(--space-4, 1rem);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		background: var(--color-surface, white);
		font-size: var(--text-sm, 0.875rem);
		font-weight: 500;
		cursor: pointer;
	}

	.btn.primary {
		background: var(--color-accent, #c45a3b);
		color: white;
		border-color: var(--color-accent, #c45a3b);
	}

	.btn.danger {
		color: #dc2626;
		border-color: #dc2626;
	}

	.btn.sm {
		padding: var(--space-1, 0.25rem) var(--space-3, 0.75rem);
		font-size: var(--text-xs, 0.75rem);
	}

	.form-card {
		background: var(--color-surface, white);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-lg, 12px);
		padding: var(--space-4, 1rem);
		margin-bottom: var(--space-4, 1rem);
	}

	.form-card h3 {
		margin: 0 0 var(--space-4, 1rem);
		font-size: var(--text-body, 1rem);
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-3, 0.75rem);
	}

	.form-field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1, 0.25rem);
	}

	.form-field.full {
		grid-column: span 2;
	}

	.form-field span {
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
	}

	.form-field input,
	.form-field textarea,
	.form-field select {
		padding: var(--space-2, 0.5rem);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-sm, 0.875rem);
	}

	.form-actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-2, 0.5rem);
		margin-top: var(--space-4, 1rem);
	}

	/* Inputs left, live menu card right — the edit is evidenced visually. */
	.form-split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(250px, 320px);
		gap: 1.25rem;
		align-items: start;
	}

	@media (max-width: 900px) {
		.form-split {
			grid-template-columns: 1fr;
		}
	}

	/* Dish picker — plain checkboxes grouped by category. */
	.item-picker {
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: 8px;
		padding: 0.75rem 1rem;
		margin-top: var(--space-4, 1rem);
	}

	.item-picker legend {
		font-size: 0.8125rem;
		font-weight: 600;
		color: #2c2c2c;
		padding: 0 6px;
	}

	.picker-category h4 {
		font-size: 0.75rem;
		font-weight: 650;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #6b6b6b;
		margin: 0.625rem 0 0.375rem;
	}

	.picker-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 0.25rem 1rem;
	}

	.picker-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: #2c2c2c;
		cursor: pointer;
	}

	.picker-item input {
		width: 16px;
		height: 16px;
	}

	.item-dishes {
		font-size: 0.75rem;
		color: #6b6b6b;
		line-height: 1.4;
	}

	.items-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: var(--space-4, 1rem);
	}

	.item-card {
		background: var(--color-surface, white);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-lg, 12px);
		padding: var(--space-4, 1rem);
	}

	.item-card.inactive {
		opacity: 0.6;
	}

	.item-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--space-2, 0.5rem);
	}

	.item-header h3 {
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		margin: 0;
	}

	.capitalize {
		text-transform: capitalize;
	}

	.status-badge {
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 12px;
		background: rgba(0, 0, 0, 0.1);
		color: var(--color-text-muted, #666);
	}

	.status-badge.active {
		background: rgba(22, 163, 74, 0.1);
		color: #16a34a;
	}

	.item-desc {
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		margin: 0 0 var(--space-3, 0.75rem);
	}

	.item-details {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2, 0.5rem);
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		margin-bottom: var(--space-3, 0.75rem);
	}

	.item-details span {
		background: rgba(0, 0, 0, 0.05);
		padding: 2px 8px;
		border-radius: 4px;
	}

	.item-actions {
		display: flex;
		gap: var(--space-2, 0.5rem);
	}

	.empty-state {
		grid-column: 1 / -1;
		text-align: center;
		padding: var(--space-6, 2rem);
		color: var(--color-text-muted, #666);
	}

	@media (max-width: 600px) {
		.form-grid {
			grid-template-columns: 1fr;
		}

		.form-field.full {
			grid-column: span 1;
		}

		.items-grid {
			grid-template-columns: 1fr;
		}
	}
</style>

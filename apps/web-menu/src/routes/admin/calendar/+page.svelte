<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { t } from '$lib/i18n/store';
	import { filterByQuery, parseAnalyticsQuery } from '$lib/domain/blackboxCalendar';

	let searchQuery = $state('');
	let selectedDayKey = $state<string | null>(null);

	// Convex live query for February-to-now blackbox calendar
	const calendarQ = browser ? useQuery(api.blackbox.getCalendarOverview, { query: searchQuery }) : null;
	const dayDetailQ = browser && selectedDayKey ? useQuery(api.blackbox.getDayDetail, { dayKey: selectedDayKey }) : null;

	let overview = $derived($calendarQ);
	let dayDetail = $derived($dayDetailQ);

	function setQuickQuery(q: string) {
		searchQuery = q;
	}

	function clearQuery() {
		searchQuery = '';
	}

	function selectDay(dayKey: string) {
		selectedDayKey = dayKey;
	}

	function closeDayDetail() {
		selectedDayKey = null;
	}
</script>

<svelte:head>
	<title>{$t.adminNavCalendar} — Fulala Admin</title>
</svelte:head>

<div class="calendar-page">
	<header class="page-header">
		<div>
			<div class="badge-row">
				<span class="blackbox-pill">BLACKBOX FLIGHT RECORDER</span>
				<span class="timeline-pill">FROM FEBRUARY 2026</span>
			</div>
			<h1>{$t.adminNavCalendar}</h1>
			<p class="subtitle">
				Complete chronological audit record of orders, revenue, menu state, and media for each Prague day.
			</p>
		</div>

		<!-- Quick Metric Strip -->
		{#if overview}
			<div class="metric-strip">
				<div class="metric-card">
					<span class="metric-val">{overview.stats.totalOrders}</span>
					<span class="metric-lbl">Total Orders</span>
				</div>
				<div class="metric-card">
					<span class="metric-val">{overview.stats.totalRevenue.toLocaleString()} CZK</span>
					<span class="metric-lbl">Total Revenue</span>
				</div>
				<div class="metric-card">
					<span class="metric-val">{overview.stats.activeDaysCount}</span>
					<span class="metric-lbl">Recorded Days</span>
				</div>
			</div>
		{/if}
	</header>

	<!-- String Query Analytics Search Bar -->
	<section class="search-section">
		<div class="search-bar">
			<span class="search-icon" aria-hidden="true">🔍</span>
			<input
				type="text"
				bind:value={searchQuery}
				placeholder="Query analytics (e.g. type:dine_in revenue>5000 tender:stripe item:noodles date:2026-02*)"
				class="search-input"
			/>
			{#if searchQuery}
				<button class="clear-btn" on:click={clearQuery}>✕</button>
			{/if}
		</div>

		<!-- Quick Filter Suggestions -->
		<div class="quick-filters">
			<span class="quick-lbl">Suggestions:</span>
			<button class="filter-chip" on:click={() => setQuickQuery('type:dine_in')}>Dine-in Only</button>
			<button class="filter-chip" on:click={() => setQuickQuery('type:preorder')}>Preorders</button>
			<button class="filter-chip" on:click={() => setQuickQuery('type:retail')}>Retail Frozen</button>
			<button class="filter-chip" on:click={() => setQuickQuery('tender:stripe')}>Stripe Cards</button>
			<button class="filter-chip" on:click={() => setQuickQuery('tender:cash')}>Cash Desk</button>
			<button class="filter-chip" on:click={() => setQuickQuery('revenue>10000')}>High Revenue (&gt;10k)</button>
			<button class="filter-chip" on:click={() => setQuickQuery('date:2026-02*')}>February 2026</button>
		</div>
	</section>

	<div class="main-layout" class:with-detail={Boolean(selectedDayKey)}>
		<!-- Calendar Months Grid -->
		<section class="months-grid">
			{#if !overview}
				<div class="loading-state">Loading Blackbox timeline…</div>
			{:else}
				{#each overview.months as month (month.monthKey)}
					<div class="month-card">
						<div class="month-header">
							<h3>{month.label}</h3>
							<span class="month-key">{month.monthKey}</span>
						</div>

						<div class="weekdays-row">
							<span>Mon</span>
							<span>Tue</span>
							<span>Wed</span>
							<span>Thu</span>
							<span>Fri</span>
							<span>Sat</span>
							<span>Sun</span>
						</div>

						<div class="days-grid">
							<!-- Padding days before first day of month (Monday = 1) -->
							{#each Array((month.days[0].dayOfWeek + 6) % 7) as _}
								<div class="day-cell empty"></div>
							{/each}

							{#each month.days as day (day.dayKey)}
								{@const isMatching = overview.matchingDayKeys.includes(day.dayKey)}
								{@const isSelected = selectedDayKey === day.dayKey}
								{@const dayData = overview.days.find((d) => d.dayKey === day.dayKey)}
								<button
									class="day-cell"
									class:matching={isMatching}
									class:selected={isSelected}
									class:has-activity={dayData && dayData.totalOrders > 0}
									on:click={() => selectDay(day.dayKey)}
								>
									<span class="day-number">{day.dayNumber}</span>
									{#if dayData && dayData.totalOrders > 0}
										<div class="day-stats">
											<span class="order-badge">{dayData.totalOrders} ord</span>
											<span class="rev-badge">{dayData.totalRevenue} CZK</span>
										</div>
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/each}
			{/if}
		</section>

		<!-- Day Detail Flight Recorder Drawer / Inspector -->
		{#if selectedDayKey}
			<aside class="detail-drawer">
				<div class="drawer-header">
					<div>
						<h2>Flight Recorder: {selectedDayKey}</h2>
						<p class="drawer-sub">Prague Day Ledger &amp; Operations Audit</p>
					</div>
					<button class="close-drawer-btn" on:click={closeDayDetail}>✕</button>
				</div>

				{#if !dayDetail}
					<div class="loading-state">Loading day flight records…</div>
				{:else}
					<div class="drawer-content">
						<!-- Summary Pills -->
						<div class="summary-box">
							<div class="stat-col">
								<span class="stat-num">{dayDetail.summary.totalOrders}</span>
								<span class="stat-lbl">Orders</span>
							</div>
							<div class="stat-col">
								<span class="stat-num">{dayDetail.summary.totalRevenue} CZK</span>
								<span class="stat-lbl">Revenue</span>
							</div>
							<div class="stat-col">
								<span class="stat-num">{dayDetail.summary.peakHour}:00</span>
								<span class="stat-lbl">Peak Hour</span>
							</div>
						</div>

						<!-- Channel distribution -->
						<div class="detail-section">
							<h4>Order Channels</h4>
							<div class="channel-pills">
								<span class="chan-pill dine-in">Dine-in: {dayDetail.summary.byType.dine_in}</span>
								<span class="chan-pill preorder">Preorder: {dayDetail.summary.byType.preorder}</span>
								<span class="chan-pill delivery">Delivery: {dayDetail.summary.byType.delivery}</span>
								<span class="chan-pill retail">Retail: {dayDetail.summary.byType.retail}</span>
							</div>
						</div>

						<!-- Orders List -->
						<div class="detail-section">
							<h4>Orders on this day ({dayDetail.orders.length})</h4>
							{#if dayDetail.orders.length === 0}
								<p class="empty-text">No recorded orders on this day.</p>
							{:else}
								<div class="order-scroll-list">
									{#each dayDetail.orders as order (order._id)}
										<div class="order-item-card">
											<div class="order-row-top">
												<span class="order-num">#{order.dailyNumber || '–'} ({order.orderType})</span>
												<span class="order-total">{order.total} CZK</span>
											</div>
											<div class="order-meta-row">
												<span class="status-badge {order.status}">{order.status}</span>
												{#if order.tableNumber}
													<span class="table-tag">{order.tableNumber}</span>
												{/if}
											</div>
											{#if order.items}
												<ul class="item-list">
													{#each order.items as it}
														<li>{it.quantity}× {it.name}</li>
													{/each}
												</ul>
											{/if}
										</div>
									{/each}
								</div>
							{/if}
						</div>

						<!-- Tamper-Evident Ledger Timeline -->
						<div class="detail-section">
							<h4>Audit Ledger Events ({dayDetail.timeline.length})</h4>
							{#if dayDetail.timeline.length === 0}
								<p class="empty-text">No ledger entries for this date.</p>
							{:else}
								<div class="ledger-timeline">
									{#each dayDetail.timeline as event (event.seq)}
										<div class="timeline-step">
											<div class="step-dot"></div>
											<div class="step-body">
												<span class="step-seq">Seq #{event.seq} · {event.action}</span>
												<p class="step-sum">{event.summary}</p>
												<span class="step-time">{new Date(event.at).toLocaleTimeString('cs-CZ')}</span>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						</div>

						<!-- Media & Gallery -->
						{#if dayDetail.gallery.length > 0}
							<div class="detail-section">
								<h4>Gallery Media ({dayDetail.gallery.length})</h4>
								<div class="gallery-mini-grid">
									{#each dayDetail.gallery as photo}
										{#if photo.url}
											<img src={photo.url} alt={photo.title || 'Day photo'} class="mini-thumb" />
										{/if}
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{/if}
			</aside>
		{/if}
	</div>
</div>

<style>
	.calendar-page { max-width: 1300px; margin: 0 auto; padding-bottom: 40px; }
	.page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 24px; }
	.badge-row { display: flex; gap: 8px; margin-bottom: 6px; }
	.blackbox-pill { font-size: 0.65rem; font-weight: 800; background: #000; color: #fff; padding: 2px 8px; border-radius: 4px; letter-spacing: 0.06em; }
	.timeline-pill { font-size: 0.65rem; font-weight: 700; background: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 4px; }
	h1 { margin: 0 0 4px; font-size: 1.6rem; font-weight: 700; color: #111; }
	.subtitle { margin: 0; font-size: 0.875rem; color: #666; max-width: 600px; }

	.metric-strip { display: flex; gap: 12px; }
	.metric-card { background: #fff; border: 1px solid #e5e5e5; border-radius: 10px; padding: 10px 16px; display: flex; flex-direction: column; min-width: 110px; }
	.metric-val { font-size: 1.15rem; font-weight: 700; color: #111; }
	.metric-lbl { font-size: 0.7rem; color: #777; text-transform: uppercase; letter-spacing: 0.04em; }

	.search-section { background: #fff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 14px 18px; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); }
	.search-bar { display: flex; align-items: center; gap: 10px; }
	.search-icon { font-size: 1rem; color: #888; }
	.search-input { flex: 1; border: 1px solid #d1d5db; border-radius: 8px; padding: 8px 12px; font-size: 0.9rem; outline: none; transition: border-color 0.15s; }
	.search-input:focus { border-color: #2563eb; }
	.clear-btn { border: none; background: #f3f4f6; color: #666; border-radius: 50%; width: 24px; height: 24px; cursor: pointer; font-size: 0.75rem; }

	.quick-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; font-size: 0.8rem; }
	.quick-lbl { color: #666; font-weight: 500; }
	.filter-chip { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 20px; padding: 3px 10px; font-size: 0.75rem; cursor: pointer; transition: all 0.15s; }
	.filter-chip:hover { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }

	.main-layout { display: grid; grid-template-columns: 1fr; gap: 24px; transition: grid-template-columns 0.2s; }
	.main-layout.with-detail { grid-template-columns: 1fr 380px; }

	.months-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px; }
	.month-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; box-shadow: 0 1px 2px rgba(0,0,0,0.03); }
	.month-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px; border-bottom: 1px solid #f3f4f6; padding-bottom: 8px; }
	.month-header h3 { margin: 0; font-size: 1.05rem; font-weight: 600; }
	.month-key { font-size: 0.75rem; color: #9ca3af; font-family: ui-monospace, monospace; }

	.weekdays-row { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-size: 0.7rem; color: #9ca3af; font-weight: 600; margin-bottom: 6px; }
	.days-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
	.day-cell { border: 1px solid #f3f4f6; background: #fafafa; border-radius: 6px; min-height: 48px; padding: 4px; display: flex; flex-direction: column; justify-content: space-between; text-align: left; cursor: pointer; transition: all 0.15s; }
	.day-cell.empty { background: transparent; border-color: transparent; cursor: default; }
	.day-cell:hover:not(.empty) { background: #f0fdf4; border-color: #86efac; }
	.day-cell.matching { background: #fef2f2; border-color: #fca5a5; }
	.day-cell.selected { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
	.day-cell.has-activity { background: #fff; border-color: #e5e7eb; }

	.day-number { font-size: 0.75rem; font-weight: 600; color: #374151; }
	.day-stats { display: flex; flex-direction: column; gap: 1px; font-size: 0.65rem; }
	.order-badge { color: #16a34a; font-weight: 600; }
	.rev-badge { color: #4b5563; }

	.detail-drawer { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; position: sticky; top: 20px; max-height: calc(100vh - 40px); overflow-y: auto; }
	.drawer-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #f3f4f6; padding-bottom: 12px; margin-bottom: 16px; }
	.drawer-header h2 { margin: 0; font-size: 1.15rem; font-weight: 700; }
	.drawer-sub { margin: 2px 0 0; font-size: 0.75rem; color: #6b7280; }
	.close-drawer-btn { border: none; background: #f3f4f6; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; }

	.summary-box { display: flex; justify-content: space-around; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-bottom: 16px; }
	.stat-col { display: flex; flex-direction: column; align-items: center; }
	.stat-num { font-size: 1.1rem; font-weight: 700; color: #111; }
	.stat-lbl { font-size: 0.65rem; color: #6b7280; text-transform: uppercase; }

	.detail-section { margin-bottom: 18px; }
	.detail-section h4 { margin: 0 0 8px; font-size: 0.85rem; font-weight: 600; color: #374151; }
	.channel-pills { display: flex; flex-wrap: wrap; gap: 6px; }
	.chan-pill { font-size: 0.75rem; padding: 3px 8px; border-radius: 6px; font-weight: 500; }
	.chan-pill.dine-in { background: #e0e7ff; color: #3730a3; }
	.chan-pill.preorder { background: #fef3c7; color: #92400e; }
	.chan-pill.delivery { background: #e0f2fe; color: #075985; }
	.chan-pill.retail { background: #dcfce7; color: #166534; }

	.order-scroll-list { display: flex; flex-direction: column; gap: 8px; max-height: 200px; overflow-y: auto; }
	.order-item-card { background: #fafafa; border: 1px solid #e5e7eb; border-radius: 6px; padding: 8px 10px; font-size: 0.8rem; }
	.order-row-top { display: flex; justify-content: space-between; font-weight: 600; }
	.order-meta-row { display: flex; gap: 6px; margin: 2px 0; }
	.status-badge { font-size: 0.65rem; padding: 1px 6px; border-radius: 4px; text-transform: uppercase; font-weight: 700; background: #e5e7eb; }
	.status-badge.completed { background: #dcfce7; color: #15803d; }
	.table-tag { font-size: 0.65rem; color: #6b7280; }
	.item-list { margin: 4px 0 0; padding-left: 16px; font-size: 0.75rem; color: #4b5563; }

	.ledger-timeline { display: flex; flex-direction: column; gap: 10px; max-height: 200px; overflow-y: auto; }
	.timeline-step { display: flex; gap: 10px; }
	.step-dot { width: 8px; height: 8px; border-radius: 50%; background: #2563eb; margin-top: 4px; flex-shrink: 0; }
	.step-body { flex: 1; }
	.step-seq { font-size: 0.65rem; font-weight: 700; color: #6b7280; }
	.step-sum { margin: 1px 0; font-size: 0.75rem; color: #111; }
	.step-time { font-size: 0.65rem; color: #9ca3af; }

	.gallery-mini-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
	.mini-thumb { width: 100%; height: 55px; object-fit: cover; border-radius: 4px; border: 1px solid #e5e7eb; }
	.empty-text { font-size: 0.8rem; color: #9ca3af; font-style: italic; }
	.loading-state { padding: 20px; text-align: center; color: #9ca3af; font-size: 0.875rem; }
</style>

/**
 * Staff-facing bilingual layer (EN / 中文) with an experimental "both" mode.
 *
 * Separate from the customer i18n (`store.svelte.ts`, which is cs/en/zh) because
 * staff terminology — table statuses, floor-plan controls, order states — is its
 * own vocabulary, and because staff have a third display mode: show BOTH languages
 * at once (for staff still building fluency). The mode is a module-level `$state`,
 * so every surface that calls `st()` re-renders when the toggle flips.
 *
 * Modes:
 *   'en'   → English only
 *   'zh'   → 中文 only
 *   'both' → "English · 中文" (default — the experiment)
 */
import { browser } from '$app/environment';

export type StaffMode = 'en' | 'zh' | 'both';

const STORAGE_KEY = 'fulala-staff-lang';

type Dict = Record<string, string>;

const EN: Dict = {
	// Floor-plan header
	floorPlan: 'Floor Plan',
	floorPlanSubtitle: 'Drag to rearrange · click a table to edit',
	// Toolbar
	addTable: 'Add table',
	lock: 'Lock',
	locked: 'Locked',
	partyMode: 'Party Mode',
	partyModeOn: 'Party Mode ON',
	listView: 'List View',
	floor: 'Floor',
	setLiveFloor: 'Set as live floor',
	live: 'LIVE',
	// Edit popover
	title: 'Title',
	personCount: 'Person count',
	seats: 'seats',
	statusLabel: 'Status',
	shapeLabel: 'Shape',
	save: 'Save',
	cancel: 'Cancel',
	removeTable: 'Remove table',
	tableColor: 'Table color',
	clearColor: 'Clear color',
	// Statuses (keys match the table.status values)
	available: 'Available',
	occupied: 'Occupied',
	reserved: 'Reserved',
	cleaning: 'Cleaning',
	// Shapes (keys match the table.shape values)
	round: 'Round',
	square: 'Square',
	rectangle: 'Rectangle',
	// Seating bar captions
	capOccupied: 'occupied',
	capFree: 'free',
	capSeated: 'seated',
	capReserved: 'reserved',
	capCleaning: 'cleaning',
	capGuests: 'guests',
	// Hints / empty
	hintEdit: 'Click = edit · Drag = move',
	hintLocked: 'Layout locked',
	hintAssignColor: 'Click a table to assign a color',
	emptyNoTables: 'No tables on this floor yet.',
	emptyUseAdd: 'Use “＋ Add table” above to place one.',
};

const ZH: Dict = {
	floorPlan: '平面图',
	floorPlanSubtitle: '拖动重新排列 · 点击桌位编辑',
	addTable: '加桌',
	lock: '锁定',
	locked: '已锁定',
	partyMode: '派对模式',
	partyModeOn: '派对模式开',
	listView: '列表视图',
	floor: '楼层',
	setLiveFloor: '设为当前楼层',
	live: '使用中',
	title: '名称',
	personCount: '人数',
	seats: '座',
	statusLabel: '状态',
	shapeLabel: '形状',
	save: '保存',
	cancel: '取消',
	removeTable: '删除桌位',
	tableColor: '桌位颜色',
	clearColor: '清除颜色',
	available: '空闲',
	occupied: '已占用',
	reserved: '已预订',
	cleaning: '清洁中',
	round: '圆形',
	square: '方形',
	rectangle: '长方形',
	capOccupied: '占用',
	capFree: '空闲',
	capSeated: '就座',
	capReserved: '预订',
	capCleaning: '清洁',
	capGuests: '位客人',
	hintEdit: '点击 = 编辑 · 拖动 = 移动',
	hintLocked: '布局已锁定',
	hintAssignColor: '点击桌位分配颜色',
	emptyNoTables: '此楼层暂无桌位。',
	emptyUseAdd: '使用上方“＋ 加桌”放置一个。',
};

const DICTS: Record<'en' | 'zh', Dict> = { en: EN, zh: ZH };

function getInitial(): StaffMode {
	if (browser) {
		const s = localStorage.getItem(STORAGE_KEY);
		if (s === 'en' || s === 'zh' || s === 'both') return s;
	}
	return 'both'; // experiment default: show both languages
}

let mode = $state<StaffMode>(getInitial());

export function getStaffMode(): StaffMode {
	return mode;
}

export function setStaffMode(m: StaffMode) {
	mode = m;
	if (browser) localStorage.setItem(STORAGE_KEY, m);
}

/** Translate a key for the current staff display mode. Unknown keys fall through. */
export function st(key: string): string {
	const en = EN[key] ?? key;
	const zh = ZH[key] ?? key;
	if (mode === 'en') return en;
	if (mode === 'zh') return zh;
	return `${en} · ${zh}`;
}

export { DICTS };

import type { Role } from '@fulala/convex';

export interface NavItem {
	href: string;
	/** i18n key suffix — resolved against $t at render time */
	key: string;
	icon: string;
	roles: Role[];
}

export interface NavGroup {
	/** i18n key suffix for the group label */
	key: string;
	items: NavItem[];
}

/**
 * Single source of truth for admin navigation. The layout renders this
 * reactively through $t so labels follow the active language. Role filtering
 * happens at render time — server-side requireRole is the real gate.
 */
export const adminNav: NavGroup[] = [
	{
		key: 'adminNavManage',
		items: [
			{ href: '/admin', key: 'adminNavDashboard', icon: 'home', roles: ['owner', 'manager', 'waiter', 'kitchen'] },
			{ href: '/admin/menu', key: 'adminNavMenuItems', icon: 'grid', roles: ['owner', 'manager'] },
			{ href: '/admin/seating', key: 'adminNavSeating', icon: 'grid', roles: ['owner', 'manager'] },
			{ href: '/admin/qr-codes', key: 'adminNavQrCodes', icon: 'qr', roles: ['owner', 'manager'] },
			{ href: '/admin/board', key: 'adminNavOrderBoard', icon: 'grid', roles: ['owner', 'manager', 'waiter', 'kitchen'] },
			{ href: '/admin/gallery', key: 'adminNavGallery', icon: 'grid', roles: ['owner', 'manager'] },
			{ href: '/admin/media', key: 'adminNavMedia', icon: 'grid', roles: ['owner', 'manager'] },
			{ href: '/admin/reservations', key: 'adminNavReservations', icon: 'calendar', roles: ['owner', 'manager'] },
			{ href: '/admin/history', key: 'adminNavOrderHistory', icon: 'chart', roles: ['owner', 'manager'] },
			{ href: '/admin/order-entry', key: 'adminNavNewOrder', icon: 'grid', roles: ['owner', 'manager', 'waiter'] },
			{ href: '/admin/displays', key: 'adminNavDisplays', icon: 'tv', roles: ['owner', 'manager'] },
			{ href: '/admin/seasons', key: 'adminNavSeasons', icon: 'leaf', roles: ['owner', 'manager'] },
		],
	},
	{
		key: 'adminNavConfigure',
		items: [
			{ href: '/admin/layout', key: 'adminNavLayout', icon: 'layout', roles: ['owner', 'manager'] },
			{ href: '/admin/canvas', key: 'adminNavCanvas', icon: 'layout', roles: ['owner', 'manager'] },
			{ href: '/admin/theme', key: 'adminNavTheme', icon: 'palette', roles: ['owner', 'manager'] },
			{ href: '/admin/schedule', key: 'adminNavSchedule', icon: 'calendar', roles: ['owner', 'manager'] },
			{ href: '/admin/events', key: 'adminNavEvents', icon: 'star', roles: ['owner', 'manager'] },
		],
	},
	{
		key: 'adminNavTools',
		items: [
			{ href: '/admin/preview', key: 'adminNavLivePreview', icon: 'monitor', roles: ['owner', 'manager'] },
			{ href: '/admin/states', key: 'adminNavStates', icon: 'chart', roles: ['owner', 'manager'] },
			{ href: '/admin/print', key: 'adminNavPrintMenu', icon: 'print', roles: ['owner', 'manager'] },
			{ href: '/admin/analytics', key: 'adminNavAnalytics', icon: 'chart', roles: ['owner', 'manager'] },
		],
	},
];

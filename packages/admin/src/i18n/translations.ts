/**
 * Admin-scoped i18n for the shared command center.
 *
 * This surface is consumed by BOTH apps (web-menu, web-site), which each have
 * their own guest-facing i18n (different store shapes, different language sets).
 * The admin can't import either one, so it carries its own self-contained
 * dictionary covering every string the shared admin renders: the command board,
 * the KDS board, the CMS pages, the shell and the nav. en/cs/zh.
 *
 * The `ao*` keys mirror the web-menu adminOps strings so the shared board
 * components read identically here.
 */

export type Lang = 'en' | 'cs' | 'zh';

export interface AdminTranslations {
	// --- Command center (CommandBoard) ---
	aoCcTitle: string;
	aoCcOpen: string;
	aoCcOverdue: string;
	aoCcDueHour: string;
	aoCcSettled: string;
	aoCcOutstanding: string;
	aoCcLoading: string;
	aoCcEmpty: string;
	aoCcLaneEmpty: string;
	aoCcTypeDineIn: string;
	aoCcTypePreorder: string;
	aoCcTypeDelivery: string;
	aoCcTypeRetail: string;
	aoCcTakeaway: string;
	aoCcUrgLater: string;
	aoCcUrgSoon: string;
	aoCcUrgNow: string;
	aoCcUrgOverdue: string;
	aoCcIn: string;
	aoCcLate: string;
	aoCcMin: string;
	aoCcItems: string;
	aoCcCounter: string;
	aoCcActPreparing: string;
	aoCcActReady: string;
	aoCcActServed: string;
	aoCcActComplete: string;
	aoCcActCash: string;
	aoCcActCancel: string;
	aoCcCancelTitle: string;
	aoCcCancelBody: string;
	aoCcCancelReason: string;
	aoCcCancelBack: string;
	aoCcFilterType: string;
	aoCcFilterAll: string;
	aoCcFilterActive: string;
	aoCcFilterHidden: string;
	aoCcFilterEmpty: string;
	// --- KDS board (board page) ---
	aoBoardDocTitle: string;
	aoBoardTitle: string;
	aoBoardActive: string;
	aoBoardLive: string;
	aoBoardColNew: string;
	aoBoardColPreparing: string;
	aoBoardColReady: string;
	aoBoardColServed: string;
	aoTable: string;
	aoBtnStart: string;
	aoBtnReady: string;
	aoBtnServe: string;
	aoBtnComplete: string;
	aoPayUnpaid: string;
	aoPayPaid: string;
	aoPayRefunded: string;
	aoPayCash: string;
	aoPayCard: string;
	aoBtnCash: string;
	aoBtnRefund: string;
	aoRefundReason: string;
	aoPrintNone: string;
	aoPrintQueued: string;
	aoPrintDone: string;
	aoPrintFailed: string;
	aoBtnReprintTicket: string;
	aoBtnReprintReceipt: string;
	// --- Shell / nav chrome ---
	adminBadge: string;
	adminBackToMenu: string;
	adminLogout: string;
	adminLogoutPageSigningOut: string;
	adminNavManage: string;
	adminNavConfigure: string;
	adminNavTools: string;
	adminNavDashboard: string;
	adminNavMenuItems: string;
	adminNavSeating: string;
	adminNavOrderBoard: string;
	adminNavOrderHistory: string;
	adminNavNewOrder: string;
	adminNavQrCodes: string;
	adminNavDisplays: string;
	adminNavLayout: string;
	adminNavCanvas: string;
	adminNavTheme: string;
	adminNavSchedule: string;
	adminNavEvents: string;
	adminNavLivePreview: string;
	adminNavStates: string;
	adminNavPrintMenu: string;
	adminNavAnalytics: string;
	adminNavGallery: string;
	adminNavMedia: string;
	adminNavReservations: string;
	// --- Command palette + bottom bar ---
	cmdkPlaceholder: string;
	cmdkEmpty: string;
	cmdkGroupGoTo: string;
	cmdkGroupActions: string;
	cmdkActionToggleLang: string;
	cmdkActionBackToMenu: string;
	cmdkActionLogout: string;
	cmdkBarCommands: string;
	cmdkBarBack: string;
	// --- Login page ---
	atLoginPageTitle: string;
	atLoginHeading: string;
	atLoginSubtitle: string;
	atLoginEmail: string;
	atLoginPassword: string;
	atLoginSubmit: string;
	atLoginSubmitting: string;
	atLoginFailed: string;
	// --- CMS: shared actions & fields ---
	cmsSave: string;
	cmsCancel: string;
	cmsDelete: string;
	cmsEdit: string;
	cmsAdd: string;
	cmsSelect: string;
	cmsAll: string;
	cmsLive: string;
	cmsOr: string;
	cmsTotal: string;
	cmsFeatured: string;
	cmsCategories: string;
	cmsCategory: string;
	cmsTitle: string;
	cmsTitleOptional: string;
	cmsGuestName: string;
	cmsPhone: string;
	cmsEmailOptional: string;
	cmsPartySize: string;
	cmsDate: string;
	cmsTime: string;
	cmsNotes: string;
	cmsContact: string;
	cmsConfirm: string;
	cmsMarkSeated: string;
	cmsComplete: string;
	cmsNoShow: string;
	cmsCancelReservation: string;
	cmsTableAssigned: string;
	cmsNoTable: string;
	cmsAssignTable: string;
	cmsSelectTable: string;
	// --- CMS: statuses ---
	cmsStatusPending: string;
	cmsStatusConfirmed: string;
	cmsStatusSeated: string;
	cmsStatusCompleted: string;
	cmsStatusCancelled: string;
	cmsStatusNoShow: string;
	// --- CMS: gallery ---
	cmsGalleryTitle: string;
	cmsGallerySubtitle: string;
	cmsGalleryTotalItems: string;
	cmsGalleryMediaLibrary: string;
	cmsGalleryAddToGallery: string;
	cmsGalleryNoItems: string;
	cmsGallerySelectMedia: string;
	cmsGalleryAddItem: string;
	cmsGalleryFeaturedBadge: string;
	cmsGalleryRemoveFeatured: string;
	cmsGalleryAddFeatured: string;
	cmsGalleryDeleteConfirm: string;
	cmsGalleryEditTitle: string;
	// --- CMS: media ---
	cmsMediaTitle: string;
	cmsMediaSubtitle: string;
	cmsMediaUpload: string;
	cmsMediaDropHere: string;
	cmsMediaBrowse: string;
	cmsMediaFormats: string;
	cmsMediaUploading: string;
	cmsMediaNoFiles: string;
	cmsMediaAltText: string;
	cmsMediaAltPlaceholder: string;
	cmsMediaEditTitle: string;
	cmsMediaDeleteConfirm: string;
	// --- CMS: reservations ---
	cmsResTitle: string;
	cmsResSubtitle: string;
	cmsResNew: string;
	cmsResExpectedGuests: string;
	cmsResNoReservations: string;
	cmsResCreate: string;
	// --- Seasons ---
	adminNavSeasons: string;
	seasonStatusLive: string;
	seasonStatusUpcoming: string;
	seasonStatusPast: string;
	seasonStatusArchived: string;
	seasonName: string;
	seasonSlug: string;
	seasonStartsAt: string;
	seasonEndsAt: string;
	seasonHolidayKey: string;
	seasonHolidayKeyNone: string;
	seasonSkin: string;
	seasonPalette: string;
	seasonPaletteBg: string;
	seasonPaletteSurface: string;
	seasonPaletteAccent: string;
	seasonPaletteText: string;
	seasonPaletteMuted: string;
	seasonPalettePrice: string;
	seasonGreeting: string;
	seasonDecor: string;
	seasonDecorNone: string;
	seasonDecorValentine: string;
	seasonDecorChristmas: string;
	seasonDecorEaster: string;
	seasonDecorMidAutumn: string;
	seasonContentOverride: string;
	seasonAssign: string;
	seasonAssignedTo: string;
	seasonPreview: string;
	seasonArchive: string;
	seasonArchiveConfirm: string;
	seasonCreate: string;
	seasonSave: string;
	seasonSaving: string;
	seasonSaved: string;
	seasonUnassigned: string;
	seasonNoSeasons: string;
	seasonListTitle: string;
	seasonEditTitle: string;
	seasonNewTitle: string;
	cmsResNewDialogTitle: string;
}

type Dict = Record<Lang, AdminTranslations>;

export const translations: Dict = {
	en: {
		aoCcTitle: 'Command center',
		aoCcOpen: 'Open',
		aoCcOverdue: 'Overdue',
		aoCcDueHour: 'Due this hour',
		aoCcSettled: 'Settled today',
		aoCcOutstanding: 'Outstanding',
		aoCcLoading: 'Reading the board…',
		aoCcEmpty: 'Nothing is open. Every order today has been served and settled.',
		aoCcLaneEmpty: 'Nothing here',
		aoCcTypeDineIn: 'Dine-in',
		aoCcTypePreorder: 'Preorder',
		aoCcTypeDelivery: 'Delivery',
		aoCcTypeRetail: 'Retail',
		aoCcTakeaway: 'Takeaway',
		aoCcUrgLater: 'Later',
		aoCcUrgSoon: 'Soon',
		aoCcUrgNow: 'Now',
		aoCcUrgOverdue: 'Overdue',
		aoCcIn: 'in',
		aoCcLate: 'late',
		aoCcMin: 'min',
		aoCcItems: 'items',
		aoCcCounter: 'Counter',
		aoCcActPreparing: 'Start preparing',
		aoCcActReady: 'Mark ready',
		aoCcActServed: 'Mark served',
		aoCcActComplete: 'Complete',
		aoCcActCash: 'Take cash',
		aoCcActCancel: 'Cancel order',
		aoCcCancelTitle: 'Cancel this order?',
		aoCcCancelBody: 'The kitchen stops, the guest is not charged, and the reason goes on the ledger.',
		aoCcCancelReason: 'Reason',
		aoCcCancelBack: 'Keep it',
		aoCcFilterType: 'Type',
		aoCcFilterAll: 'All',
		aoCcFilterActive: 'Showing only',
		aoCcFilterHidden: 'not shown',
		aoCcFilterEmpty: 'No open order of this type. Clear the filter to see the rest.',
		aoBoardDocTitle: 'Order Board · Fulala',
		aoBoardTitle: 'Order Board',
		aoBoardActive: 'active',
		aoBoardLive: 'live',
		aoBoardColNew: 'New',
		aoBoardColPreparing: 'Preparing',
		aoBoardColReady: 'Ready',
		aoBoardColServed: 'Served',
		aoTable: 'Table',
		aoBtnStart: 'Start',
		aoBtnReady: 'Ready',
		aoBtnServe: 'Serve',
		aoBtnComplete: 'Complete',
		aoPayUnpaid: 'Unpaid',
		aoPayPaid: 'Paid',
		aoPayRefunded: 'Refunded',
		aoPayCash: 'cash',
		aoPayCard: 'card',
		aoBtnCash: 'Mark cash paid',
		aoBtnRefund: 'Refund',
		aoRefundReason: 'Refund reason?',
		aoPrintNone: 'no print yet',
		aoPrintQueued: 'printing…',
		aoPrintDone: 'printed ✓',
		aoPrintFailed: 'print failed',
		aoBtnReprintTicket: 'Re-print ticket',
		aoBtnReprintReceipt: 'Re-print receipt',
		adminBadge: 'Admin',
		adminBackToMenu: 'Back to Menu',
		adminLogout: 'Logout',
		adminLogoutPageSigningOut: 'Signing out…',
		adminNavManage: 'Manage',
		adminNavConfigure: 'Configure',
		adminNavTools: 'Tools',
		adminNavDashboard: 'Dashboard',
		adminNavMenuItems: 'Menu Items',
		adminNavSeating: 'Seating & QR',
		adminNavOrderBoard: 'Order Board',
		adminNavOrderHistory: 'Order History',
		adminNavNewOrder: 'New Order',
		adminNavQrCodes: 'QR Codes',
		adminNavDisplays: 'Displays',
		adminNavLayout: 'Layout',
		adminNavCanvas: 'Menu Canvas',
		adminNavTheme: 'Theme',
		adminNavSchedule: 'Schedule',
		adminNavEvents: 'Events',
		adminNavLivePreview: 'Live Preview',
		adminNavStates: 'Published States',
		adminNavPrintMenu: 'Print Menu',
		adminNavAnalytics: 'Analytics',
		adminNavGallery: 'Gallery',
		adminNavMedia: 'Media',
		adminNavReservations: 'Reservations',
		cmdkPlaceholder: 'Type a command or search…',
		cmdkEmpty: 'No commands found',
		cmdkGroupGoTo: 'Go to',
		cmdkGroupActions: 'Actions',
		cmdkActionToggleLang: 'Switch language',
		cmdkActionBackToMenu: 'Back to menu',
		cmdkActionLogout: 'Log out',
		cmdkBarCommands: 'Commands',
		cmdkBarBack: 'Back',
		atLoginPageTitle: 'Sign in',
		atLoginHeading: 'FULALA Admin',
		atLoginSubtitle: 'Sign in to manage your restaurant',
		atLoginEmail: 'Email',
		atLoginPassword: 'Password',
		atLoginSubmit: 'Sign in',
		atLoginSubmitting: 'Signing in…',
		atLoginFailed: 'Sign-in failed. Check your credentials.',
		cmsSave: 'Save',
		cmsCancel: 'Cancel',
		cmsDelete: 'Delete',
		cmsEdit: 'Edit',
		cmsAdd: 'Add',
		cmsSelect: 'Select',
		cmsAll: 'All',
		cmsLive: 'In gallery',
		cmsOr: 'or',
		cmsTotal: 'Total',
		cmsFeatured: 'Featured',
		cmsCategories: 'Categories',
		cmsCategory: 'Category',
		cmsTitle: 'Title',
		cmsTitleOptional: 'Title (optional)',
		cmsGuestName: 'Guest Name',
		cmsPhone: 'Phone',
		cmsEmailOptional: 'Email (optional)',
		cmsPartySize: 'Party Size',
		cmsDate: 'Date',
		cmsTime: 'Time',
		cmsNotes: 'Notes',
		cmsContact: 'Contact',
		cmsConfirm: 'Confirm',
		cmsMarkSeated: 'Mark Seated',
		cmsComplete: 'Complete',
		cmsNoShow: 'No Show',
		cmsCancelReservation: 'Cancel',
		cmsTableAssigned: 'Table assigned',
		cmsNoTable: 'No table',
		cmsAssignTable: 'Assign Table',
		cmsSelectTable: 'Select a table...',
		cmsStatusPending: 'Pending',
		cmsStatusConfirmed: 'Confirmed',
		cmsStatusSeated: 'Seated',
		cmsStatusCompleted: 'Completed',
		cmsStatusCancelled: 'Cancelled',
		cmsStatusNoShow: 'No Show',
		cmsGalleryTitle: 'Gallery',
		cmsGallerySubtitle: 'Manage photo gallery for the public site',
		cmsGalleryTotalItems: 'Total Items',
		cmsGalleryMediaLibrary: 'Media Library',
		cmsGalleryAddToGallery: 'Add to Gallery',
		cmsGalleryNoItems: 'No gallery items',
		cmsGallerySelectMedia: 'Select Media',
		cmsGalleryAddItem: 'Add Item',
		cmsGalleryFeaturedBadge: 'Featured',
		cmsGalleryRemoveFeatured: 'Remove from featured',
		cmsGalleryAddFeatured: 'Add to featured',
		cmsGalleryDeleteConfirm: 'Remove this item from the gallery?',
		cmsGalleryEditTitle: 'Edit Gallery Item',
		cmsMediaTitle: 'Media Library',
		cmsMediaSubtitle: 'Upload and manage images',
		cmsMediaUpload: 'Upload',
		cmsMediaDropHere: 'Drag and drop images here, or',
		cmsMediaBrowse: 'browse',
		cmsMediaFormats: 'PNG, JPG, GIF up to 10MB',
		cmsMediaUploading: 'Uploading...',
		cmsMediaNoFiles: 'No media files yet. Upload some images to get started.',
		cmsMediaAltText: 'Alt Text',
		cmsMediaAltPlaceholder: 'Describe this image for accessibility',
		cmsMediaEditTitle: 'Edit Media',
		cmsMediaDeleteConfirm: 'Delete this file? This cannot be undone.',
		cmsResTitle: 'Reservations',
		cmsResSubtitle: 'Manage table bookings',
		cmsResNew: 'New Reservation',
		cmsResExpectedGuests: 'Expected Guests',
		cmsResNoReservations: 'No reservations for',
		cmsResCreate: 'Create Reservation',
		// --- Seasons ---
		adminNavSeasons: 'Seasons',
		seasonStatusLive: 'Live',
		seasonStatusUpcoming: 'Upcoming',
		seasonStatusPast: 'Past',
		seasonStatusArchived: 'Archived',
		seasonName: 'Name',
		seasonSlug: 'Slug',
		seasonStartsAt: 'Starts',
		seasonEndsAt: 'Ends',
		seasonHolidayKey: 'Holiday key',
		seasonHolidayKeyNone: 'None (set dates manually)',
		seasonSkin: 'Skin',
		seasonPalette: 'Palette',
		seasonPaletteBg: 'Background',
		seasonPaletteSurface: 'Surface',
		seasonPaletteAccent: 'Accent',
		seasonPaletteText: 'Text',
		seasonPaletteMuted: 'Muted',
		seasonPalettePrice: 'Price',
		seasonGreeting: 'Greeting',
		seasonDecor: 'Decoration',
		seasonDecorNone: 'None',
		seasonDecorValentine: 'Valentine',
		seasonDecorChristmas: 'Christmas',
		seasonDecorEaster: 'Easter',
		seasonDecorMidAutumn: 'Mid-Autumn',
		seasonContentOverride: 'Content override',
		seasonAssign: 'Assign to screens',
		seasonAssignedTo: 'Assigned to',
		seasonPreview: 'Preview',
		seasonArchive: 'Archive',
		seasonArchiveConfirm: 'Archive this season? Screens will fall back to their regular menu.',
		seasonCreate: 'Create season',
		seasonSave: 'Save season',
		seasonSaving: 'Saving…',
		seasonSaved: 'Saved',
		seasonUnassigned: 'Unassigned',
		seasonNoSeasons: 'No seasons yet. Create one to show a different menu for a date range.',
		seasonListTitle: 'Seasons',
		seasonEditTitle: 'Edit season',
		seasonNewTitle: 'New season',
		cmsResNewDialogTitle: 'New Reservation',
	},
	cs: {
		aoCcTitle: 'Velín',
		aoCcOpen: 'Otevřené',
		aoCcOverdue: 'Po termínu',
		aoCcDueHour: 'Do hodiny',
		aoCcSettled: 'Dnes zaplaceno',
		aoCcOutstanding: 'Nezaplaceno',
		aoCcLoading: 'Načítám tabuli…',
		aoCcEmpty: 'Nic není otevřené. Všechny dnešní objednávky jsou podané a zaplacené.',
		aoCcLaneEmpty: 'Nic tady',
		aoCcTypeDineIn: 'Dávka',
		aoCcTypePreorder: 'Předobjednávka',
		aoCcTypeDelivery: 'Donáška',
		aoCcTypeRetail: 'Maloobchod',
		aoCcTakeaway: 'Odnést',
		aoCcUrgLater: 'Později',
		aoCcUrgSoon: 'Brzy',
		aoCcUrgNow: 'Teď',
		aoCcUrgOverdue: 'Po termínu',
		aoCcIn: 'za',
		aoCcLate: 'zpět',
		aoCcMin: 'min',
		aoCcItems: 'položek',
		aoCcCounter: 'Pult',
		aoCcActPreparing: 'Začít připravovat',
		aoCcActReady: 'Připraveno',
		aoCcActServed: 'Podáno',
		aoCcActComplete: 'Dokončit',
		aoCcActCash: 'Vím hotovost',
		aoCcActCancel: 'Zrušit objednávku',
		aoCcCancelTitle: 'Zrušit tuto objednávku?',
		aoCcCancelBody: 'Kuchařka zastavená, host se neháže, a důvod jde do účetní knihy.',
		aoCcCancelReason: 'Důvod',
		aoCcCancelBack: 'Nechat',
		aoCcFilterType: 'Typ',
		aoCcFilterAll: 'Vše',
		aoCcFilterActive: 'Zobrazeno jen',
		aoCcFilterHidden: 'skryto',
		aoCcFilterEmpty: 'Žádná otevřená objednávka tohoto typu. Vymašte filtr a uvidite zbytek.',
		aoBoardDocTitle: 'Tabule objednávek · Fulala',
		aoBoardTitle: 'Tabule objednávek',
		aoBoardActive: 'aktivní',
		aoBoardLive: 'živě',
		aoBoardColNew: 'Nové',
		aoBoardColPreparing: 'Příprava',
		aoBoardColReady: 'Připraveno',
		aoBoardColServed: 'Podáno',
		aoTable: 'Stůl',
		aoBtnStart: 'Začít',
		aoBtnReady: 'Připraveno',
		aoBtnServe: 'Podat',
		aoBtnComplete: 'Dokončit',
		aoPayUnpaid: 'Nezaplaceno',
		aoPayPaid: 'Zaplaceno',
		aoPayRefunded: 'Vraceno',
		aoPayCash: 'hotovost',
		aoPayCard: 'karta',
		aoBtnCash: 'Označit zaplacené hotovostí',
		aoBtnRefund: 'Vrátit',
		aoRefundReason: 'Důvod vrácení?',
		aoPrintNone: 'ještě nevytištěno',
		aoPrintQueued: 'tiskne se…',
		aoPrintDone: 'vytištěno ✓',
		aoPrintFailed: 'tisk selhal',
		aoBtnReprintTicket: 'Vytisknout lístek znovu',
		aoBtnReprintReceipt: 'Vytisknout účtenku znovu',
		adminBadge: 'Administrace',
		adminBackToMenu: 'Zpět na menu',
		adminLogout: 'Odhlásit se',
		adminLogoutPageSigningOut: 'Odhlašování…',
		adminNavManage: 'Správa',
		adminNavConfigure: 'Nastavení',
		adminNavTools: 'Nástroje',
		adminNavDashboard: 'Přehled',
		adminNavMenuItems: 'Položky menu',
		adminNavSeating: 'Stoly a QR kódy',
		adminNavOrderBoard: 'Nástěnka objednávek',
		adminNavOrderHistory: 'Historie objednávek',
		adminNavNewOrder: 'Nová objednávka',
		adminNavQrCodes: 'QR kódy',
		adminNavDisplays: 'Obrazovky',
		adminNavLayout: 'Rozvržení',
		adminNavCanvas: 'Plátno menu',
		adminNavTheme: 'Vzhled',
		adminNavSchedule: 'Rozvrh',
		adminNavEvents: 'Události',
		adminNavLivePreview: 'Živý náhled',
		adminNavStates: 'Publikované stavy',
		adminNavPrintMenu: 'Tisk menu',
		adminNavAnalytics: 'Analytika',
		adminNavGallery: 'Galerie',
		adminNavMedia: 'Média',
		adminNavReservations: 'Rezervace',
		cmdkPlaceholder: 'Zadejte příkaz nebo hledejte…',
		cmdkEmpty: 'Žádné příkazy',
		cmdkGroupGoTo: 'Přejít na',
		cmdkGroupActions: 'Akce',
		cmdkActionToggleLang: 'Přepnout jazyk',
		cmdkActionBackToMenu: 'Zpět na menu',
		cmdkActionLogout: 'Odhlásit se',
		cmdkBarCommands: 'Příkazy',
		cmdkBarBack: 'Zpět',
		atLoginPageTitle: 'Přihlášení',
		atLoginHeading: 'FULALA Admin',
		atLoginSubtitle: 'Přihlaste se ke správě restaurace',
		atLoginEmail: 'E-mail',
		atLoginPassword: 'Heslo',
		atLoginSubmit: 'Přihlásit se',
		atLoginSubmitting: 'Přihlašování…',
		atLoginFailed: 'Přihlášení selhalo. Zkontrolujte údaje.',
		cmsSave: 'Uložit',
		cmsCancel: 'Zrušit',
		cmsDelete: 'Smazat',
		cmsEdit: 'Upravit',
		cmsAdd: 'Přidat',
		cmsSelect: 'Vybrat',
		cmsAll: 'Vše',
		cmsLive: 'V galerii',
		cmsOr: 'nebo',
		cmsTotal: 'Celkem',
		cmsFeatured: 'Doporučené',
		cmsCategories: 'Kategorie',
		cmsCategory: 'Kategorie',
		cmsTitle: 'Název',
		cmsTitleOptional: 'Název (volitelný)',
		cmsGuestName: 'Jméno hosta',
		cmsPhone: 'Telefon',
		cmsEmailOptional: 'E-mail (volitelný)',
		cmsPartySize: 'Počet osob',
		cmsDate: 'Datum',
		cmsTime: 'Čas',
		cmsNotes: 'Poznámky',
		cmsContact: 'Kontakt',
		cmsConfirm: 'Potvrdit',
		cmsMarkSeated: 'Usazen',
		cmsComplete: 'Dokončit',
		cmsNoShow: 'Nepřišel',
		cmsCancelReservation: 'Zrušit',
		cmsTableAssigned: 'Stůl přidělen',
		cmsNoTable: 'Žádný stůl',
		cmsAssignTable: 'Přidělit stůl',
		cmsSelectTable: 'Vyberte stůl...',
		cmsStatusPending: 'Čeká',
		cmsStatusConfirmed: 'Potvrzeno',
		cmsStatusSeated: 'Usazen',
		cmsStatusCompleted: 'Dokončeno',
		cmsStatusCancelled: 'Zrušeno',
		cmsStatusNoShow: 'Nepřišel',
		cmsGalleryTitle: 'Galerie',
		cmsGallerySubtitle: 'Správa fotogalere pro veřejný web',
		cmsGalleryTotalItems: 'Celkem položek',
		cmsGalleryMediaLibrary: 'Knihovna médií',
		cmsGalleryAddToGallery: 'Přidat do galerie',
		cmsGalleryNoItems: 'Žádné položky v galerii',
		cmsGallerySelectMedia: 'Vybrat médium',
		cmsGalleryAddItem: 'Přidat položku',
		cmsGalleryFeaturedBadge: 'Doporučené',
		cmsGalleryRemoveFeatured: 'Odebrat z doporučených',
		cmsGalleryAddFeatured: 'Přidat do doporučených',
		cmsGalleryDeleteConfirm: 'Odebrat tuto položku z galerie?',
		cmsGalleryEditTitle: 'Upravit položku galerie',
		cmsMediaTitle: 'Knihovna médií',
		cmsMediaSubtitle: 'Nahrávat a spravovat obrázky',
		cmsMediaUpload: 'Nahrát',
		cmsMediaDropHere: 'Přetáhněte obrázky sem, nebo',
		cmsMediaBrowse: 'vyberte',
		cmsMediaFormats: 'PNG, JPG, GIF až 10 MB',
		cmsMediaUploading: 'Nahrávání...',
		cmsMediaNoFiles: 'Zatím žádné soubory. Nahrajte obrázky.',
		cmsMediaAltText: 'Alternativní text',
		cmsMediaAltPlaceholder: 'Popište obrázek pro přístupnost',
		cmsMediaEditTitle: 'Upravit médium',
		cmsMediaDeleteConfirm: 'Smazat tento soubor? Nelze vrátit zpět.',
		cmsResTitle: 'Rezervace',
		cmsResSubtitle: 'Správa rezervací stolů',
		cmsResNew: 'Nová rezervace',
		cmsResExpectedGuests: 'Očekávání hosté',
		cmsResNoReservations: 'Žádné rezervace pro',
		cmsResCreate: 'Vytvořit rezervaci',
		// --- Seasons ---
		adminNavSeasons: 'Sezóny',
		seasonStatusLive: 'Aktivní',
		seasonStatusUpcoming: 'Nastává',
		seasonStatusPast: 'Minulé',
		seasonStatusArchived: 'Archivované',
		seasonName: 'Název',
		seasonSlug: 'Slug',
		seasonStartsAt: 'Začátek',
		seasonEndsAt: 'Konec',
		seasonHolidayKey: 'Klíč svátku',
		seasonHolidayKeyNone: 'Žádný (nastavit data ručně)',
		seasonSkin: 'Vzhled',
		seasonPalette: 'Paleta',
		seasonPaletteBg: 'Pozadí',
		seasonPaletteSurface: 'Povrch',
		seasonPaletteAccent: 'Akcent',
		seasonPaletteText: 'Text',
		seasonPaletteMuted: 'Tlumená',
		seasonPalettePrice: 'Cena',
		seasonGreeting: 'Pozdrav',
		seasonDecor: 'Dekorace',
		seasonDecorNone: 'Žádná',
		seasonDecorValentine: 'Valentýn',
		seasonDecorChristmas: 'Vánoce',
		seasonDecorEaster: 'Velikonoce',
		seasonDecorMidAutumn: 'Středu podzimu',
		seasonContentOverride: 'Přepsání obsahu',
		seasonAssign: 'Přiřazení k obrazovkám',
		seasonAssignedTo: 'Přiřazeno k',
		seasonPreview: 'Náhled',
		seasonArchive: 'Archivovat',
		seasonArchiveConfirm: 'Archivovat tuto sezónu? Obrazovky se vrátí k běžnému menu.',
		seasonCreate: 'Vytvořit sezónu',
		seasonSave: 'Uložit sezónu',
		seasonSaving: 'Ukládání…',
		seasonSaved: 'Uloženo',
		seasonUnassigned: 'Nepřiřazeno',
		seasonNoSeasons: 'Zatím žádné sezóny. Vytvořte jednu pro zobrazení jiného menu v určitém období.',
		seasonListTitle: 'Sezóny',
		seasonEditTitle: 'Upravit sezónu',
		seasonNewTitle: 'Nová sezóna',
		cmsResNewDialogTitle: 'Nová rezervace',
	},
	zh: {
		aoCcTitle: '指挥中心',
		aoCcOpen: '进行中',
		aoCcOverdue: '超时',
		aoCcDueHour: '本小时内',
		aoCcSettled: '今日已结',
		aoCcOutstanding: '未结',
		aoCcLoading: '正在读取看板…',
		aoCcEmpty: '没有进行中的订单。今日所有订单已出餐并结清。',
		aoCcLaneEmpty: '此处无内容',
		aoCcTypeDineIn: '堂食',
		aoCcTypePreorder: '预订',
		aoCcTypeDelivery: '外卖',
		aoCcTypeRetail: '零售',
		aoCcTakeaway: '外带',
		aoCcUrgLater: '稍后',
		aoCcUrgSoon: '即将',
		aoCcUrgNow: '现在',
		aoCcUrgOverdue: '超时',
		aoCcIn: '',
		aoCcLate: '延迟',
		aoCcMin: '分钟',
		aoCcItems: '件',
		aoCcCounter: '柜台',
		aoCcActPreparing: '开始备餐',
		aoCcActReady: '标记就绪',
		aoCcActServed: '标记已出',
		aoCcActComplete: '完成',
		aoCcActCash: '收现金',
		aoCcActCancel: '取消订单',
		aoCcCancelTitle: '取消此订单？',
		aoCcCancelBody: '厨房停止制作，客人不计费，原因记入账本。',
		aoCcCancelReason: '原因',
		aoCcCancelBack: '保留',
		aoCcFilterType: '类型',
		aoCcFilterAll: '全部',
		aoCcFilterActive: '仅显示',
		aoCcFilterHidden: '已隐藏',
		aoCcFilterEmpty: '该类型没有进行中的订单。清除筛选以查看其余。',
		aoBoardDocTitle: '订单看板 · Fulala',
		aoBoardTitle: '订单看板',
		aoBoardActive: '活跃',
		aoBoardLive: '实时',
		aoBoardColNew: '新单',
		aoBoardColPreparing: '备餐中',
		aoBoardColReady: '就绪',
		aoBoardColServed: '已出餐',
		aoTable: '桌号',
		aoBtnStart: '开始',
		aoBtnReady: '就绪',
		aoBtnServe: '出餐',
		aoBtnComplete: '完成',
		aoPayUnpaid: '未付款',
		aoPayPaid: '已付款',
		aoPayRefunded: '已退款',
		aoPayCash: '现金',
		aoPayCard: '卡',
		aoBtnCash: '标记现金已付',
		aoBtnRefund: '退款',
		aoRefundReason: '退款原因？',
		aoPrintNone: '尚未打印',
		aoPrintQueued: '打印中…',
		aoPrintDone: '已打印 ✓',
		aoPrintFailed: '打印失败',
		aoBtnReprintTicket: '重新打印小票',
		aoBtnReprintReceipt: '重新打印收据',
		adminBadge: '管理',
		adminBackToMenu: '返回菜单',
		adminLogout: '退出登录',
		adminLogoutPageSigningOut: '正在退出…',
		adminNavManage: '管理',
		adminNavConfigure: '配置',
		adminNavTools: '工具',
		adminNavDashboard: '仪表板',
		adminNavMenuItems: '菜单项',
		adminNavSeating: '座位与二维码',
		adminNavOrderBoard: '订单看板',
		adminNavOrderHistory: '订单历史',
		adminNavNewOrder: '新订单',
		adminNavQrCodes: '二维码',
		adminNavDisplays: '展示屏',
		adminNavLayout: '布局',
		adminNavCanvas: '菜单画布',
		adminNavTheme: '主题',
		adminNavSchedule: '排期',
		adminNavEvents: '活动',
		adminNavLivePreview: '实时预览',
		adminNavStates: '已发布状态',
		adminNavPrintMenu: '打印菜单',
		adminNavAnalytics: '分析',
		adminNavGallery: '图库',
		adminNavMedia: '媒体',
		adminNavReservations: '预订',
		cmdkPlaceholder: '输入命令或搜索…',
		cmdkEmpty: '未找到命令',
		cmdkGroupGoTo: '前往',
		cmdkGroupActions: '操作',
		cmdkActionToggleLang: '切换语言',
		cmdkActionBackToMenu: '返回菜单',
		cmdkActionLogout: '退出登录',
		cmdkBarCommands: '命令',
		cmdkBarBack: '返回',
		atLoginPageTitle: '登录',
		atLoginHeading: 'FULALA 管理',
		atLoginSubtitle: '登录以管理您的餐厅',
		atLoginEmail: '邮箱',
		atLoginPassword: '密码',
		atLoginSubmit: '登录',
		atLoginSubmitting: '登录中…',
		atLoginFailed: '登录失败，请检查您的凭据。',
		cmsSave: '保存',
		cmsCancel: '取消',
		cmsDelete: '删除',
		cmsEdit: '编辑',
		cmsAdd: '添加',
		cmsSelect: '选择',
		cmsAll: '全部',
		cmsLive: '已在画廊',
		cmsOr: '或',
		cmsTotal: '总计',
		cmsFeatured: '精选',
		cmsCategories: '分类',
		cmsCategory: '分类',
		cmsTitle: '标题',
		cmsTitleOptional: '标题（可选）',
		cmsGuestName: '客人姓名',
		cmsPhone: '电话',
		cmsEmailOptional: '邮箱（可选）',
		cmsPartySize: '人数',
		cmsDate: '日期',
		cmsTime: '时间',
		cmsNotes: '备注',
		cmsContact: '联系方式',
		cmsConfirm: '确认',
		cmsMarkSeated: '标记已入座',
		cmsComplete: '完成',
		cmsNoShow: '未到场',
		cmsCancelReservation: '取消',
		cmsTableAssigned: '已分配餐桌',
		cmsNoTable: '未分配餐桌',
		cmsAssignTable: '分配餐桌',
		cmsSelectTable: '选择餐桌...',
		cmsStatusPending: '待确认',
		cmsStatusConfirmed: '已确认',
		cmsStatusSeated: '已入座',
		cmsStatusCompleted: '已完成',
		cmsStatusCancelled: '已取消',
		cmsStatusNoShow: '未到场',
		cmsGalleryTitle: '图库',
		cmsGallerySubtitle: '管理面向公众网站的图片库',
		cmsGalleryTotalItems: '总项目',
		cmsGalleryMediaLibrary: '媒体库',
		cmsGalleryAddToGallery: '添加到图库',
		cmsGalleryNoItems: '暂无图库项目',
		cmsGallerySelectMedia: '选择媒体',
		cmsGalleryAddItem: '添加项目',
		cmsGalleryFeaturedBadge: '精选',
		cmsGalleryRemoveFeatured: '取消精选',
		cmsGalleryAddFeatured: '设为精选',
		cmsGalleryDeleteConfirm: '从图库中移除此项目？',
		cmsGalleryEditTitle: '编辑图库项目',
		cmsMediaTitle: '媒体库',
		cmsMediaSubtitle: '上传和管理图片',
		cmsMediaUpload: '上传',
		cmsMediaDropHere: '将图片拖放到此处，或',
		cmsMediaBrowse: '浏览',
		cmsMediaFormats: 'PNG、JPG、GIF，最大 10MB',
		cmsMediaUploading: '上传中...',
		cmsMediaNoFiles: '暂无媒体文件。上传一些图片开始。',
		cmsMediaAltText: '替代文本',
		cmsMediaAltPlaceholder: '为无障碍描述此图片',
		cmsMediaEditTitle: '编辑媒体',
		cmsMediaDeleteConfirm: '删除此文件？此操作无法撤销。',
		cmsResTitle: '预订',
		cmsResSubtitle: '管理餐桌预订',
		cmsResNew: '新建预订',
		cmsResExpectedGuests: '预计客人',
		cmsResNoReservations: '暂无预订',
		cmsResCreate: '创建预订',
		cmsResNewDialogTitle: '新建预订',

		// --- Seasons ---
		adminNavSeasons: '季节',
		seasonStatusLive: '进行中',
		seasonStatusUpcoming: '即将开始',
		seasonStatusPast: '已结束',
		seasonStatusArchived: '已归档',
		seasonName: '名称',
		seasonSlug: '标识',
		seasonStartsAt: '开始',
		seasonEndsAt: '结束',
		seasonHolidayKey: '节日键',
		seasonHolidayKeyNone: '无（手动设置日期）',
		seasonSkin: '皮肤',
		seasonPalette: '调色板',
		seasonPaletteBg: '背景',
		seasonPaletteSurface: '表面',
		seasonPaletteAccent: '强调色',
		seasonPaletteText: '文字',
		seasonPaletteMuted: '弱化',
		seasonPalettePrice: '价格',
		seasonGreeting: '问候语',
		seasonDecor: '装饰',
		seasonDecorNone: '无',
		seasonDecorValentine: '情人节',
		seasonDecorChristmas: '圣诞节',
		seasonDecorEaster: '复活节',
		seasonDecorMidAutumn: '中秋节',
		seasonContentOverride: '内容覆盖',
		seasonAssign: '分配到屏幕',
		seasonAssignedTo: '已分配到',
		seasonPreview: '预览',
		seasonArchive: '归档',
		seasonArchiveConfirm: '归档此季节？屏幕将恢复为常规菜单。',
		seasonCreate: '创建季节',
		seasonSave: '保存季节',
		seasonSaving: '保存中…',
		seasonSaved: '已保存',
		seasonUnassigned: '未分配',
		seasonNoSeasons: '暂无季节。创建一个以在特定日期范围显示不同菜单。',
		seasonListTitle: '季节',
		seasonEditTitle: '编辑季节',
		seasonNewTitle: '新季节',
	},
};

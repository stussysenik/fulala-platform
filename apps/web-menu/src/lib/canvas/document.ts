/**
 * Canvas document model — the universal JSON that drives every output.
 *
 * A {@link CanvasDoc} is a frame ({@link PageFormat}) + a layout mode + a flat
 * list of {@link CanvasNode}s. The SAME document renders three ways depending
 * on `mode`:
 *   - flow     — nodes auto-stack top-to-bottom (TV-legibility-safe; today's
 *                section behaviour). Node x/y are ignored; order + w drive it.
 *   - canvas   — free placement: every node honours x/y/w/h/rotation (tldraw-
 *                style). This is where "spatial" composition lives.
 *   - document — paginated reflow for multi-page print.
 *
 * Backward-compatibility: a node of type `section` wraps a legacy
 * SectionInstance and renders through the proven SECTION_REGISTRY, so existing
 * published pages migrate in losslessly and keep showing on the TV while the
 * richer node types (text/foodItem/foodGrid/image/shape/banner) grow around
 * them. See {@link fromSectionConfig}.
 *
 * Validation lives here (pure TS) and runs at the Convex write boundary — a TV
 * can trust whatever is stored, same idiom as sectionConfig.ts.
 */
import { DEFAULT_FORMAT_ID, getFormat, getFormatOrDefault, type PageFormat } from './formats';
import type { TypeRole } from './typography';
import { styleForRole, type TypeStyle } from './typography';
import type { DisplaySectionConfig, SectionInstance } from '../domain/sectionConfig';

export type LayoutMode = 'flow' | 'canvas' | 'document';

export type NodeType =
	| 'section'
	| 'text'
	| 'foodItem'
	| 'foodGrid'
	| 'image'
	| 'shape'
	| 'banner';

/** Geometry + chrome every node carries, measured in DESIGN px. */
export interface NodeFrame {
	x: number;
	y: number;
	w: number;
	h: number;
	rotation: number;
	z: number;
	locked: boolean;
	visible: boolean;
}

interface NodeBase extends NodeFrame {
	id: string;
	type: NodeType;
}

export interface SectionNode extends NodeBase {
	type: 'section';
	/** A legacy SectionInstance, rendered by the existing component registry. */
	sectionType: string;
	props: Record<string, unknown>;
}

export interface TextNode extends NodeBase {
	type: 'text';
	role: TypeRole;
	text: string;
	textLocal?: string;
	/** Per-node typography overrides on top of the role defaults. */
	style: TypeStyle;
	color?: string;
}

export interface FoodItemNode extends NodeBase {
	type: 'foodItem';
	/** Live menu item this card binds to; resolved against Convex at render. */
	menuItemId: string;
	showPhoto: boolean;
	showPrice: boolean;
	showChinese: boolean;
}

export interface FoodGridNode extends NodeBase {
	type: 'foodGrid';
	categoryName: string;
	columns: number; // 0 = single row
	gap: number; // design px
	photoSize: 's' | 'm' | 'l';
	showPhotos: boolean;
	/** Picture-only wall: render just the photos, no names/prices. */
	photosOnly: boolean;
	showPrices: boolean;
	showChinese: boolean;
	/** Dotted leader between name and price (classic printed-menu list style). */
	leader: boolean;
	maxItems: number; // 0 = all
	/** Hand-ordered item ids (hybrid mode C); empty = category default order. */
	itemOrder: string[];
}

export interface ImageNode extends NodeBase {
	type: 'image';
	storageId?: string;
	url?: string;
	fit: 'cover' | 'contain';
	radius: number;
}

export interface ShapeNode extends NodeBase {
	type: 'shape';
	shape: 'rect' | 'ellipse' | 'line';
	fill?: string;
	stroke?: string;
	strokeWidth: number;
	radius: number;
}

export interface BannerNode extends NodeBase {
	type: 'banner';
	text: string;
	textLocal?: string;
	variant: 'accent' | 'plain';
}

export type CanvasNode =
	| SectionNode
	| TextNode
	| FoodItemNode
	| FoodGridNode
	| ImageNode
	| ShapeNode
	| BannerNode;

export interface CanvasDoc {
	version: 1;
	slug: string;
	name: string;
	formatId: string;
	mode: LayoutMode;
	theme?: { accent?: string; paper?: string; ink?: string };
	nodes: CanvasNode[];
}

export const NODE_TYPES: NodeType[] = [
	'text',
	'foodItem',
	'foodGrid',
	'image',
	'shape',
	'banner',
	'section',
];

const LAYOUT_MODES: LayoutMode[] = ['flow', 'canvas', 'document'];

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

let idCounter = 0;
/**
 * Deterministic-enough id (no Date.now/Math.random — those break Convex
 * isolates and replay). Monotonic per process; callers de-dupe against a doc's
 * existing ids via {@link uniqueNodeId} when inserting.
 */
function rawId(type: string): string {
	idCounter += 1;
	return `${type}-${idCounter}`;
}

export function uniqueNodeId(doc: CanvasDoc, type: NodeType): string {
	const taken = new Set(doc.nodes.map((n) => n.id));
	let n = 1;
	let candidate = `${type}-${n}`;
	while (taken.has(candidate)) {
		n += 1;
		candidate = `${type}-${n}`;
	}
	return candidate;
}

function baseFrame(partial: Partial<NodeFrame> = {}): NodeFrame {
	return {
		x: partial.x ?? 0,
		y: partial.y ?? 0,
		w: partial.w ?? 480,
		h: partial.h ?? 160,
		rotation: partial.rotation ?? 0,
		z: partial.z ?? 0,
		locked: partial.locked ?? false,
		visible: partial.visible ?? true,
	};
}

/** Default geometry per node type (canvas-mode starting size, in design px). */
const DEFAULT_SIZE: Record<NodeType, { w: number; h: number }> = {
	section: { w: 1080, h: 320 },
	text: { w: 720, h: 120 },
	foodItem: { w: 480, h: 220 },
	foodGrid: { w: 1080, h: 640 },
	image: { w: 480, h: 480 },
	shape: { w: 360, h: 360 },
	banner: { w: 1080, h: 140 },
};

export function createNode(type: NodeType, partial: Partial<CanvasNode> = {}): CanvasNode {
	const frame = baseFrame({ ...DEFAULT_SIZE[type], ...partial });
	const id = (partial as { id?: string }).id ?? rawId(type);
	switch (type) {
		case 'text':
			return { id, type, ...frame, role: 'body', text: 'Text', style: styleForRole('body') };
		case 'foodItem':
			return {
				id,
				type,
				...frame,
				menuItemId: '',
				showPhoto: true,
				showPrice: true,
				showChinese: true,
			};
		case 'foodGrid':
			return {
				id,
				type,
				...frame,
				categoryName: '',
				columns: 0,
				gap: 24,
				photoSize: 'm',
				showPhotos: true,
				photosOnly: false,
				showPrices: true,
				showChinese: true,
				leader: false,
				maxItems: 0,
				itemOrder: [],
			};
		case 'image':
			return { id, type, ...frame, fit: 'cover', radius: 12 };
		case 'shape':
			return { id, type, ...frame, shape: 'rect', strokeWidth: 0, radius: 0, fill: '#c8412b' };
		case 'banner':
			return { id, type, ...frame, text: '', variant: 'accent' };
		case 'section':
			return { id, type, ...frame, sectionType: 'text-banner', props: {} };
	}
}

export function defaultDoc(slug: string, formatId = DEFAULT_FORMAT_ID): CanvasDoc {
	return { version: 1, slug, name: slug, formatId, mode: 'flow', nodes: [] };
}

// ---------------------------------------------------------------------------
// Migration: legacy SectionConfig → CanvasDoc (flow of section nodes)
// ---------------------------------------------------------------------------

/**
 * Wrap each legacy SectionInstance as a `section` node in a flow document.
 * Lossless: the existing renderer keeps drawing these, so a migrated page
 * looks identical on the TV the moment it is converted.
 */
export function fromSectionConfig(config: DisplaySectionConfig, slug: string): CanvasDoc {
	const doc = defaultDoc(slug);
	doc.nodes = config.sections.map((s: SectionInstance, i: number) => ({
		id: s.id,
		type: 'section' as const,
		...baseFrame({ ...DEFAULT_SIZE.section, z: i, visible: s.visible }),
		sectionType: s.type,
		props: s.props,
	}));
	return doc;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export function boundingBox(nodes: CanvasNode[]): Box {
	if (nodes.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const n of nodes) {
		minX = Math.min(minX, n.x);
		minY = Math.min(minY, n.y);
		maxX = Math.max(maxX, n.x + n.w);
		maxY = Math.max(maxY, n.y + n.h);
	}
	return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/**
 * Nodes that spill outside the frame in canvas mode — the overflow guardrail
 * so an export never silently clips. Flow/document modes manage their own
 * reflow and are exempt.
 */
export function overflowNodes(doc: CanvasDoc, format?: PageFormat): CanvasNode[] {
	if (doc.mode !== 'canvas') return [];
	const f = format ?? getFormatOrDefault(doc.formatId);
	return doc.nodes.filter(
		(n) =>
			n.visible &&
			(n.x < 0 || n.y < 0 || n.x + n.w > f.px.width || n.y + n.h > f.px.height),
	);
}

// ---------------------------------------------------------------------------
// Validation — truth at the write boundary
// ---------------------------------------------------------------------------

function isFiniteNumber(v: unknown): v is number {
	return typeof v === 'number' && Number.isFinite(v);
}

function validateNode(node: unknown, index: number): string[] {
	const errs: string[] = [];
	const where = `node[${index}]`;
	if (typeof node !== 'object' || node === null) return [`${where} must be an object`];
	const n = node as Record<string, unknown>;
	if (typeof n.id !== 'string' || n.id.length === 0) errs.push(`${where}.id must be a non-empty string`);
	if (!NODE_TYPES.includes(n.type as NodeType)) errs.push(`${where}.type "${String(n.type)}" is unknown`);
	for (const k of ['x', 'y', 'w', 'h', 'rotation', 'z'] as const) {
		if (!isFiniteNumber(n[k])) errs.push(`${where}.${k} must be a finite number`);
	}
	if (isFiniteNumber(n.w) && n.w < 0) errs.push(`${where}.w must be ≥ 0`);
	if (isFiniteNumber(n.h) && n.h < 0) errs.push(`${where}.h must be ≥ 0`);
	if (typeof n.visible !== 'boolean') errs.push(`${where}.visible must be a boolean`);
	if (typeof n.locked !== 'boolean') errs.push(`${where}.locked must be a boolean`);
	return errs;
}

export function validateDoc(doc: unknown): string[] {
	const errs: string[] = [];
	if (typeof doc !== 'object' || doc === null) return ['document must be an object'];
	const d = doc as Record<string, unknown>;
	if (d.version !== 1) errs.push('version must be 1');
	if (typeof d.slug !== 'string' || d.slug.length === 0) errs.push('slug must be a non-empty string');
	if (typeof d.name !== 'string') errs.push('name must be a string');
	if (typeof d.formatId !== 'string' || !getFormat(d.formatId)) {
		errs.push('formatId must reference a known format');
	}
	if (!LAYOUT_MODES.includes(d.mode as LayoutMode)) errs.push(`mode "${String(d.mode)}" is unknown`);
	if (!Array.isArray(d.nodes)) {
		errs.push('nodes must be an array');
	} else {
		const ids = new Set<string>();
		d.nodes.forEach((node, i) => {
			errs.push(...validateNode(node, i));
			const id = (node as { id?: string })?.id;
			if (typeof id === 'string') {
				if (ids.has(id)) errs.push(`node[${i}].id "${id}" is duplicated`);
				ids.add(id);
			}
		});
	}
	return errs;
}

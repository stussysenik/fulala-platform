/**
 * Visual Builder Touch, Drag & Gesture Mathematics
 *
 * Implements 60fps pointer, touch, and direct manipulation math for the visual canvas.
 */

export interface Point2D {
	x: number;
	y: number;
}

export interface Rect2D {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface DragDelta {
	dx: number;
	dy: number;
}

export interface ResizeConstraints {
	minWidth?: number;
	minHeight?: number;
	maxWidth?: number;
	maxHeight?: number;
}

/**
 * Calculate drag delta between start and current points, taking canvas zoom into account.
 */
export function calculateDragDelta(start: Point2D, current: Point2D, zoomScale: number = 1.0): DragDelta {
	const scale = zoomScale > 0 ? zoomScale : 1.0;
	return {
		dx: (current.x - start.x) / scale,
		dy: (current.y - start.y) / scale,
	};
}

/**
 * Apply directional resize delta to an existing rectangle geometry with constraint clamping.
 */
export function applyResizeDelta(
	original: Rect2D,
	handle: ResizeHandle,
	delta: DragDelta,
	constraints: ResizeConstraints = {}
): Rect2D {
	const minW = constraints.minWidth ?? 20;
	const minH = constraints.minHeight ?? 20;
	const maxW = constraints.maxWidth ?? 5000;
	const maxH = constraints.maxHeight ?? 5000;

	let { x, y, width, height } = original;

	if (handle.includes('e')) {
		width = Math.min(maxW, Math.max(minW, original.width + delta.dx));
	}
	if (handle.includes('s')) {
		height = Math.min(maxH, Math.max(minH, original.height + delta.dy));
	}
	if (handle.includes('w')) {
		const desiredW = original.width - delta.dx;
		const clampedW = Math.min(maxW, Math.max(minW, desiredW));
		x = original.x + (original.width - clampedW);
		width = clampedW;
	}
	if (handle.includes('n')) {
		const desiredH = original.height - delta.dy;
		const clampedH = Math.min(maxH, Math.max(minH, desiredH));
		y = original.y + (original.height - clampedH);
		height = clampedH;
	}

	return { x, y, width, height };
}

/**
 * Snap coordinate or dimension value to the nearest grid step.
 */
export function snapToGrid(value: number, gridSize: number = 8): number {
	if (gridSize <= 1) return value;
	return Math.round(value / gridSize) * gridSize;
}

/**
 * Clamp rectangle strictly inside bounding container rectangle.
 */
export function clampToBounds(rect: Rect2D, bounds: Rect2D): Rect2D {
	let { x, y, width, height } = rect;

	width = Math.min(width, bounds.width);
	height = Math.min(height, bounds.height);

	x = Math.max(bounds.x, Math.min(x, bounds.x + bounds.width - width));
	y = Math.max(bounds.y, Math.min(y, bounds.y + bounds.height - height));

	return { x, y, width, height };
}

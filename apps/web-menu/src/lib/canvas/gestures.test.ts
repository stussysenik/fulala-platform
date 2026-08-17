import { describe, it, expect } from 'vitest';
import {
	calculateDragDelta,
	applyResizeDelta,
	snapToGrid,
	clampToBounds,
	type Point2D,
	type Rect2D,
	type ResizeHandle,
} from './gestures';

describe('Visual Builder Touch, Drag & Gesture Mathematics', () => {
	it('calculates pointer drag translation accurately', () => {
		const start: Point2D = { x: 100, y: 150 };
		const current: Point2D = { x: 145, y: 210 };
		const scale = 1.0;

		const delta = calculateDragDelta(start, current, scale);
		expect(delta.dx).toBe(45);
		expect(delta.dy).toBe(60);

		// With zoom scale 0.5 (canvas zoomed out)
		const deltaZoomed = calculateDragDelta(start, current, 0.5);
		expect(deltaZoomed.dx).toBe(90);
		expect(deltaZoomed.dy).toBe(120);
	});

	it('applies directional handle resizing with min dimension clamping', () => {
		const original: Rect2D = { x: 50, y: 50, width: 200, height: 100 };

		// Resize from bottom-right (se)
		const resizedSE = applyResizeDelta(original, 'se', { dx: 30, dy: 40 }, { minWidth: 50, minHeight: 50 });
		expect(resizedSE.x).toBe(50);
		expect(resizedSE.y).toBe(50);
		expect(resizedSE.width).toBe(230);
		expect(resizedSE.height).toBe(140);

		// Resize from top-left (nw)
		const resizedNW = applyResizeDelta(original, 'nw', { dx: 20, dy: 10 }, { minWidth: 50, minHeight: 50 });
		expect(resizedNW.x).toBe(70);
		expect(resizedNW.y).toBe(60);
		expect(resizedNW.width).toBe(180);
		expect(resizedNW.height).toBe(90);

		// Respect minimum size constraint
		const clamped = applyResizeDelta(original, 'se', { dx: -180, dy: -80 }, { minWidth: 50, minHeight: 50 });
		expect(clamped.width).toBe(50);
		expect(clamped.height).toBe(50);
	});

	it('snaps coordinates and sizes to grid threshold', () => {
		expect(snapToGrid(43, 8)).toBe(40);
		expect(snapToGrid(46, 8)).toBe(48);
		expect(snapToGrid(102, 10)).toBe(100);
		expect(snapToGrid(107, 10)).toBe(110);
	});

	it('clamps element geometry strictly within container bounds', () => {
		const bounds: Rect2D = { x: 0, y: 0, width: 1080, height: 1920 };

		// Position out of bounds left/top
		const clamped1 = clampToBounds({ x: -20, y: -50, width: 200, height: 200 }, bounds);
		expect(clamped1.x).toBe(0);
		expect(clamped1.y).toBe(0);

		// Position out of bounds right/bottom
		const clamped2 = clampToBounds({ x: 950, y: 1800, width: 200, height: 200 }, bounds);
		expect(clamped2.x).toBe(880);
		expect(clamped2.y).toBe(1720);
	});
});

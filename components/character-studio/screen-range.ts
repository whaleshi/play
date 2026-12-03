import { combatCamera } from "./game-camera";
import type { FieldBounds } from "./movement";
export type ScreenRange = FieldBounds & { minY: number; maxY: number };
export function screenRange(game: boolean): ScreenRange {
	const camera = combatCamera(game);
	return {
		minX: -camera.x / camera.scale,
		maxX: (480 - camera.x) / camera.scale,
		minY: -camera.y / camera.scale,
		maxY: (228 - camera.y) / camera.scale,
	};
}
export function screenEdge(x: number, direction: number, range: FieldBounds) {
	return direction < 0 ? Math.min(x, range.minX) : Math.max(x, range.maxX);
}
export function inScreen(x: number, y: number, range: ScreenRange, trail = 0) {
	return (
		x >= range.minX - trail &&
		x <= range.maxX + trail &&
		y >= range.minY - trail &&
		y <= range.maxY + trail
	);
}

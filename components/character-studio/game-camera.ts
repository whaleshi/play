import { FIELD_FLOOR, TRAINING_BOUNDS, type FieldBounds } from "./movement";
// Pull the combat layer back around the fixed stage center, never the moving player.
// The same transform covers characters, equipment, projectiles and hit effects.
export const GAME_COMBAT_ZOOM = 0.6;
export function combatCamera(game: boolean) {
	const scale = game ? GAME_COMBAT_ZOOM : 1;
	return { scale, x: 240 * (1 - scale), y: FIELD_FLOOR * (1 - scale) };
}

export function combatViewBounds(camera: ReturnType<typeof combatCamera>) {
	return {
		w: Math.ceil(480 / camera.scale) + 4,
		h: Math.ceil(228 / camera.scale) + 4,
		ox: Math.floor(-camera.x / camera.scale) - 2,
		oy: Math.floor(-camera.y / camera.scale) - 2,
	};
}

/** Convert screen edges back to world coordinates, leaving room for the actor silhouette. */
export function movementBounds(game: boolean): FieldBounds {
	if (!game) return TRAINING_BOUNDS;
	const camera = combatCamera(true),
		inset = 18;
	return {
		minX: (inset - camera.x) / camera.scale,
		maxX: (480 - inset - camera.x) / camera.scale,
	};
}

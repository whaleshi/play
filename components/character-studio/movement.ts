export const FIELD_WIDTH = 480;
export const FIELD_FLOOR = 190;
export const WALK_SPEED = 80;
export const RUN_SPEED = 160;
export type FieldBounds = { minX: number; maxX: number };
export const TRAINING_BOUNDS: FieldBounds = {
	minX: 70,
	maxX: FIELD_WIDTH - 70,
};
export function clampFieldX(x: number, bounds: FieldBounds = TRAINING_BOUNDS) {
	return Math.max(bounds.minX, Math.min(bounds.maxX, x));
}
export function moveOnField(
	x: number,
	left: boolean,
	right: boolean,
	seconds: number,
	sprint = false,
	bounds: FieldBounds = TRAINING_BOUNDS
) {
	const direction = Number(right) - Number(left);
	const nextX = clampFieldX(
		x + direction * (sprint ? RUN_SPEED : WALK_SPEED) * seconds,
		bounds
	);
	return { x: nextX, direction, moving: nextX !== x };
}

export const JUMP_SPEED = 220;
export const MOVE_ANIMATION_RATE = 8 / 7;
export const ARCHER_ATTACK_SECONDS = 0.5;
export const ARCHER_ATTACK_RATE = 2.4 / ARCHER_ATTACK_SECONDS;
export function beginJump(jumpsUsed: number) {
	return jumpsUsed < 2
		? { jumpsUsed: jumpsUsed + 1, velocity: JUMP_SPEED }
		: null;
}
export const GRAVITY = 650;
export const LAND_DURATION = 0.12;
export function jumpOnField(height: number, velocity: number, seconds: number) {
	if (seconds <= 0) return { height, velocity };
	const nextHeight =
		height + velocity * seconds - (GRAVITY * seconds * seconds) / 2;
	return nextHeight <= 0
		? { height: 0, velocity: 0 }
		: { height: nextHeight, velocity: velocity - GRAVITY * seconds };
}

export const GUNNER_ATTACK_SECONDS = 0.5;
export const GUNNER_ATTACK_RATE = 2.4 / GUNNER_ATTACK_SECONDS;
export const GUNNER_SHOTS = [0.18];
export const GUNNER_RELEASE = GUNNER_SHOTS[0];
export function gunnerAttackSeconds(weapon: string) {
	return weapon === "gatling" ? 1.35 : GUNNER_ATTACK_SECONDS;
}
export function gunnerAttackRate(weapon: string) {
	return 2.4 / gunnerAttackSeconds(weapon);
}
export function gunnerShotsBetween(
	previous: number,
	current: number,
	weapon = "pistol"
) {
	const shots =
		weapon === "gatling"
			? Array.from({ length: 12 }, (_, i) => 0.2 + i / 12)
			: weapon === "homing"
				? [0.12, 0.26, 0.4]
				: GUNNER_SHOTS;
	return previous < 0
		? []
		: shots.flatMap((release, index) =>
				previous < release && current >= release ? [index] : []
			);
}

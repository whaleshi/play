export type ThreatKind = "arrow" | "bullet" | "rocket" | "beam";
export type SwordGuard = { active: boolean; age: number; facing: number };
export const PERFECT_GUARD_WINDOW = 0.2;
export const GUARD_DAMAGE_MULTIPLIER = 0.4;
export function resolveSwordGuard(
	guard: SwordGuard,
	incomingDirection: number,
	kind: ThreatKind
) {
	if (!guard.active || incomingDirection * guard.facing >= 0)
		return { result: "hit" as const, damage: 1 };
	if (kind === "rocket" || kind === "beam")
		return { result: "mitigate" as const, damage: GUARD_DAMAGE_MULTIPLIER };
	return guard.age <= PERFECT_GUARD_WINDOW
		? { result: "parry" as const, damage: 0 }
		: { result: "block" as const, damage: 0 };
}
/** Swept segment against a body or sword plane, including vertical overlap. */
export function crossesGuard(
	from: number,
	to: number,
	y: number,
	x: number,
	floorY: number,
	front = 0
) {
	const at = x + front;
	return (
		Math.min(from, to) <= at &&
		Math.max(from, to) >= at &&
		y >= floorY - 86 &&
		y <= floorY - 5
	);
}
export type GuardThreat = {
	x: number;
	y: number;
	direction: number;
	kind: ThreatKind;
	age: number;
	reflected: boolean;
	sourceX: number;
};
export function makeGuardThreat(
	x: number,
	side: number,
	kind: ThreatKind
): GuardThreat {
	const sourceX = side > 0 ? 442 : 38;
	return {
		x: sourceX,
		y: 142,
		direction: sourceX > x ? -1 : 1,
		kind,
		age: 0,
		reflected: false,
		sourceX,
	};
}
export const THREAT_SPEED = {
	arrow: 180,
	bullet: 300,
	rocket: 130,
	beam: 0,
} as const;
export function reflectGuardThreat(shot: GuardThreat, contactX: number) {
	shot.reflected = true;
	shot.direction *= -1;
	shot.x = contactX + shot.direction * 5;
}

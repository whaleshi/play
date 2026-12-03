import { FIELD_FLOOR } from "./movement";
import type { TrainingTarget } from "./training-targets";
import type { CharacterPose } from "./pose";
export function aimAtTarget(
	x: number,
	y: number,
	facing: number,
	targets: TrainingTarget[],
	range = Infinity
) {
	const target = targets
		.filter(
			(t) =>
				Math.hypot(t.x - x, FIELD_FLOOR - (t.lift ?? 0) - 44 - y) <=
				range
		)
		.sort((a, b) => {
			const da = Math.hypot(
					a.x - x,
					FIELD_FLOOR - (a.lift ?? 0) - 44 - y
				),
				db = Math.hypot(b.x - x, FIELD_FLOOR - (b.lift ?? 0) - 44 - y);
			return Math.abs(da - db) < 1
				? ((b.x - x) * facing > 0 ? 1 : 0) -
						((a.x - x) * facing > 0 ? 1 : 0)
				: da - db;
		})[0];
	if (!target)
		return {
			target: undefined,
			direction: facing,
			angle: facing < 0 ? Math.PI : 0,
			tilt: 0,
			dx: facing,
			dy: 0,
		};
	const vx = target.x - x,
		vy = FIELD_FLOOR - (target.lift ?? 0) - 44 - y,
		length = Math.hypot(vx, vy) || 1;
	const direction = vx < 0 ? -1 : vx > 0 ? 1 : facing;
	return {
		target,
		direction,
		angle: Math.atan2(vy, vx),
		tilt: Math.atan2(vy, Math.abs(vx)),
		dx: vx / length,
		dy: vy / length,
	};
}
/** Rotate only the arm goals and weapon; lower-body animation remains unchanged. */
export function applyRangedAim(
	pose: CharacterPose,
	tilt: number
): CharacterPose {
	const next: CharacterPose = { ...pose },
		cx = 1,
		cy = -25,
		cs = Math.cos(tilt),
		sn = Math.sin(tilt);
	for (const [xKey, yKey] of [
		["fx", "fy"],
		["bx", "by"],
	]) {
		const x = Number(pose[xKey]) - cx,
			y = Number(pose[yKey]) - cy;
		next[xKey] = cx + x * cs - y * sn;
		next[yKey] = cy + x * sn + y * cs;
	}
	next.sa = Number(pose.sa ?? 0) - tilt;
	return next;
}
/** Swept 2D segment/body collision, so a fast diagonal shot cannot skip a target. */
export function findRangedHit(
	fromX: number,
	fromY: number,
	toX: number,
	toY: number,
	targets: TrainingTarget[]
) {
	let nearest:
		| {
				target: TrainingTarget;
				x: number;
				y: number;
				direction: number;
				t: number;
		  }
		| undefined;
	const dx = toX - fromX,
		dy = toY - fromY;
	for (const target of targets) {
		let enter = 0,
			leave = 1;
		let intersects = true;
		for (const [from, delta, min, max] of [
			[fromX, dx, target.x - 13, target.x + 13],
			[
				fromY,
				dy,
				FIELD_FLOOR - (target.lift ?? 0) - 78,
				FIELD_FLOOR - (target.lift ?? 0) - 9,
			],
		]) {
			if (Math.abs(delta) < 1e-8) {
				if (from < min || from > max) intersects = false;
				continue;
			}
			const a = (min - from) / delta,
				b = (max - from) / delta;
			enter = Math.max(enter, Math.min(a, b));
			leave = Math.min(leave, Math.max(a, b));
		}
		if (
			intersects &&
			enter <= leave &&
			enter <= 1 &&
			leave >= 0 &&
			(!nearest || enter < nearest.t)
		)
			nearest = {
				target,
				x: fromX + dx * enter,
				y: fromY + dy * enter,
				direction: dx >= 0 ? 1 : -1,
				t: enter,
			};
	}
	return nearest ?? null;
}

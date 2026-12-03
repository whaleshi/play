import type { ScreenRange } from "./screen-range";
import { aimAtTarget, findRangedHit } from "./ranged-aim";
import * as emp from "./pixelfx/fx/scifi/emp-blast.js";
import * as grid from "./pixelfx/fx/scifi/laser-grid.js";
import * as field from "./pixelfx/fx/scifi/force-field.js";
import * as core from "./pixelfx/fx/scifi/energy-core.js";
import * as tractor from "./pixelfx/fx/scifi/tractor-beam.js";
import * as warpIn from "./pixelfx/fx/scifi/warp-in.js";
import * as warpOut from "./pixelfx/fx/scifi/warp-out.js";
import * as laser from "./pixelfx/fx/projectiles/laser-bolt.js";
import * as hitSpark from "./pixelfx/fx/impacts/hit-spark.js";
import { wrapFx } from "./pixel-effect";
import { warpDestination, type EngineerAction } from "./engineer-moves";
import { type BodyActor } from "./body-status";
import type { TrainingTarget } from "./training-targets";
import type { ArrowImpact } from "./hit-effects";
import { FIELD_FLOOR, clampFieldX, type FieldBounds } from "./movement";
export const TECH_PALETTE = [
	"#061526",
	"#10354d",
	"#176480",
	"#228dae",
	"#41c6e1",
	"#8aeef5",
	"#d4fcff",
	"#ffffff",
];
export type EngineerBarrier = { x: number; radius: number; remaining: number };
export type EngineerCast = {
	effects: ArrowImpact[];
	barrier?: EngineerBarrier;
};
export function engineerTarget(
	x: number,
	direction: number,
	targets: TrainingTarget[]
) {
	return targets
		.filter(
			(t) =>
				(t.x - x) * direction > 16 && (t.x - x) * direction <= Infinity
		)
		.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
}
export function createEngineerImpact(x: number, y: number, seed: number) {
	return wrapFx(
		hitSpark,
		x,
		FIELD_FLOOR,
		1,
		{ height: FIELD_FLOOR - y, palette: TECH_PALETTE, seed },
		0.45,
		0,
		1
	);
}
function timedEffect(
	effect: ArrowImpact,
	fn: (age: number, dt: number) => void
) {
	let age = 0;
	const update = effect.update;
	effect.update = (dt) => {
		age += dt;
		update(dt);
		fn(age, dt);
	};
	return effect;
}
export function createEngineerCast(
	action: EngineerAction,
	x: number,
	y: number,
	direction: number,
	targets: TrainingTarget[],
	hit: (target: TrainingTarget, x: number, y: number) => void,
	actor: BodyActor,
	seed = 3,
	bounds?: FieldBounds,
	view: ScreenRange = {
		minX: bounds?.minX ?? 0,
		maxX: bounds?.maxX ?? 480,
		minY: 0,
		maxY: 228,
	},
	placement?: { centerX: number }
): EngineerCast {
	targets = targets.filter((t) => t.x >= view.minX && t.x <= view.maxX);
	const target = engineerTarget(x, direction, targets),
		center =
			placement?.centerX ??
			(target
				? target.x
				: clampFieldX(
						x + direction * 150,
						bounds ?? { minX: 38, maxX: 442 }
					));
	if (action === "pulse") {
		let px = x + direction * 38,
			age = 0,
			finished = false;
		let sy = y - 48;
		const aim =
			y < FIELD_FLOOR - 1
				? aimAtTarget(
						px,
						sy,
						direction,
						targets.filter(
							(t) => t.x >= view.minX && t.x <= view.maxX
						),
						Infinity
					)
				: undefined;
		const dx = aim?.target ? aim.dx : direction,
			dy = aim?.target ? aim.dy : 0;
		if (aim?.target) direction = aim.direction;
		const effect = wrapFx(
			laser,
			px,
			sy,
			direction,
			{ seed, length: 17, palette: TECH_PALETTE },
			3,
			0,
			1,
			1,
			aim?.tilt ?? 0
		);
		const update = effect.update,
			done = effect.done;
		effect.update = (dt) => {
			const from = px,
				fromY = sy;
			px += dx * 430 * dt;
			sy += dy * 430 * dt;
			age += dt;
			update(dt);
			effect.follow(px, sy, direction);
			const contact = findRangedHit(from, fromY, px, sy, targets);
			if (contact && !finished) {
				finished = true;
				hit(contact.target, contact.x, contact.y);
			}
		};
		effect.done = () =>
			finished ||
			done() ||
			age > 3 ||
			px < view.minX - 30 ||
			px > view.maxX + 30 ||
			sy < view.minY - 30 ||
			sy > view.maxY + 30;
		return { effects: [effect] };
	}
	if (action === "warp") {
		const end = warpDestination(x, direction, bounds);
		return {
			effects: [
				wrapFx(warpOut, x, y, direction, { actor, seed }, 0.9, 0, 2, 3),
				wrapFx(
					warpIn,
					end,
					y,
					direction,
					{ actor, seed: seed + 1, width: 11 },
					1,
					0.4,
					2,
					3
				),
			],
		};
	}
	if (action === "field")
		return {
			effects: [
				wrapFx(field, x, FIELD_FLOOR, 1, { seed, radius: 44 }, 3.5),
				wrapFx(
					core,
					x - direction * 25,
					FIELD_FLOOR,
					1,
					{ seed, palette: TECH_PALETTE },
					3.5,
					0,
					0.55
				),
			],
			barrier: { x, radius: 88, remaining: 3.5 },
		};
	if (action === "emp") {
		let struck = false;
		const effect = wrapFx(
			emp,
			center,
			FIELD_FLOOR,
			1,
			{ seed, radius: 56 },
			3.2
		);
		timedEffect(effect, (age) => {
			if (age < 0.42 || struck) return;
			struck = true;
			for (const t of targets)
				if (Math.abs(t.x - center) <= 112 && (t.lift ?? 0) < 90) {
					t.stunned = 2;
					hit(t, t.x, FIELD_FLOOR - (t.lift ?? 0) - 44);
				}
		});
		return { effects: [effect] };
	}
	if (action === "grid") {
		const cx = clampFieldX(
				center,
				bounds
					? { minX: bounds.minX + 30, maxX: bounds.maxX - 30 }
					: { minX: 80, maxX: 400 }
			),
			effect = wrapFx(grid, cx, FIELD_FLOOR, 1, { seed }, 3.1, 0, 1.5);
		let pulse = 0;
		timedEffect(effect, (age) => {
			while (age >= (pulse + 1) * 0.45 && pulse < 6) {
				pulse++;
				for (const t of targets)
					if (Math.abs(t.x - cx) <= 66 && (t.lift ?? 0) < 88)
						hit(t, t.x, FIELD_FLOOR - (t.lift ?? 0) - 44);
			}
		});
		return { effects: [effect] };
	}
	const affected = targets.filter((t) => Math.abs(t.x - center) <= 42),
		effect = wrapFx(tractor, center, FIELD_FLOOR, 1, { seed }, 2.4, 0, 1.7);
	let struck = false;
	timedEffect(effect, (age) => {
		const u = Math.max(0, Math.min(1, age / 2.3));
		for (const t of affected) {
			t.lift = age >= 2.3 ? 0 : Math.sin(Math.PI * u) * 55;
			t.stunned = Math.max(t.stunned ?? 0, 0.15);
		}
		if (age >= 0.5 && !struck) {
			struck = true;
			for (const t of affected)
				hit(t, t.x, FIELD_FLOOR - (t.lift ?? 0) - 44);
		}
	});
	return { effects: [effect] };
}
/** First outside-to-inside intersection with a deployed dome, using swept motion. */
export function barrierContact(
	from: number,
	to: number,
	y: number,
	barriers: EngineerBarrier[]
) {
	const candidates = barriers.flatMap((b) => {
		const dy = FIELD_FLOOR - y;
		if (b.remaining <= 0 || dy < 0 || dy > b.radius) return [];
		const half = Math.sqrt(b.radius * b.radius - dy * dy),
			side = from >= b.x ? 1 : -1,
			contact = b.x + side * half;
		if (Math.abs(from - b.x) < half) return [];
		return Math.min(from, to) <= contact && Math.max(from, to) >= contact
			? [contact]
			: [];
	});
	return candidates.sort(
		(a, b) => Math.abs(a - from) - Math.abs(b - from)
	)[0];
}

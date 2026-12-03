import { screenEdge, type ScreenRange } from "./screen-range";
import { aimAtTarget } from "./ranged-aim";
import * as missile from "./pixelfx/fx/projectiles/magic-missile.js";
import * as beam from "./pixelfx/fx/arcane/arcane-beam.js";
import * as volley from "./pixelfx/fx/arcane/arcane-missiles.js";
import * as blinkIn from "./pixelfx/fx/arcane/blink-in.js";
import * as blinkOut from "./pixelfx/fx/arcane/blink-out.js";
import * as nova from "./pixelfx/fx/arcane/mana-burst.js";
import * as stars from "./pixelfx/fx/arcane/star-fall.js";
import { wrapFx } from "./pixel-effect";
import { posed } from "./avatar/rig.js";
import type { TrainingTarget } from "./training-targets";
import type { ArrowImpact } from "./hit-effects";
import { FIELD_FLOOR, clampFieldX, type FieldBounds } from "./movement";
import { blinkDestination, type MageAction } from "./mage-moves";

// Use the actual mage silhouette for the library's blink, including hat and robe.
export function mageBlinkActor() {
	const pixels = posed({
		heroClass: "mage",
		weapon: "",
		fx: 9,
		fy: -22,
		bx: 2,
		by: -21,
		crouch: 3,
	});
	const x = Math.min(...pixels.xs),
		y = Math.min(...pixels.ys);
	const w = Math.max(...pixels.xs) - x + 1,
		h = Math.max(...pixels.ys) - y + 1;
	const data = new Uint8Array(w * h),
		colors = new Uint32Array(w * h);
	for (let i = 0; i < pixels.n; i++) {
		const at = (pixels.ys[i] - y) * w + pixels.xs[i] - x;
		data[at] = 1;
		colors[at] = pixels.color[i];
	}
	return {
		x,
		y,
		w,
		h,
		k: 2,
		mask: { w, h, data },
		pixels: colors,
		head: [0, y],
		chest: [0, -24],
	};
}
export function mageTarget(
	x: number,
	direction: number,
	targets: TrainingTarget[],
	reach = 360
) {
	return targets
		.filter(
			(t) => (t.x - x) * direction > 20 && (t.x - x) * direction <= reach
		)
		.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
}
export function createMageCast(
	action: MageAction,
	x: number,
	y: number,
	direction: number,
	targets: TrainingTarget[],
	onHit: (target: TrainingTarget) => void,
	seed = 1,
	bounds?: FieldBounds,
	view: ScreenRange = {
		minX: bounds?.minX ?? 0,
		maxX: bounds?.maxX ?? 480,
		minY: 0,
		maxY: 228,
	},
	authoritative = false,
	placement?: { centerX: number }
): ArrowImpact[] {
	targets = targets.filter((t) => t.x >= view.minX && t.x <= view.maxX);
	const airborne = y < FIELD_FLOOR - 1;
	const aim =
		airborne && action !== "blink"
			? aimAtTarget(x, y - 48, direction, targets, Infinity)
			: undefined;
	if (aim?.target) direction = aim.direction;
	const target = authoritative
			? targets[0]
			: airborne
				? aim?.target
				: mageTarget(x, direction, targets, Infinity),
		start = x + direction * 30;
	const targetY = () => FIELD_FLOOR - (target?.lift ?? 0) - 44;
	const valid = () =>
		target && (airborne || Math.abs(y - 48 - targetY()) < 40);
	const options = {
		seed,
		contactSparks: !authoritative && !!target && !!valid(),
	};
	if (action === "blink") {
		const actor = mageBlinkActor();
		return [
			wrapFx(blinkOut, x, y, direction, { seed, actor }, 1.6),
			wrapFx(
				blinkIn,
				blinkDestination(x, direction, bounds),
				y,
				direction,
				{ seed: seed + 1, actor },
				1.4,
				0.52
			),
		];
	}
	if (action === "missile")
		return [
			wrapFx(
				missile,
				start,
				y,
				direction,
				{
					...options,
					height: 24,
					targetY: target ? (targetY() - y) / 2 : -24,
					reach: target
						? Math.abs(target.x - start) / 2
						: Math.max(
								1,
								Math.abs(
									screenEdge(start, direction, view) - start
								) / 2
							),
					onHit: () => {
						if (target && valid()) onHit(target);
					},
				},
				1.9
			),
		];
	if (action === "volley")
		return [
			wrapFx(
				volley,
				x,
				y,
				direction,
				{
					...options,
					contactSparks: !authoritative && !!target,
					targetX: target
						? Math.abs(target.x - x) / 2
						: Math.max(
								1,
								Math.abs(screenEdge(x, direction, view) - x) / 2
							),
					targetY: (targetY() - y) / 2,
					onHit: () => {
						if (target) onHit(target);
					},
				},
				1.9
			),
		];
	if (action === "beam") {
		const effect = wrapFx(
			beam,
			x,
			y,
			direction,
			{
				...options,
				reach: Math.max(
					1,
					Math.abs(screenEdge(start, direction, view) - start) / 2
				),
			},
			1.05
		);
		const followCaster = (nextX: number, nextY: number, facing: number) => {
			const beamAim = target
				? aimAtTarget(nextX + facing * 30, nextY - 48, facing, [target])
				: undefined;
			effect.follow(nextX, nextY, facing);
			effect.aim(beamAim?.target ? beamAim.tilt : 0, [15, -24]);
			effect.configure({
				reach: target
					? Math.max(
							1,
							Math.hypot(
								target.x - nextX - facing * 30,
								targetY() - nextY + 48
							) / 2
						)
					: Math.max(
							1,
							Math.abs(
								screenEdge(nextX + facing * 30, facing, view) -
									nextX -
									facing * 30
							) / 2
						),
				contactSparks: !authoritative && !!target,
			});
		};
		followCaster(x, y, direction);
		let age = 0,
			pulse = 0;
		const update = effect.update;
		effect.update = (dt) => {
			update(dt);
			age += dt;
			while (pulse < 5 && age >= (pulse + 1) * 0.18) {
				pulse++;
				if (target) onHit(target);
			}
		};
		return [Object.assign(effect, { followCaster })];
	}
	if (action === "nova") {
		const struck = new Set<TrainingTarget>();
		return [
			wrapFx(
				nova,
				x,
				y,
				direction,
				{
					seed,
					onBurst: (bx: number, by: number, r: number) => {
						for (const t of targets)
							if (
								!struck.has(t) &&
								Math.hypot(
									t.x - (x + direction * bx * 2),
									FIELD_FLOOR - 44 - (y + by * 2)
								) <=
									r * 2 + 12
							) {
								struck.add(t);
								onHit(t);
							}
					},
				},
				1.8
			),
		];
	}
	const center =
		placement?.centerX ??
		(target
			? target.x
			: clampFieldX(
					x + direction * 160,
					bounds ?? { minX: 38, maxX: 442 }
				));
	return [
		wrapFx(
			stars,
			center,
			FIELD_FLOOR,
			direction,
			{
				seed,
				onLand: (sx: number) => {
					for (const t of targets)
						if (Math.abs(t.x - (center + direction * sx * 2)) <= 28)
							onHit(t);
				},
			},
			2.5
		),
	];
}

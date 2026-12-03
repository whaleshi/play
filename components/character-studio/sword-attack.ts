import * as parry from "./pixelfx/fx/impacts/parry.js";
import * as swordBlock from "./pixelfx/fx/impacts/sword-block.js";
import * as thrust from "./pixelfx/fx/melee/thrust.js";
import * as spinSlash from "./pixelfx/fx/melee/spin-slash.js";
import * as swordSlash from "./pixelfx/fx/melee/sword-slash.js";
import * as doubleSlash from "./pixelfx/fx/melee/double-slash.js";
import * as heavyCleave from "./pixelfx/fx/melee/heavy-cleave.js";
import { createFx, createFrame, clearFrame } from "./pixelfx/core/fx.js";
import { FIELD_FLOOR } from "./movement";
import type { TrainingTarget } from "./training-targets";
import { SWORD_MOVES, type SwordAction } from "./sword-moves";
export const SPIN_RADIUS = 125;
export const SWORD_RELEASE = 0.26;
export const SWORD_REACH = 82;
export function swordTargetsInReach(
	x: number,
	direction: number,
	height: number,
	targets: TrainingTarget[],
	action: SwordAction = "slash"
) {
	if (height > 60) return [];
	return targets.filter((target) => {
		const distance = (target.x - x) * direction;
		return (
			(action === "spin" ? Math.abs(distance) : distance) <=
				SWORD_MOVES[action].reach &&
			(action === "spin" || distance > 0)
		);
	});
}
export function createSwordEffect(
	x: number,
	floorY: number,
	direction: number,
	seed: number,
	action: SwordAction | "parry" | "block",
	playbackRate = 1
) {
	const mod =
		action === "parry"
			? parry
			: action === "block"
				? swordBlock
				: action === "thrust"
					? thrust
					: action === "spin"
						? spinSlash
						: action === "cross"
							? doubleSlash
							: action === "cleave"
								? heavyCleave
								: swordSlash;
	const scale =
		action === "block"
			? 1.2
			: action === "parry"
				? 1.2
				: action === "cleave"
					? 2
					: action === "cross"
						? 1.2
						: action === "spin"
							? 1.5
							: 1;
	const originX =
		x +
		direction *
			(action === "cleave" ||
			action === "spin" ||
			action === "parry" ||
			action === "block"
				? 0
				: 10);
	const originY =
		floorY -
		(action === "cleave" || action === "parry" || action === "block"
			? 0
			: action === "spin"
				? 24
				: 26);
	const fx = createFx(mod, {
		seed,
		radius: action === "spin" ? SPIN_RADIUS / 1.5 - 6 : 50,
		reach: 80,
		height: 40,
		contactSparks: false,
		groundImpact: floorY === FIELD_FLOOR,
	});
	const local = createFrame(288, 180, -140, -140);
	const effect = {
		kind: "normal" as const,
		x,
		groundY: FIELD_FLOOR,
		impactY: floorY - 52,
		update(dt: number) {
			fx.update(dt * playbackRate);
		},
		draw(frame: ReturnType<typeof createFrame>) {
			clearFrame(local);
			fx.draw(local);
			for (let row = 0; row < local.h; row++)
				for (let col = 0; col < local.w; col++) {
					const i = row * local.w + col,
						color = local.color[i],
						light = local.light[i];
					if (!color && !light) continue;
					const sx = Math.round(
							originX + direction * (col + local.ox) * scale
						),
						sy = Math.round(originY + (row + local.oy) * scale);
					for (let dy = 0; dy < Math.ceil(scale); dy++)
						for (let dx = 0; dx < Math.ceil(scale); dx++) {
							const px = sx + direction * dx - frame.ox,
								py = sy + dy - frame.oy;
							if (
								px < 0 ||
								py < 0 ||
								px >= frame.w ||
								py >= frame.h
							)
								continue;
							const at = py * frame.w + px;
							if (color) frame.color[at] = color;
							if (light) {
								const old = frame.light[at];
								frame.light[at] =
									(255 << 24) |
									Math.min(255, (old & 255) + (light & 255)) |
									(Math.min(
										255,
										((old >>> 8) & 255) +
											((light >>> 8) & 255)
									) <<
										8) |
									(Math.min(
										255,
										((old >>> 16) & 255) +
											((light >>> 16) & 255)
									) <<
										16);
							}
						}
				}
		},
		done() {
			return fx.done();
		},

		targetsTouched(targets: TrainingTarget[]) {
			const frame = createFrame(480, 228);
			effect.draw(frame);
			return targets.filter((target) => {
				for (let y = FIELD_FLOOR - 74; y <= FIELD_FLOOR - 8; y++)
					for (
						let x = Math.max(0, Math.floor(target.x - 12));
						x <= Math.min(frame.w - 1, Math.ceil(target.x + 12));
						x++
					) {
						const at = y * frame.w + x,
							light = frame.light[at];
						if (
							frame.color[at] ||
							(light & 255) +
								((light >>> 8) & 255) +
								((light >>> 16) & 255) >
								140
						)
							return true;
					}
				return false;
			});
		},
	};
	return effect;
}
export function createSwordSlash(
	x: number,
	floorY: number,
	direction: number,
	seed: number
) {
	const fx = createSwordEffect(x, floorY, direction, seed, "slash");
	fx.update(0.06);
	return fx;
}

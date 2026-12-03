import type { Shot } from "../../lib/duel/protocol";
import { wrapFx } from "../character-studio/pixel-effect";
import * as missile from "../character-studio/pixelfx/fx/projectiles/magic-missile.js";
import * as volley from "../character-studio/pixelfx/fx/arcane/arcane-missiles.js";
import * as homing from "../character-studio/pixelfx/fx/projectiles/homing-missile.js";
import * as laser from "../character-studio/pixelfx/fx/projectiles/laser-bolt.js";
import { TECH_PALETTE } from "../character-studio/engineer-attack";
/** Original PixelFX particles, ribbons and smoke; only motion/impact come from the server. */
export function createCombatProjectile(shot: Shot) {
	const direction = shot.vx < 0 ? -1 : 1,
		scale = shot.kind === "homing" || shot.kind === "pulse" ? 1 : 2;
	const ox = shot.x,
		oy = shot.y + (scale === 2 ? 48 : 0);
	const motion = {
		x: 0,
		y: scale === 2 ? -24 : 0,
		angle: 0,
		done: false,
		hit: false,
	};
	const mod =
		shot.kind === "homing"
			? homing
			: shot.kind === "pulse"
				? laser
				: shot.kind === "volley"
					? volley
					: missile;
	const effect = wrapFx(
		{ ...mod, meta: { ...mod.meta, duration: 8, loop: false } },
		ox,
		oy,
		direction,
		{
			seed: shot.id,
			height: 24,
			reach: 800 / scale,
			motion,
			externalBolts: shot.kind === "volley" ? [motion] : undefined,
			palette:
				shot.kind === "pulse" ? TECH_PALETTE : mod.meta.options.palette,
			airburst: true,
			showLock: false,
			path:
				shot.kind === "homing"
					? [
							[0, 0],
							[0, 0],
							[0, 0],
							[0, 0],
						]
					: undefined,
			length: 17,
		},
		8,
		0,
		scale
	);
	// The server already released this projectile; preserve the library's full flight, skipping anticipation.
	if (shot.kind === "missile") effect.update(0.2);
	let age = 0,
		finishedAt = Infinity;
	const update = effect.update,
		done = effect.done;
	effect.update = (dt: number) => {
		age += dt;
		update(dt);
	};
	effect.done = () =>
		done() || age - finishedAt > (shot.kind === "homing" ? 2.6 : 1.4);
	return {
		effect,
		motion,
		place(next: Pick<Shot, "x" | "y" | "vx" | "vy">) {
			motion.x = ((next.x - ox) * direction) / scale;
			motion.y = (next.y - oy) / scale;
			motion.angle = Math.atan2(next.vy, next.vx * direction);
			if (shot.kind === "pulse") {
				effect.follow(next.x, next.y, direction);
				effect.aim(Math.atan2(next.vy, Math.abs(next.vx)));
			}
		},
		finish(hit = false) {
			if (!motion.done) finishedAt = age;
			motion.done = true;
			motion.hit ||= hit;
			if (shot.kind === "pulse") effect.stop();
		},
	};
}

export function createHomingImpact(x: number) {
	return wrapFx(
		homing,
		x,
		190,
		1,
		{
			seed: Math.floor(x * 10),
			motion: { x: 0, y: 0, angle: 0, done: true, hit: true },
			path: [
				[0, 0],
				[0, 0],
				[0, 0],
				[0, 0],
			],
		},
		3.8,
		0,
		1
	);
}

export function createCombatCharge(
	x: number,
	y: number,
	direction: number,
	seed: number
) {
	return wrapFx(
		missile,
		x + direction * 30,
		y,
		direction,
		{ height: 24, reach: 0, targetY: -24, seed, contactSparks: false },
		0.2
	);
}

import * as burning from "./pixelfx/fx/status/burning.js";
import * as frozen from "./pixelfx/fx/status/frozen.js";
import * as rage from "./pixelfx/fx/status/rage.js";
import { createFx, createFrame, clearFrame } from "./pixelfx/core/fx.js";
import { hex } from "./pixelfx/core/color.js";
import { posed, skeleton } from "./avatar/rig.js";
import { TARGET_RECTS } from "./training-targets";
import type { CharacterPose } from "./pose";
export type BodyActor = {
	x: number;
	y: number;
	w: number;
	h: number;
	mask: { w: number; h: number; data: Uint8Array };
	pixels: Uint32Array;
	head: number[];
};
export function targetStatusActor(): BodyActor {
	const x = -25,
		y = -79,
		w = 50,
		h = 79,
		data = new Uint8Array(w * h),
		pixels = new Uint32Array(w * h);
	for (const [dx, dy, width, height, color] of TARGET_RECTS)
		for (let row = dy; row < dy + height; row++)
			for (let col = dx; col < dx + width; col++) {
				const i = (row - y) * w + col - x;
				if (i >= 0 && i < w * h) {
					data[i] = 1;
					pixels[i] = hex(color);
				}
			}
	return { x, y, w, h, mask: { w, h, data }, pixels, head: [0, -79] };
}
export function rigStatusActor(pose: CharacterPose): BodyActor {
	const body = { ...pose, weapon: "", offWeapon: "" },
		p = posed(body),
		rig = skeleton(body);
	const x = Math.min(...p.xs),
		y = Math.min(...p.ys),
		w = Math.max(...p.xs) - x + 1,
		h = Math.max(...p.ys) - y + 1;
	const data = new Uint8Array(w * h),
		pixels = new Uint32Array(w * h);
	for (let i = 0; i < p.n; i++) {
		const at = (p.ys[i] - y) * w + p.xs[i] - x;
		data[at] = 1;
		pixels[at] = p.color[i];
	}
	return {
		x,
		y,
		w,
		h,
		mask: { w, h, data },
		pixels,
		head: [rig.joints.crown[0], rig.joints.crown[1] - 2],
	};
}
export const RAGE_DURATION = 6,
	RAGE_COOLDOWN = 10,
	RAGE_ATTACK_SPEED = 1.25;
export function createBodyStatus(
	kind: "fire" | "ice" | "rage" | "rage-ground",
	x: number,
	y: number,
	direction: number,
	duration: number,
	actor: BodyActor,
	seed: number,
	scale = 1
) {
	const fx = createFx(
		kind === "fire"
			? burning
			: kind === "ice"
				? frozen
				: kind === "rage-ground"
					? {
							...rage,
							meta: { ...rage.meta, loop: false, duration: 0.7 },
							drawBack: undefined,
							draw: rage.drawGround,
						}
					: rage,
		{ actor, seed, bodyMotion: false, onGround: true }
	);
	const local = createFrame(180, 200, -90, -170);
	let px = x,
		py = y,
		dir = direction,
		age = 0;
	return {
		kind:
			kind === "rage" || kind === "rage-ground"
				? ("normal" as const)
				: kind,
		x,
		groundY: 190,
		impactY: y - 48,
		follow(
			nextX: number,
			nextY: number,
			nextDirection: number,
			nextActor: BodyActor,
			onGround = true
		) {
			px = nextX;
			py = nextY;
			dir = nextDirection;
			fx.options.actor = nextActor;
			fx.options.onGround = onGround;
		},
		update(dt: number) {
			age += dt;
			fx.update(dt);
			if (age >= duration) fx.stop();
		},
		done() {
			return fx.done();
		},
		draw(frame: ReturnType<typeof createFrame>) {
			clearFrame(local);
			fx.draw(local);
			for (let row = 0; row < local.h; row++)
				for (let col = 0; col < local.w; col++) {
					const i = row * local.w + col,
						c = local.color[i],
						l = local.light[i];
					if (!c && !l) continue;
					const xx = Math.round(px + dir * (col + local.ox) * scale),
						yy = Math.round(py + (row + local.oy) * scale);
					for (let dy = 0; dy < scale; dy++)
						for (let dx = 0; dx < scale; dx++) {
							const tx = xx + dir * dx - frame.ox,
								ty = yy + dy - frame.oy;
							if (
								tx < 0 ||
								tx >= frame.w ||
								ty < 0 ||
								ty >= frame.h
							)
								continue;
							const at = ty * frame.w + tx;
							if (c) frame.color[at] = c;
							if (l) {
								const old = frame.light[at];
								frame.light[at] =
									(255 << 24) |
									Math.min(255, (old & 255) + (l & 255)) |
									(Math.min(
										255,
										((old >>> 8) & 255) + ((l >>> 8) & 255)
									) <<
										8) |
									(Math.min(
										255,
										((old >>> 16) & 255) +
											((l >>> 16) & 255)
									) <<
										16);
							}
						}
				}
		},
	};
}

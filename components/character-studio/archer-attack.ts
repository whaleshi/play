import { ARCHER_ATTACK_RATE, ARCHER_ATTACK_SECONDS } from "./movement";
import type { ArrowKind } from "./arrow-types";
import * as fireball from "./pixelfx/fx/fire/fireball.js";
import * as iceLance from "./pixelfx/fx/ice/ice-lance.js";
import { hex } from "./pixelfx/core/color.js";
import * as arrow from "./pixelfx/fx/projectiles/arrow.js";
import {
	createFrame,
	clearFrame,
	painterFor,
	composite,
} from "./pixelfx/core/fx.js";

// arrow-shot's original release (0.56s), after its 0.44s anticipation.
export const ARROW_RELEASE = 1 / ARCHER_ATTACK_RATE;
export const ARROW_ATTACK_DURATION = ARCHER_ATTACK_SECONDS;
export type FlyingArrow = {
	x: number;
	y: number;
	direction: number;
	angle?: number;
	age: number;
	kind: ArrowKind;
};
const frame = createFrame(176, 64, -146, -32);
const bytes = new Uint8ClampedArray(176 * 64 * 4);
let sprite: HTMLCanvasElement | null = null;
export function drawFlyingArrow(
	ctx: CanvasRenderingContext2D,
	shot: FlyingArrow
) {
	if (!sprite) {
		sprite = document.createElement("canvas");
		sprite.width = 176;
		sprite.height = 64;
	}
	const spriteContext = sprite.getContext("2d");
	if (!spriteContext) return;
	clearFrame(frame);
	const p = painterFor(frame);
	if (shot.kind === "fire")
		fireball.draw(p, shot.age % fireball.meta.duration, {
			...fireball.meta.options,
			radius: 3,
		});
	if (shot.kind === "ice")
		iceLance.draw(p, shot.age % iceLance.meta.duration, {
			...iceLance.meta.options,
			length: 32,
		});
	if (shot.kind === "explosive") {
		p.glow(-6, 0, 9, hex("#ffb63e"), 0.3);
	}
	const palette =
		shot.kind === "ice"
			? ["#24549a", "#4aa9dd", "#b3eaff", "#ffffff"]
			: shot.kind === "fire"
				? ["#98331b", "#ef6b2c", "#ffc963", "#fff6c4"]
				: arrow.meta.options.palette;
	arrow.draw(painterFor(frame), shot.age % arrow.meta.duration, {
		...arrow.meta.options,
		palette,
	});
	if (shot.kind === "explosive") {
		p.sprite(
			[".aa.", "kbbk", "kbbk", ".aa."],
			{ a: hex("#f5cb6b"), b: hex("#a93f2b"), k: hex("#442a24") },
			-12,
			-2
		);
		p.dot(
			-10,
			-4,
			hex(Math.floor(shot.age * 20) % 2 ? "#fff6bc" : "#ff8a2a")
		);
	}
	composite(frame, bytes);
	spriteContext.putImageData(new ImageData(bytes, 176, 64), 0, 0);
	ctx.save();
	ctx.translate(Math.round(shot.x), Math.round(shot.y));
	if (shot.angle !== undefined) {
		ctx.rotate(shot.angle);
		ctx.scale(0.75, 0.75);
	} else ctx.scale(shot.direction * 0.75, 0.75);
	ctx.drawImage(sprite, -146, -32);
	ctx.restore();
}

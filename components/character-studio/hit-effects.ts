import type { ArrowKind } from "./arrow-types";
import * as explosion from "./pixelfx/fx/explosions/small-explosion.js";
import { createBodyStatus, targetStatusActor } from "./body-status";
import { ICE_FREEZE_DURATION } from "./training-targets";
import * as hitSpark from "./pixelfx/fx/impacts/hit-spark.js";
import {
	createFx,
	createFrame,
	clearFrame,
	composite,
} from "./pixelfx/core/fx.js";
import { FIELD_FLOOR, FIELD_WIDTH } from "./movement";
export function createArrowImpact(
	x: number,
	y: number,
	direction: number,
	seed: number,
	kind: ArrowKind = "normal"
) {
	if (kind === "fire" || kind === "ice") {
		const status = createBodyStatus(
			kind,
			x,
			FIELD_FLOOR,
			1,
			kind === "fire" ? 3 : ICE_FREEZE_DURATION,
			targetStatusActor(),
			seed
		);
		return { ...status, impactY: y };
	}
	const fx =
		kind === "explosive"
			? createFx(explosion, { x, y: FIELD_FLOOR, seed, size: 1.8 })
			: createFx(hitSpark, {
					x,
					y: FIELD_FLOOR,
					height: FIELD_FLOOR - y,
					flip: direction < 0,
					seed,
				});
	const lifetime = kind === "explosive" ? 2.2 : Infinity;
	return {
		kind,
		x,
		groundY: FIELD_FLOOR,
		impactY: kind !== "explosive" ? y : FIELD_FLOOR,
		update(dt: number) {
			fx.update(dt);
			if (fx.t >= lifetime) fx.stop();
		},
		draw(frame: ReturnType<typeof createFrame>) {
			fx.draw(frame);
		},
		done() {
			return fx.done();
		},
	};
}
export type ArrowImpact = ReturnType<typeof createArrowImpact> & {
	followCaster?: (x: number, y: number, direction: number) => void;
};
let frame = createFrame(FIELD_WIDTH, 228),
	bytes = new Uint8ClampedArray(FIELD_WIDTH * 228 * 4);
let surface: HTMLCanvasElement | null = null;
export function drawArrowImpacts(
	ctx: CanvasRenderingContext2D,
	effects: ArrowImpact[],
	bounds = { w: FIELD_WIDTH, h: 228, ox: 0, oy: 0 }
) {
	if (!effects.length) return;
	if (frame.w !== bounds.w || frame.h !== bounds.h) {
		frame = createFrame(bounds.w, bounds.h, bounds.ox, bounds.oy);
		bytes = new Uint8ClampedArray(bounds.w * bounds.h * 4);
	}
	frame.ox = bounds.ox;
	frame.oy = bounds.oy;
	if (!surface) {
		surface = document.createElement("canvas");
	}
	if (surface.width !== frame.w || surface.height !== frame.h) {
		surface.width = frame.w;
		surface.height = frame.h;
	}
	const painter = surface.getContext("2d");
	if (!painter) return;
	clearFrame(frame);
	for (const effect of effects) effect.draw(frame);
	composite(frame, bytes);
	painter.putImageData(new ImageData(bytes, frame.w, frame.h), 0, 0);
	ctx.drawImage(surface, frame.ox, frame.oy);
}

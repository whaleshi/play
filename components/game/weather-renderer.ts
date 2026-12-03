import {
	createFx,
	createFrame,
	clearFrame,
	composite,
} from "../character-studio/pixelfx/core/fx.js";
import type { WeatherKey } from "./scene-selection";
export type NativeEffect = Parameters<typeof createFx>[0];
export type GameWorld = {
	update: (dt: number) => void;
	drawBack: (ctx: CanvasRenderingContext2D) => void;
	drawFront: (ctx: CanvasRenderingContext2D) => void;
};
const PALETTES: Record<WeatherKey, [string, string, string]> = {
	aurora: ["#08101e", "#111d30", "#1b2e3c"],
	blizzard: ["#1c2b40", "#2b4153", "#3d5862"],
	"cherry-blossoms": ["#192b38", "#304551", "#435b5a"],
	clouds: ["#1c3048", "#2a4358", "#3c5b64"],
	"falling-leaves": ["#222d33", "#414547", "#5a5850"],
	fireflies: ["#08181c", "#102d30", "#1c4140"],
	fog: ["#26363e", "#3b4b50", "#4b5e60"],
	"god-rays": ["#26383b", "#3f5554", "#526950"],
	rain: ["#111e30", "#1b3041", "#2b4650"],
	"shooting-stars": ["#080e20", "#131c34", "#1d2d40"],
	snow: ["#203348", "#334b60", "#466374"],
	storm: ["#0b1323", "#142236", "#20354a"],
};
export function drawLandscape(ctx: CanvasRenderingContext2D, key: WeatherKey) {
	const [sky, far, near] = PALETTES[key];
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, 480, 228);
	for (const [color, base, step] of [
		[far, 110, 22],
		[near, 145, 17],
	] as const) {
		ctx.fillStyle = color;
		for (let x = 0; x < 480; x += 4) {
			const height =
				base +
				Math.round(
					Math.sin(x * 0.017) * step +
						Math.sin(x * 0.041 + 1.3) * step * 0.55
				);
			ctx.fillRect(x, height, 4, 190 - height);
		}
	}
	ctx.fillStyle = "#132a30";
	for (const x of [24, 107, 368, 455]) {
		ctx.fillRect(x, 112, 4, 78);
		for (let row = 0; row < 4; row++) {
			const w = 22 - row * 4;
			ctx.fillRect(x - w / 2, 105 + row * 10, w, 7);
		}
	}
}
export function createWeatherWorld(
	mod: NativeEffect,
	seed: number,
	key: WeatherKey
): GameWorld {
	const native = createFx(mod, { seed }),
		meta = mod.meta,
		frame = createFrame(320, 180, -meta.origin[0], -meta.origin[1]),
		bytes = new Uint8ClampedArray(320 * 180 * 4),
		surface = document.createElement("canvas");
	surface.width = 320;
	surface.height = 180;
	const paint = surface.getContext("2d"),
		split = typeof mod.drawBack === "function";
	const layer = (ctx: CanvasRenderingContext2D, which: "back" | "front") => {
		if (!paint) return;
		if (which === "front" && !split) return;
		clearFrame(frame);
		native.draw(frame, split ? which : undefined);
		composite(frame, bytes);
		paint.putImageData(new ImageData(bytes, 320, 180), 0, 0);
		ctx.save();
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(
			surface,
			0,
			0,
			320,
			180,
			0,
			0,
			480,
			(190 * 180) / meta.origin[1]
		);
		ctx.restore();
	};
	// Begin inside the loop, so slow ambient effects are visible on arrival.
	native.update(2 + (seed % 30) * 0.1);
	return {
		update: (dt) => native.update(dt),
		drawBack: (ctx) => {
			drawLandscape(ctx, key);
			layer(ctx, "back");
		},
		drawFront: (ctx) => layer(ctx, "front"),
	};
}

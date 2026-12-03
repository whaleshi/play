import * as aurora from "../character-studio/pixelfx/fx/weather/aurora.js";
import {
	createFx,
	createFrame,
	clearFrame,
	composite,
} from "../character-studio/pixelfx/core/fx.js";
export function createLandingScene() {
	const fx = createFx(aurora, { seed: 37 });
	fx.update(3);
	const frame = createFrame(320, 180, -160, -180),
		bytes = new Uint8ClampedArray(320 * 180 * 4);
	const surface = document.createElement("canvas");
	surface.width = 320;
	surface.height = 180;
	const paint = surface.getContext("2d");
	return (
		ctx: CanvasRenderingContext2D,
		time: number,
		dt: number,
		pointer: { x: number; y: number }
	) => {
		const px = (x: number, y: number, w: number, h: number, c: string) => {
			ctx.fillStyle = c;
			ctx.fillRect(Math.round(x), Math.round(y), w, h);
		};
		ctx.imageSmoothingEnabled = false;
		px(0, 0, 640, 360, "#060c1b");
		if (paint) {
			fx.update(dt);
			clearFrame(frame);
			fx.draw(frame);
			composite(frame, bytes);
			paint.putImageData(new ImageData(bytes, 320, 180), 0, 0);
			ctx.globalAlpha = 0.72;
			ctx.drawImage(surface, 0, 0, 640, 325);
			ctx.globalAlpha = 1;
		}
		// Moon with a stepped halo, far beyond the valley.
		for (const [r, c] of [
			[25, "#15253d"],
			[21, "#263952"],
			[17, "#6d9baf"],
			[14, "#c8e2dc"],
		] as const) {
			ctx.fillStyle = c;
			for (let y = -r; y <= r; y += 2) {
				const w = Math.floor(Math.sqrt(r * r - y * y));
				ctx.fillRect(503 - w + pointer.x, 58 + y, 2 * w, 2);
			}
		}
		px(507, 48, 5, 4, "#9bbdc6");
		px(497, 61, 4, 3, "#a7c8cb");
		px(509, 64, 3, 3, "#a7c8cb");
		for (const [base, amp, color, depth] of [
			[177, 36, "#15223a", 1],
			[218, 28, "#122235", 2],
			[255, 19, "#0c1b29", 3],
		] as const) {
			for (let x = 0; x < 640; x += 3) {
				const y =
					base +
					Math.sin(x * 0.019 + depth) * amp +
					Math.sin(x * 0.047) * amp * 0.35;
				px(x, y + pointer.y * depth * 0.2, 3, 360 - y, color);
			}
		}
		const tree = (x: number, y: number, size: number, c: string) => {
			px(x - 2, y - 12 * size, 4, 15 * size, c);
			for (let i = 0; i < 4; i++) {
				const w = (18 - i * 3) * size;
				px(x - w / 2, y - (i * 7 + 8) * size, w, 6 * size, c);
				px(x - w / 2 + 3, y - (i * 7 + 11) * size, w - 6, 3 * size, c);
			}
		};
		for (let i = 0; i < 17; i++)
			tree(
				i * 43 - 13,
				260 + Math.sin(i * 4) * 12,
				0.7 + (i % 3) * 0.2,
				"#081723"
			);
		// Circular portal: solid pixel rays and concentric broken rings.
		ctx.save();
		ctx.translate(320, 174);
		for (let r = 90; r > 0; r -= 3) {
			ctx.fillStyle = `rgba(42,154,171,${0.003 + (90 - r) * 0.00012})`;
			ctx.beginPath();
			ctx.arc(0, 0, r, 0, Math.PI * 2);
			ctx.fill();
		}
		for (let band = 0; band < 3; band++) {
			const r = 77 - band * 10;
			for (let i = 0; i < 112; i++) {
				if ((i + band * 4) % 14 > 10) continue;
				const a =
					(i / 112) * Math.PI * 2 +
					time * (band === 1 ? -0.07 : 0.05);
				px(
					Math.cos(a) * r,
					Math.sin(a) * r,
					band === 0 ? 2 : 1,
					band === 0 ? 2 : 1,
					band === 1 ? "#9a87db" : band === 0 ? "#5ac6cc" : "#315e7e"
				);
			}
		}
		for (let i = 0; i < 12; i++) {
			const a = (i * Math.PI) / 6 + time * 0.035,
				x = Math.cos(a) * 86,
				y = Math.sin(a) * 86;
			px(x - 2, y - 3, 4, 6, i % 3 ? "#648fa1" : "#cfbd80");
			px(x - 3, y - 1, 6, 2, "#b0d8d4");
		}
		for (let i = 0; i < 35; i++) {
			const angle = i * 2.4 + time * (0.1 + (i % 3) * 0.03),
				r = 11 + ((i * 17 + time * 7) % 49);
			px(
				Math.cos(angle) * r,
				Math.sin(angle) * r,
				1 + (i % 5 === 0 ? 1 : 0),
				1,
				"#769fae"
			);
		}
		const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 47);
		glow.addColorStop(0, "#80e0da66");
		glow.addColorStop(0.4, "#398da22b");
		glow.addColorStop(1, "#07132100");
		ctx.fillStyle = glow;
		ctx.fillRect(-50, -50, 100, 100);
		ctx.restore();
		// Ruined gate and a bridge leading toward it.
		for (const side of [-1, 1]) {
			const x = 320 + side * 99 - 8;
			px(x, 108, 16, 160, "#1b2b39");
			px(x + 2, 110, 3, 156, "#3a505b");
			px(x + 5, 116, 2, 140, "#52636a");
			px(x - 5, 101, 26, 10, "#384650");
			px(x - 6, 107, 28, 4, "#161e2c");
			px(x - 4, 260, 25, 9, "#33444e");
			for (let y = 133; y < 252; y += 23) {
				px(x, y, 16, 2, "#0c1825");
				px(x + 8, y + 2, 1, 20, "#0c1825");
			}
			px(x + 6, 126, 3, 18, "#63c4c6");
			px(x + 7, 128, 1, 13, "#c4f5e0");
		}
		for (let step = 0; step < 6; step++) {
			const w = 180 + step * 29,
				y = 268 + step * 10;
			px(320 - w / 2, y, w, 10, step % 2 ? "#24313c" : "#1c2a37");
			px(320 - w / 2, y, w, 2, "#415563");
			for (let x = 320 - w / 2 + 12; x < 320 + w / 2; x += 31)
				px(x, y + 2, 1, 8, "#0b1723");
		}
		tree(21, 348, 2.6, "#040d16");
		tree(619, 353, 2.8, "#040d16");
		tree(85, 369, 1.8, "#06101c");
		tree(567, 370, 1.8, "#06101c");
		for (let i = 0; i < 28; i++) {
			const x = (i * 67 + time * (2 + (i % 4))) % 640,
				y = 200 + ((i * 37) % 143) + Math.sin(time * 0.7 + i) * 8;
			const a = 0.3 + 0.5 * Math.max(0, Math.sin(time + i));
			ctx.globalAlpha = a;
			px(
				x,
				y,
				1 + (i % 6 === 0 ? 1 : 0),
				1,
				i % 3 ? "#77d7c1" : "#e4c483"
			);
		}
		ctx.globalAlpha = 1;
	};
}

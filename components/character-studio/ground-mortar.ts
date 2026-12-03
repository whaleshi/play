import { FIELD_FLOOR } from "./movement";
const MORTAR_SCALE = 0.75;
export type MortarDeployment = { x: number; facing: number; age: number };
export function createMortarDeployment(
	playerX: number,
	facing: number
): MortarDeployment {
	return { x: playerX + facing * 22, facing, age: 0 };
}
export function mortarMuzzle(mortar: MortarDeployment) {
	return {
		x: mortar.x + mortar.facing * Math.round(14 * MORTAR_SCALE),
		y: FIELD_FLOOR - Math.round(48 * MORTAR_SCALE),
	};
}
export function drawGroundMortar(
	ctx: CanvasRenderingContext2D,
	mortar: MortarDeployment,
	floor = FIELD_FLOOR
) {
	ctx.save();
	ctx.translate(Math.round(mortar.x), floor);
	ctx.scale(mortar.facing, 1);
	ctx.globalAlpha *= Math.min(1, Math.max(0, (1.6 - mortar.age) / 0.3));
	const rect = (
		x: number,
		y: number,
		w: number,
		h: number,
		color: string
	) => {
		ctx.fillStyle = color;
		ctx.fillRect(
			Math.round(x * MORTAR_SCALE),
			Math.round(y * MORTAR_SCALE),
			Math.max(1, Math.round(w * MORTAR_SCALE)),
			Math.max(1, Math.round(h * MORTAR_SCALE))
		);
	};
	const line = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		width: number,
		color: string
	) => {
		const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
		for (let i = 0; i <= steps; i++)
			rect(
				x0 + ((x1 - x0) * i) / steps - width / 2,
				y0 + ((y1 - y0) * i) / steps - width / 2,
				width,
				width,
				color
			);
	};
	// Broad stepped baseplate and two spread feet make the ground placement clear.
	rect(-17, -4, 34, 5, "#111b20");
	rect(-14, -4, 28, 2, "#77877a");
	rect(-10, -7, 20, 3, "#36463e");
	line(7, -28, -13, -3, 5, "#142128");
	line(7, -28, 23, -3, 5, "#142128");
	line(7, -28, -13, -3, 2, "#6b7e72");
	line(7, -28, 23, -3, 2, "#52665b");
	rect(-18, -3, 10, 3, "#283c35");
	rect(19, -3, 9, 3, "#283c35");
	// One steep tube: thick dark outline, olive face, narrow metal highlight.
	line(0, -7, 14, -48, 11, "#11191d");
	line(0, -7, 14, -48, 7, "#536653");
	line(-2, -8, 12, -47, 2, "#8a9b7b");
	line(9, -50, 19, -47, 4, "#8c9a93");
	line(11, -49, 17, -47, 2, "#111a20");
	rect(2, -31, 9, 5, "#24342f");
	rect(-1, -34, 4, 7, "#98a58d");
	rect(-2, -35, 3, 2, "#b6dfb1");
	ctx.restore();
}

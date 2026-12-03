import type { ArrowKind } from "./arrow-types";
import { FIELD_FLOOR } from "./movement";
export const TARGET_RECTS: readonly [number, number, number, number, string][] =
	[
		[-5, -62, 10, 61, "#503a2d"],
		[-3, -62, 4, 60, "#997044"],
		[-12, -79, 24, 20, "#2a2926"],
		[-10, -77, 20, 16, "#c9aa65"],
		[-9, -76, 3, 14, "#e0c480"],
		[4, -75, 4, 13, "#a38450"],
		[-23, -55, 46, 7, "#60482f"],
		[-25, -57, 8, 11, "#c9aa65"],
		[17, -57, 8, 11, "#c9aa65"],
		[-14, -59, 28, 32, "#302f28"],
		[-12, -57, 24, 28, "#b79b60"],
		[-11, -56, 4, 26, "#d0b471"],
		[-9, -54, 18, 3, "#876d45"],
		[-9, -35, 18, 3, "#876d45"],
		[-7, -50, 14, 13, "#9c4340"],
		[-4, -47, 8, 7, "#d6bd80"],
		[-1, -45, 3, 3, "#a0493c"],
		[-15, -4, 30, 4, "#84623c"],
	];
export type TrainingTarget = {
	stunned?: number;
	lift?: number;
	x: number;
	hits: number;
	hitAge: number;
	direction: number;
	burning: number;
	frozen: number;
	charred: number;
};
export function createTrainingTargets(): TrainingTarget[] {
	return [38, 442].map((x) => ({
		x,
		hits: 0,
		hitAge: 10,
		direction: 1,
		burning: 0,
		frozen: 0,
		charred: 0,
	}));
}
export const BLAST_RADIUS = 80;
// Keep the existing 1.61s freeze rule; status/frozen supplies only the new visual.
export const ICE_FREEZE_DURATION = 2.75 - (0.8 + 0.34);
export function updateTrainingTarget(target: TrainingTarget, dt: number) {
	target.hitAge += dt;
	target.stunned = Math.max(0, (target.stunned ?? 0) - dt);
	target.charred = Math.max(0, target.charred - dt);
	target.burning = Math.max(0, target.burning - dt);
	target.frozen = Math.max(0, target.frozen - dt);
}
export function applyArrowHit(
	targets: TrainingTarget[],
	primary: TrainingTarget,
	kind: ArrowKind,
	direction: number
) {
	const affected =
		kind === "explosive"
			? targets.filter(
					(target) => Math.abs(target.x - primary.x) <= BLAST_RADIUS
				)
			: [primary];
	for (const target of affected) {
		target.hits++;
		target.hitAge = 0;
		target.direction = direction;
		if (kind === "explosive") target.charred = 4.8;
		if (kind === "fire") {
			target.burning = 3;
			target.frozen = 0;
		}
		if (kind === "ice") {
			target.frozen = ICE_FREEZE_DURATION;
			target.burning = 0;
		}
	}
	return affected;
}
/** Swept arrow-tip collision, so fast arrows cannot skip a thin target. */
export function findArrowHit(
	fromX: number,
	toX: number,
	y: number,
	targets: TrainingTarget[]
) {
	if (y < FIELD_FLOOR - 78 || y > FIELD_FLOOR - 9) return null;
	const direction = toX >= fromX ? 1 : -1;
	const ordered = [...targets].sort((a, b) => direction * (a.x - b.x));
	for (const target of ordered) {
		if (
			Math.min(fromX, toX) <= target.x + 13 &&
			Math.max(fromX, toX) >= target.x - 13
		) {
			return {
				target,
				x: direction > 0 ? target.x - 13 : target.x + 13,
				y,
				direction,
			};
		}
	}
	return null;
}
export function drawTrainingTarget(
	ctx: CanvasRenderingContext2D,
	target: TrainingTarget
) {
	const recoil =
		target.frozen <= 0 && target.hitAge < 0.24
			? Math.sin(target.hitAge * 45) *
				Math.exp(-target.hitAge * 14) *
				3 *
				target.direction
			: 0;

	const x = Math.round(target.x + recoil),
		flash = target.hitAge < 0.08;
	ctx.fillStyle = "#0d1b22";
	ctx.fillRect(x - 18, FIELD_FLOOR - 1, 36, 3);
	const rect = (dx: number, y: number, w: number, h: number, c: string) => {
		const charColor = [26, 12, 14].map((channel, i) =>
			Math.round(
				parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * 0.28 +
					channel * 0.72
			)
		);
		ctx.fillStyle = flash
			? "#fff0b0"
			: target.charred > 0
				? `rgb(${charColor.join(",")})`
				: c;
		ctx.fillRect(x + dx, FIELD_FLOOR + y - (target.lift ?? 0), w, h);
	};
	if (target.frozen <= 0)
		for (const [dx, y, w, h, c] of TARGET_RECTS) rect(dx, y, w, h, c);
	ctx.fillStyle =
		target.frozen > 0
			? "#a8eaff"
			: target.burning > 0
				? "#ffb66c"
				: "#a8baa9";
	ctx.font = "8px sans-serif";
	ctx.textAlign = "center";
	ctx.fillText(
		`${target.frozen > 0 ? "冻结 · " : target.burning > 0 ? "燃烧 · " : (target.stunned ?? 0) > 0 ? "失能 · " : ""}命中 ${target.hits}`,
		x,
		FIELD_FLOOR - 88 - (target.lift ?? 0)
	);
}

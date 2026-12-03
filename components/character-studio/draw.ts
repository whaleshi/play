import { applyRangedAim } from "./ranged-aim";
import type { EngineerAction } from "./engineer-moves";
import type { MageAction } from "./mage-moves";
import type { SwordAction } from "./sword-moves";
import { drawGroundMortar } from "./ground-mortar";
import { posed, skeleton } from "./avatar/rig";
import { characterPose, attackingPose, type GunWeapon } from "./pose";
import { HERO_ORDER, HEROES, type HeroClass, type Action } from "./catalog";
import type { ArrowKind } from "./arrow-types";
type Point = [number, number];
export function drawCharacter(
	ctx: CanvasRenderingContext2D,
	role: HeroClass,
	action: Action,
	time: number,
	x: number,
	y: number,
	size: number,
	yaw: number,
	bones: boolean,
	rootMotion = true,
	verticalVelocity?: number,
	upperAttackTime?: number,
	bowKind: ArrowKind = "normal",
	gunWeapon: GunWeapon = "pistol",
	showGroundEquipment = true,
	swordAction: SwordAction = "slash",
	mageAction: MageAction = "missile",
	engineerAction: EngineerAction = "pulse",
	aimTilt?: number
) {
	const base = characterPose(
			role,
			action,
			time,
			yaw,
			verticalVelocity,
			gunWeapon,
			swordAction,
			mageAction,
			engineerAction
		),
		q = {
			...(upperAttackTime === undefined
				? base
				: attackingPose(
						base,
						upperAttackTime,
						gunWeapon,
						swordAction,
						mageAction,
						engineerAction
					)),
			bowKind,
			bowPulse: Math.floor(time * 12) % 4,
		},
		pixels = posed(aimTilt === undefined ? q : applyRangedAim(q, aimTilt)),
		rig = skeleton(
			aimTilt === undefined ? q : applyRangedAim(q, aimTilt)
		) as {
			joints: Record<string, number[]>;
			bones: string[][];
		};
	const ox = x + (rootMotion ? q.x * size : 0),
		oy = y + (rootMotion ? q.y * size : 0);
	const rect = (
		a: number,
		b: number,
		w: number,
		h: number,
		color: string
	) => {
		ctx.fillStyle = color;
		ctx.fillRect(
			Math.round(ox + a * size),
			Math.round(oy + b * size),
			Math.max(1, Math.round(w * size)),
			Math.max(1, Math.round(h * size))
		);
	};
	const line = (a: Point, b: Point, color: string, width = 1) => {
		const n = Math.max(
			1,
			Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5)
		);
		for (let i = 0; i <= n; i++)
			rect(
				a[0] + ((b[0] - a[0]) * i) / n - width / 2,
				a[1] + ((b[1] - a[1]) * i) / n - width / 2,
				width,
				width,
				color
			);
	};
	if (role === "gunner" && gunWeapon === "homing" && showGroundEquipment) {
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(size / 2, size / 2);
		drawGroundMortar(ctx, { x: 22, facing: 1, age: 0.2 }, 0);
		ctx.restore();
	}

	for (let i = 0; i < pixels.n; i++) {
		const c = pixels.color[i];
		rect(
			pixels.xs[i],
			pixels.ys[i],
			1,
			1,
			`rgb(${c & 255},${(c >>> 8) & 255},${(c >>> 16) & 255})`
		);
	}
	if (bones)
		for (const [a, b] of rig.bones) {
			const A = rig.joints[a],
				B = rig.joints[b];
			line([A[0], A[1]], [B[0], B[1]], "#7bf0ce");
			rect(A[0] - 1, A[1] - 1, 2, 2, "#e5fff3");
		}
	return {
		...rig,
		pose: aimTilt === undefined ? q : applyRangedAim(q, aimTilt),
		rootOffset: [ox - x, oy - y],
	};
}
export function drawStudio(
	ctx: CanvasRenderingContext2D,
	selected: HeroClass,
	action: Action,
	time: number,
	yaw: number,
	bones: boolean,
	solo: boolean,
	gunWeapon: GunWeapon = "pistol",
	swordAction: SwordAction = "slash",
	mageAction: MageAction = "missile",
	engineerAction: EngineerAction = "pulse"
) {
	const W = 480,
		H = 228;
	ctx.clearRect(0, 0, W, H);
	ctx.fillStyle = "#14232b";
	ctx.fillRect(0, 0, W, H);
	for (let x = 0; x < W; x += 16) {
		ctx.fillStyle = "#1a2c33";
		ctx.fillRect(x, 0, 1, H);
	}
	for (let y = 0; y < H; y += 16) {
		ctx.fillStyle = "#1a2c33";
		ctx.fillRect(0, y, W, 1);
	}
	ctx.fillStyle = "#32474b";
	ctx.fillRect(0, 185, W, 1);
	const roles = solo ? [selected] : HERO_ORDER;
	roles.forEach((role, i) => {
		const column = W / roles.length;
		const x = solo ? 240 : column * (i + 0.5),
			y = 182,
			color = HEROES[role].color;
		if (!solo) {
			ctx.fillStyle = role === selected ? "#20363b" : "#172a31";
			ctx.fillRect(i * column + 6, 10, column - 12, 199);
			ctx.fillStyle = role === selected ? color : "#33474d";
			ctx.fillRect(i * column + 6, 208, column - 12, 2);
		}
		ctx.fillStyle = "#0d1b24";
		ctx.beginPath();
		ctx.ellipse(x, y + 2, solo ? 40 : 22, 4, 0, 0, Math.PI * 2);
		ctx.fill();
		drawCharacter(
			ctx,
			role,
			action,
			time,
			x,
			y,
			solo ? 3 : 2.2,
			yaw,
			bones,
			true,
			undefined,
			undefined,
			"normal",
			gunWeapon,
			true,
			swordAction,
			mageAction,
			engineerAction
		);
		ctx.fillStyle = color;
		ctx.fillRect(x - 2, 198, 4, 2);
	});
}

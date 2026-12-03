import { wrapFx } from "./pixel-effect";
import { hex } from "./pixelfx/core/color.js";
import * as homingMissile from "./pixelfx/fx/projectiles/homing-missile.js";
import * as muzzleSmg from "./pixelfx/fx/projectiles/muzzle-smg.js";
import * as pistolShots from "./pixelfx/fx/moves/pistol-shots.js";
import * as rocketLauncher from "./pixelfx/fx/moves/rocket-launcher.js";
import * as rocket from "./pixelfx/fx/projectiles/rocket.js";
import * as launcherMuzzle from "./pixelfx/fx/projectiles/muzzle-shotgun.js";
import { createArrowImpact } from "./hit-effects";
import type { GunWeapon } from "./pose";
import * as muzzle from "./pixelfx/fx/projectiles/muzzle-pistol.js";
import * as tracer from "./pixelfx/fx/projectiles/bullet-tracer.js";
import * as impact from "./pixelfx/fx/impacts/hit-spark.js";
import {
	createFx,
	createFrame,
	clearFrame,
	painterFor,
	composite,
} from "./pixelfx/core/fx.js";
import { FIELD_FLOOR, gunnerAttackSeconds } from "./movement";
import type { ArrowImpact } from "./hit-effects";
export const BULLET_SPEED = (180 - 28 - 14) / 0.12;
export type FlyingBullet = {
	x: number;
	y: number;
	direction: number;
	angle?: number;
	age: number;
	index: number;
	weapon: GunWeapon;
};
export function createGunEffect(
	x: number,
	y: number,
	direction: number,
	seed: number,
	hit = false,
	weapon: GunWeapon = "pistol",
	angle?: number
): ArrowImpact {
	if (weapon === "launcher" && hit)
		return createArrowImpact(x, y, direction, seed, "explosive");
	const mod = hit ? impact : weapon === "launcher" ? launcherMuzzle : muzzle;
	const height = FIELD_FLOOR - y;
	const tilt =
		angle === undefined
			? 0
			: Math.atan2(Math.sin(angle), Math.abs(Math.cos(angle)));
	return Object.assign(
		wrapFx(
			mod,
			x,
			FIELD_FLOOR,
			direction,
			{ height, seed },
			mod.meta.duration,
			0,
			1,
			1,
			hit ? 0 : tilt,
			[0, -height]
		),
		{ impactY: y }
	);
}
const frame = createFrame(96, 32, -80, -16);
const bytes = new Uint8ClampedArray(96 * 32 * 4);
let sprite: HTMLCanvasElement | null = null;
export function renderBulletFrame(age: number) {
	clearFrame(frame);
	tracer.draw(painterFor(frame), age % tracer.meta.duration, {
		...tracer.meta.options,
		length: Math.max(2, Math.min(52, (age * BULLET_SPEED) / 0.55)),
	});
	return frame;
}
export function drawFlyingBullet(
	ctx: CanvasRenderingContext2D,
	shot: FlyingBullet
) {
	if (!sprite) {
		sprite = document.createElement("canvas");
		sprite.width = 96;
		sprite.height = 32;
	}
	const painter = sprite.getContext("2d");
	if (!painter) return;
	composite(renderBulletFrame(shot.age), bytes);
	painter.putImageData(new ImageData(bytes, 96, 32), 0, 0);
	ctx.save();
	ctx.translate(Math.round(shot.x), Math.round(shot.y));
	if (shot.angle !== undefined) {
		ctx.rotate(shot.angle);
		ctx.scale(0.55, 0.55);
	} else ctx.scale(shot.direction * 0.55, 0.55);
	ctx.drawImage(sprite, -80, -16);
	ctx.restore();
}

const rocketFrame = createFrame(288, 76, -252, -42);
const rocketBytes = new Uint8ClampedArray(288 * 76 * 4);
let rocketSprite: HTMLCanvasElement | null = null;
export function rocketDistance(age: number) {
	return 150 * age + 500 * age ** 1.5;
}
export function renderRocketFrame(age: number) {
	clearFrame(rocketFrame);
	rocket.draw(
		painterFor(rocketFrame),
		age % rocket.meta.duration,
		rocket.meta.options
	);
	return rocketFrame;
}
export function drawFlyingRocket(
	ctx: CanvasRenderingContext2D,
	shot: FlyingBullet
) {
	if (!rocketSprite) {
		rocketSprite = document.createElement("canvas");
		rocketSprite.width = 288;
		rocketSprite.height = 76;
	}
	const painter = rocketSprite.getContext("2d");
	if (!painter) return;
	composite(renderRocketFrame(shot.age), rocketBytes);
	painter.putImageData(new ImageData(rocketBytes, 288, 76), 0, 0);
	ctx.save();
	ctx.translate(Math.round(shot.x), Math.round(shot.y));
	if (shot.angle !== undefined) {
		ctx.rotate(shot.angle);
		ctx.scale(0.55, 0.55);
	} else ctx.scale(shot.direction * 0.55, 0.55);
	ctx.drawImage(rocketSprite, -252, -42);
	ctx.restore();
}

// Hit-stop suits a close pistol impact; a rocket blast must keep the field,
// input, airborne motion and other projectiles running continuously.
export function gunHitFeedback(weapon: GunWeapon, index = 0) {
	if (weapon === "gatling") return { freeze: 0, shake: 0.045, amp: 0.6 };
	const cue =
		weapon === "launcher"
			? rocketLauncher.act.hits[1]
			: pistolShots.act.hits[index];
	return {
		freeze: weapon === "launcher" ? 0 : (cue.stop ?? 0),
		shake: cue.shake ?? 0,
		amp: cue.amp ?? 0,
	};
}

export type GunnerAttackState = { attackTime: number; attackWeapon: GunWeapon };
export function startGunnerAttack(state: GunnerAttackState, weapon: GunWeapon) {
	if (state.attackTime >= 0) return false;
	state.attackTime = 0;
	state.attackWeapon = weapon;
	return true;
}
export function finishGunnerAttack(state: GunnerAttackState) {
	if (state.attackTime < gunnerAttackSeconds(state.attackWeapon))
		return false;
	state.attackTime = -1;
	state.attackWeapon = "pistol";
	return true;
}

export function createGatlingMuzzle(
	x: number,
	y: number,
	direction: number,
	seed: number
) {
	const height = FIELD_FLOOR - y;
	const fx = wrapFx(
		muzzleSmg,
		x,
		FIELD_FLOOR,
		direction,
		{ height: FIELD_FLOOR - y, seed },
		1.65,
		0,
		1
	);
	let age = 0,
		stopAt = Infinity;
	return {
		...fx,
		place(nextX: number, nextY: number, facing: number, tilt = 0) {
			fx.follow(nextX, nextY + height, facing);
			fx.aim(tilt, [0, -height]);
		},
		update(dt: number) {
			age += dt;
			fx.update(dt);
		},
		stop() {
			stopAt = Math.min(stopAt, age);
			fx.stop();
		},
		done() {
			return fx.done() || age - stopAt >= 0.3;
		},
	};
}

export function createHomingAttack(
	startX: number,
	startY: number,
	targetX: number,
	direction: number,
	seed: number,
	onImpact: () => void,
	hasTarget = true
): ArrowImpact {
	const localX = (startX - targetX) * direction;
	const targetY = FIELD_FLOOR - 44;
	const startYLocal = startY - targetY;
	const arcSpread = ((seed % 3) - 1) * 8;
	const fx = createFx(homingMissile, {
		x: targetX,
		y: targetY,
		floor: FIELD_FLOOR - targetY,
		airburst: true,
		flip: direction < 0,
		seed,
		path: [
			[localX, startYLocal],
			[localX + 18 + arcSpread, Math.min(-75, startYLocal - 65)],
			[-24 + arcSpread, -85 - Math.abs(arcSpread)],
			[0, 0],
		],
	});
	let age = 0,
		hit = false;
	return {
		kind: "explosive",
		x: targetX,
		groundY: FIELD_FLOOR,
		impactY: targetY,
		update(dt: number) {
			age += dt;
			fx.update(dt);
			if (hasTarget && !hit && age >= 1.15) {
				hit = true;
				onImpact();
			}
		},
		draw(frame: ReturnType<typeof createFrame>) {
			if (!hasTarget && age >= 1.15) return;
			fx.draw(frame);
			if (hasTarget && age < 1.15) {
				const p = painterFor(frame).place(targetX, FIELD_FLOOR);
				const color = hex(
					Math.floor(age * 8) % 2 ? "#bdf5c8" : "#65bd95"
				);
				for (const side of [-1, 1])
					for (const y of [-80, -20]) {
						p.line(side * 19, y, side * 13, y, color);
						p.line(
							side * 19,
							y,
							side * 19,
							y + (y === -80 ? 6 : -6),
							color
						);
					}
			}
		},
		done() {
			return (!hasTarget && age >= 1.15) || fx.done();
		},
	};
}

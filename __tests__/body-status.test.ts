import { createSwordEffect } from "../components/character-studio/sword-attack";
import { expect, it } from "vitest";
import {
	createBodyStatus,
	targetStatusActor,
	rigStatusActor,
	RAGE_DURATION,
	RAGE_ATTACK_SPEED,
} from "../components/character-studio/body-status";
import { characterPose } from "../components/character-studio/pose";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import { PERFECT_GUARD_WINDOW } from "../components/character-studio/sword-guard";
it("builds fire and frost masks from the same wooden target instead of a stock actor", () => {
	const actor = targetStatusActor();
	expect(actor.w).toBe(50);
	expect(actor.h).toBe(79);
	expect(actor.mask.data[4 * 50 + 25]).toBe(1);
	expect(actor.mask.data[4 * 50]).toBe(0);
	expect(actor.mask.data[76 * 50 + 25]).toBe(1);
	for (const kind of ["fire", "ice"] as const) {
		const fx = createBodyStatus(kind, 240, 190, 1, 1.6, actor, 7);
		fx.update(0.3);
		const frame = createFrame(480, 228);
		fx.draw(frame);
		expect(frame.color.some((v) => v !== 0)).toBe(true);
		fx.update(1.4);
		expect(fx.done()).toBe(false);
		fx.update(0.31);
		expect(fx.done()).toBe(true);
	}
});
it("follows a moving airborne sword pose without changing its bones or adding a stock body", () => {
	const pose = characterPose("swordsman", "run", 0.7),
		original = JSON.stringify(pose),
		actor = rigStatusActor(pose);
	expect(JSON.stringify(pose)).toBe(original);
	const fx = createBodyStatus(
		"rage",
		140,
		190,
		1,
		RAGE_DURATION,
		actor,
		3,
		2
	);
	fx.update(0.25);
	fx.follow(
		340,
		100,
		-1,
		rigStatusActor(characterPose("swordsman", "jump", 0.3)),
		false
	);
	const frame = createFrame(480, 228);
	fx.draw(frame);
	let left = false,
		right = false,
		floor = false;
	for (let y = 0; y < frame.h; y++)
		for (let x = 0; x < frame.w; x++)
			if (frame.color[y * frame.w + x]) {
				if (x < 200) left = true;
				if (x > 260) right = true;
				if (y > 175) floor = true;
			}
	expect(left).toBe(false);
	expect(right).toBe(true);
	expect(floor).toBe(false);
	fx.update(RAGE_DURATION);
	fx.update(0.31);
	expect(fx.done()).toBe(true);
	expect(RAGE_ATTACK_SPEED).toBe(1.25);
	expect(PERFECT_GUARD_WINDOW).toBe(0.2);
});

it("keeps sword VFX expiry synchronized with the faster rage attack", () => {
	const normal = createSwordEffect(240, 190, 1, 2, "slash");
	const fast = createSwordEffect(240, 190, 1, 2, "slash", RAGE_ATTACK_SPEED);
	normal.update(0.61);
	fast.update(0.61);
	expect(normal.done()).toBe(false);
	expect(fast.done()).toBe(true);
});

it("keeps the rage ground stamp at the cast position and plays it only once", () => {
	const actor = rigStatusActor(characterPose("swordsman", "idle", 0));
	const ground = createBodyStatus(
		"rage-ground",
		140,
		190,
		1,
		0.7,
		actor,
		3,
		2
	);
	const body = createBodyStatus("rage", 140, 190, 1, 6, actor, 3, 2);
	ground.update(0.1);
	body.update(0.1);
	body.follow(340, 190, 1, actor);
	const frame = createFrame(480, 228);
	ground.draw(frame);
	body.draw(frame);
	let atCast = false,
		atRunner = false;
	for (let y = 189; y < 210; y++)
		for (let x = 0; x < 480; x++)
			if (frame.color[y * 480 + x]) {
				if (x > 80 && x < 200) atCast = true;
				if (x > 280 && x < 400) atRunner = true;
			}
	expect(atCast).toBe(true);
	expect(atRunner).toBe(false);
	ground.update(0.61);
	expect(ground.done()).toBe(true);
	body.update(1.2);
	expect(ground.done()).toBe(true);
	expect(body.done()).toBe(false);
});

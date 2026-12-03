import {
	SWORD_MOVES,
	swordDashStep,
	swordEventsBetween,
} from "../components/character-studio/sword-moves";
import { expect, it } from "vitest";
import {
	createSwordSlash,
	createSwordEffect,
	swordTargetsInReach,
} from "../components/character-studio/sword-attack";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import { createTrainingTargets } from "../components/character-studio/training-targets";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
it("only strikes targets within the forward melee reach", () => {
	const base = createTrainingTargets()[0];
	const targets = [270, 200, 400].map((x) => ({ ...base, x }));
	expect(
		swordTargetsInReach(240, 1, 0, targets).map((target) => target.x)
	).toEqual([270]);
	expect(
		swordTargetsInReach(240, -1, 0, targets).map((target) => target.x)
	).toEqual([200]);
	expect(swordTargetsInReach(240, 1, 100, targets)).toEqual([]);
});
it("preserves sword and airborne legs and finishes the native slash effect", () => {
	const jump = characterPose("swordsman", "jump", 0.2);
	const attack = attackingPose(jump, 1.1);
	expect(attack.weapon).toBe("sword");
	expect(attack.runThighN).toBe(jump.runThighN);
	for (const direction of [-1, 1]) {
		const fx = createSwordSlash(240, 190, direction, 2);
		const frame = createFrame(480, 228);
		fx.draw(frame);
		expect(frame.color.some((value) => value !== 0)).toBe(true);
		fx.update(0.8);
		expect(fx.done()).toBe(true);
	}
});

it("never produces warm contact sparks on a missed slash or cross cut", () => {
	for (const action of ["slash", "cross"] as const) {
		const fx = createSwordEffect(240, 190, 1, 2, action);
		for (let i = 0; i < 40; i++) {
			fx.update(1 / 60);
			const frame = createFrame(480, 228);
			fx.draw(frame);
			const warmSparks = frame.color.filter(
				(c) =>
					(c & 255) > 180 &&
					((c >>> 8) & 255) > 100 &&
					((c >>> 16) & 255) < 120
			);
			expect(warmSparks.length).toBe(0);
		}
	}
});
it("emits each skill hit once and advances a complete dash without repeat displacement", () => {
	expect(swordEventsBetween(0, 0.5, SWORD_MOVES.cross.hits)).toEqual([0, 1]);
	expect(swordEventsBetween(0.5, 0.8, SWORD_MOVES.cross.hits)).toEqual([]);
	expect(swordEventsBetween(-1, 0, SWORD_MOVES.cleave.hits)).toEqual([]);
	let distance = 0;
	for (let i = 0; i < 70; i++)
		distance += swordDashStep(i / 100, (i + 1) / 100, "dash");
	expect(distance).toBeCloseTo(120);
	expect(swordDashStep(0.3, 0.6, "dash")).toBe(0);
	expect(swordDashStep(0, 0.6, "slash")).toBe(0);
});
it("uses distinct double-cut and two-handed cleave poses without replacing airborne legs", () => {
	const jump = characterPose("swordsman", "jump", 0.2);
	const cleave = attackingPose(jump, 1, "pistol", "cleave");
	expect(cleave.two).toBe(true);
	expect(cleave.runThighN).toBe(jump.runThighN);
	const fx = createSwordEffect(240, 190, 1, 3, "cleave");
	fx.update(0.4);
	const frame = createFrame(480, 228);
	fx.draw(frame);
	expect(frame.color.some((value) => value !== 0)).toBe(true);
	fx.update(2);
	expect(fx.done()).toBe(true);
});

it("thrust hits only forward while spin reaches both sides without duplicate hit cues", () => {
	const base = createTrainingTargets()[0];
	const targets = [180, 240, 300, 345].map((x) => ({ ...base, x }));
	expect(
		swordTargetsInReach(240, 1, 0, targets, "thrust").map((t) => t.x)
	).toEqual([300]);
	expect(
		swordTargetsInReach(240, 1, 0, targets, "spin").map((t) => t.x)
	).toEqual([180, 240, 300, 345]);
	expect(
		swordTargetsInReach(240, -1, 0, targets, "thrust").map((t) => t.x)
	).toEqual([180]);
	for (const action of ["thrust", "spin"] as const) {
		expect(swordEventsBetween(0, 1, SWORD_MOVES[action].hits)).toEqual([0]);
		expect(swordEventsBetween(1, 2, SWORD_MOVES[action].hits)).toEqual([]);
		for (const direction of [-1, 1]) {
			const fx = createSwordEffect(240, 190, direction, 8, action);
			fx.update(0.1);
			const frame = createFrame(480, 228);
			fx.draw(frame);
			expect(frame.color.some((v) => v !== 0)).toBe(true);
			fx.update(2);
			expect(fx.done()).toBe(true);
		}
		const jump = characterPose("swordsman", "jump", 0.2);
		const pose = attackingPose(jump, 1, "pistol", action);
		expect(pose.runThighN).toBe(jump.runThighN);
	}
	const spin = characterPose(
		"swordsman",
		"attack",
		(0.29 / SWORD_MOVES.spin.duration) * 2.4,
		0,
		undefined,
		"pistol",
		"spin"
	);
	expect(Math.abs(spin.yaw)).toBeGreaterThan(2);
});

it("cross stays close while spin hits throughout its rendered light", () => {
	const target = { ...createTrainingTargets()[1], x: 442 };
	const shot = createSwordEffect(240, 190, 1, 4, "cross");
	for (let i = 0; i < 60; i++) {
		shot.update(1 / 60);
		expect(shot.targetsTouched([target])).toEqual([]);
	}

	const spin = createSwordEffect(240, 190, 1, 4, "spin");
	spin.update(0.25);
	const near = { ...target, x: 345 },
		far = { ...target, x: 430 };
	expect(spin.targetsTouched([near, far])).toEqual([near]);
	const air = createSwordEffect(240, 35, 1, 4, "spin");
	air.update(0.25);
	expect(air.targetsTouched([near])).toEqual([]);
});

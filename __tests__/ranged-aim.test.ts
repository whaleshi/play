import { expect, it } from "vitest";
import {
	aimAtTarget,
	applyRangedAim,
	findRangedHit,
} from "../components/character-studio/ranged-aim";
import { createTrainingTargets } from "../components/character-studio/training-targets";
import { characterPose } from "../components/character-studio/pose";
import { createMageCast } from "../components/character-studio/mage-attack";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";

it("aims at the nearest body in either direction and prefers facing on equal distances", () => {
	const targets = createTrainingTargets();
	expect(aimAtTarget(240, 50, 1, targets).target?.x).toBe(442);
	expect(aimAtTarget(240, 50, -1, targets).target?.x).toBe(38);
	expect(aimAtTarget(100, 50, 1, targets).direction).toBe(-1);
	const aim = aimAtTarget(240, 50, 1, targets);
	expect(aim.dy).toBeGreaterThan(0);
	expect(Math.hypot(aim.dx, aim.dy)).toBeCloseTo(1);
	targets[1].lift = 55;
	expect(aimAtTarget(240, 50, 1, [targets[1]]).tilt).toBeLessThan(aim.tilt);
	expect(aimAtTarget(240, 50, -1, []).angle).toBe(Math.PI);
	expect(aimAtTarget(240, 50, 1, targets, 10).target).toBeUndefined();
});
it("sweeps diagonal and vertical shots through real body bounds, choosing the first hit", () => {
	const targets = createTrainingTargets();
	expect(findRangedHit(240, 20, 460, 155, targets)?.target.x).toBe(442);
	expect(findRangedHit(240, 20, 460, 20, targets)).toBeNull();
	expect(findRangedHit(442, 20, 442, 200, targets)?.target.x).toBe(442);
	expect(
		findRangedHit(10, 140, 470, 140, [...targets].reverse())?.target.x
	).toBe(38);
	targets[1].lift = 55;
	expect(findRangedHit(240, 70, 470, 70, targets)?.target.x).toBe(442);
	expect(findRangedHit(240, 170, 470, 170, [targets[1]])).toBeNull();
});
it("tilts arms and weapon downward without changing airborne legs or the source pose", () => {
	const pose = characterPose("gunner", "attack", 0.2);
	const aimed = applyRangedAim(pose, 0.5);
	expect(aimed.sa).toBeCloseTo(Number(pose.sa ?? 0) - 0.5);
	expect(aimed.fy).not.toBe(pose.fy);
	for (const key of [
		"runThighN",
		"runThighF",
		"runKneeN",
		"runKneeF",
		"ffx",
		"fbx",
		"crouch",
	])
		expect(aimed[key]).toBe(pose[key]);
	expect(aimed).not.toBe(pose);
});
it("beam follows a falling caster while keeping its visible end on the target", () => {
	const targets = createTrainingTargets();
	const hits: number[] = [];
	const [beam] = createMageCast("beam", 240, 60, 1, targets, (t) =>
		hits.push(t.x)
	);
	for (let i = 0; i < 60; i++) {
		const y = 60 + 130 * Math.min(1, i / 40);
		beam.followCaster?.(240, y, 1);
		beam.update(1 / 60);
		if (i === 10 || i === 40) {
			const frame = createFrame(480, 228);
			beam.draw(frame);
			expect(
				frame.color
					.slice(138 * 480, 155 * 480)
					.some(
						(c, at) => c !== 0 && at % 480 > 432 && at % 480 < 452
					)
			).toBe(true);
		}
	}
	expect(hits).toEqual([442, 442, 442, 442, 442]);
});

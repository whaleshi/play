import { expect, it } from "vitest";
import {
	createTrainingTargets,
	findArrowHit,
	applyArrowHit,
	updateTrainingTarget,
	ICE_FREEZE_DURATION,
} from "../components/character-studio/training-targets";
import { createArrowImpact } from "../components/character-studio/hit-effects";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
it("hits targets in either direction without tunneling and misses above them", () => {
	const targets = createTrainingTargets();
	expect(findArrowHit(240, 480, 138, targets)?.target.x).toBe(442);
	expect(findArrowHit(240, 0, 138, targets)?.target.x).toBe(38);
	expect(findArrowHit(410, 460, 138, targets)?.x).toBe(429);
	expect(findArrowHit(240, 480, 90, targets)).toBeNull();
	expect(findArrowHit(240, 400, 138, targets)).toBeNull();
});
it("renders the original hit spark and finishes its simulation", () => {
	const effect = createArrowImpact(429, 138, 1, 4),
		frame = createFrame(480, 228);
	effect.draw(frame);
	expect(frame.color.some((value) => value !== 0)).toBe(true);
	effect.update(0.51);
	expect(effect.done()).toBe(true);
});

it("renders distinct elemental impacts and cleans each one up", () => {
	const signatures = new Set<string>();
	for (const kind of ["normal", "fire", "ice", "explosive"] as const) {
		const effect = createArrowImpact(240, 138, 1, 4, kind),
			frame = createFrame(480, 228);
		effect.draw(frame);
		signatures.add(
			`${frame.color.reduce((sum, value) => sum + Number(value !== 0), 0)}:${frame.light.reduce((sum, value) => sum + Number(value !== 0), 0)}`
		);
		for (let i = 0; i < 240; i++) effect.update(1 / 60);
		expect(effect.done()).toBe(true);
	}
	expect(signatures.size).toBe(4);
});

it("anchors elemental effects to the floor and applies persistent burn, freeze and blast range", () => {
	const targets = createTrainingTargets(),
		primary = targets[0];
	targets.push(
		{ ...primary, x: primary.x + 60 },
		{ ...primary, x: primary.x + 100 }
	);
	applyArrowHit(targets, primary, "fire", 1);
	expect(primary.burning).toBe(3);
	expect(createArrowImpact(240, 138, 1, 4, "fire").impactY).toBe(138);
	updateTrainingTarget(primary, 1);
	expect(primary.burning).toBe(2);
	applyArrowHit(targets, primary, "ice", 1);
	expect(primary.burning).toBe(0);
	expect(primary.frozen).toBe(ICE_FREEZE_DURATION);
	expect(primary.frozen).toBeCloseTo(1.61);
	expect(createArrowImpact(240, 138, 1, 4, "ice").impactY).toBe(138);
	const affected = applyArrowHit(targets, primary, "explosive", 1);
	expect(affected.map((target) => target.x)).toEqual([38, 98]);
	for (const kind of ["fire", "ice", "explosive"] as const)
		expect(createArrowImpact(240, 100, 1, 4, kind).groundY).toBe(190);
});

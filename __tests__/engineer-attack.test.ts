import { expect, it } from "vitest";
import {
	ENGINEER_ACTIONS,
	ENGINEER_MOVES,
	warpDestination,
} from "../components/character-studio/engineer-moves";
import {
	createEngineerCast,
	barrierContact,
} from "../components/character-studio/engineer-attack";
import { createTrainingTargets } from "../components/character-studio/training-targets";
import { rigStatusActor } from "../components/character-studio/body-status";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
function run(
	action: (typeof ENGINEER_ACTIONS)[number],
	x = 240,
	y = 190,
	direction = 1
) {
	const targets = createTrainingTargets(),
		hits: number[] = [];
	const cast = createEngineerCast(
		action,
		x,
		y,
		direction,
		targets,
		(t) => hits.push(t.x),
		rigStatusActor(characterPose("engineer", "idle", 0)),
		12
	);
	let visible = false,
		maxLift = 0;
	for (let i = 0; i < 240; i++) {
		for (const effect of cast.effects) {
			if (effect.done()) continue;
			effect.update(1 / 60);
			if (i % 20 === 0) {
				const frame = createFrame(480, 228);
				effect.draw(frame);
				visible ||= frame.color.some((v) => v !== 0);
			}
		}
		maxLift = Math.max(maxLift, ...targets.map((t) => t.lift ?? 0));
	}
	return { targets, hits, cast, visible, maxLift };
}
it("renders all six engineer actions and expires every deployed loop", () => {
	expect(ENGINEER_ACTIONS.map((a) => ENGINEER_MOVES[a].key)).toEqual([
		"J",
		"K",
		"L",
		"U",
		"I",
		"O",
	]);
	for (const action of ENGINEER_ACTIONS) {
		const result = run(action);
		expect(result.visible, action).toBe(true);
		expect(
			result.cast.effects.every((fx) => fx.done()),
			action
		).toBe(true);
	}
});
it("pulse shots aim down toward a target when cast in the air", () => {
	expect(run("pulse").hits).toEqual([442]);
	expect(run("pulse", 240, 190, -1).hits).toEqual([38]);
	expect(run("pulse", 240, 55).hits).toEqual([442]);
});
it("EMP disables targets, grid ticks within its posts and tractor lifts then restores a body", () => {
	const emp = run("emp");
	expect(emp.hits).toEqual([442]);
	expect(emp.targets[1].stunned).toBe(2);
	expect(run("grid").hits).toEqual([442, 442, 442, 442, 442, 442]);
	const tractor = run("tractor");
	expect(tractor.maxLift).toBeGreaterThan(50);
	expect(tractor.targets[1].lift).toBe(0);
	expect(tractor.hits).toEqual([442]);
});
it("deployed domes intercept swept outside shots, preserve empty interiors and expire", () => {
	const b = { x: 240, radius: 88, remaining: 3.5 };
	const x = barrierContact(440, 200, 142, [b]);
	expect(x).toBeGreaterThan(300);
	expect(x).toBeLessThan(328);
	expect(barrierContact(240, 220, 142, [b])).toBeUndefined();
	expect(barrierContact(440, 200, 60, [b])).toBeUndefined();
	expect(
		barrierContact(440, 200, 142, [{ ...b, remaining: 0 }])
	).toBeUndefined();
	expect(run("field").hits).toEqual([]);
});
it("warp uses blue departure/arrival only and all actions preserve airborne legs", () => {
	const warp = run("warp");
	expect(warp.cast.effects).toHaveLength(2);
	expect(warp.hits).toEqual([]);
	expect(warpDestination(240, 1)).toBe(400);
	expect(warpDestination(400, 1)).toBe(410);
	expect(warpDestination(80, -1)).toBe(70);
	const jump = characterPose("engineer", "jump", 0.2);
	for (const action of ENGINEER_ACTIONS) {
		const pose = attackingPose(
			jump,
			1,
			"pistol",
			"slash",
			"missile",
			action
		);
		expect(pose.runThighN).toBe(jump.runThighN);
		expect(pose.weapon ?? "").toBe("");
	}
});

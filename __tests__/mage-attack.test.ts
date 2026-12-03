import { expect, it } from "vitest";
import {
	createMageCast,
	mageBlinkActor,
	mageTarget,
} from "../components/character-studio/mage-attack";
import {
	MAGE_ACTIONS,
	blinkDestination,
} from "../components/character-studio/mage-moves";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import { createTrainingTargets } from "../components/character-studio/training-targets";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
function simulate(
	action: Parameters<typeof createMageCast>[0],
	x = 240,
	y = 190,
	direction = 1
) {
	const targets = createTrainingTargets(),
		hits: number[] = [];
	const effects = createMageCast(
		action,
		x,
		y,
		direction,
		targets,
		(t) => hits.push(t.x),
		10
	);
	let visible = false;
	for (let i = 0; i < 210; i++) {
		for (const fx of effects) {
			if (fx.done()) continue;
			fx.update(1 / 60);
			if (i % 12 === 0) {
				const frame = createFrame(480, 228);
				fx.draw(frame);
				visible ||= frame.color.some((v) => v !== 0);
			}
		}
	}
	return { hits, effects, visible };
}
it("connects all six native arcane effects and ends them without leaking a beam loop", () => {
	for (const action of MAGE_ACTIONS) {
		const { effects, visible } = simulate(action);
		expect(visible, action).toBe(true);
		expect(
			effects.every((fx) => fx.done()),
			action
		).toBe(true);
	}
});
it("missile hits once, volley hits five times and beam pulses five times on the real target", () => {
	expect(simulate("missile").hits).toEqual([442]);
	expect(simulate("volley").hits).toEqual([442, 442, 442, 442, 442]);
	expect(simulate("beam").hits).toEqual([442, 442, 442, 442, 442]);
	expect(simulate("missile", 240, 190, -1).hits).toEqual([38]);
	expect(simulate("missile", 240, 60).hits).toEqual([442]);
	expect(simulate("beam", 240, 60).hits).toEqual([442, 442, 442, 442, 442]);
});
it("nova reaches nearby bodies and star rain hits the floor around its selected target", () => {
	expect(simulate("nova", 345).hits).toContain(442);
	expect(simulate("nova", 240).hits).toEqual([]);
	expect(simulate("stars").hits.length).toBeGreaterThan(0);
	expect(simulate("blink").hits).toEqual([]);
});
it("blink uses the mage body, respects field boundaries and mage casting preserves airborne legs", () => {
	expect(blinkDestination(240, 1)).toBe(380);
	expect(blinkDestination(400, 1)).toBe(410);
	expect(blinkDestination(80, -1)).toBe(70);
	const actor = mageBlinkActor();
	expect(actor.mask.data.some((v) => v > 0)).toBe(true);
	expect(actor.pixels.length).toBe(actor.w * actor.h);
	const jump = characterPose("mage", "jump", 0.2);
	for (const action of MAGE_ACTIONS) {
		const attack = attackingPose(jump, 1, "pistol", "slash", action);
		expect(attack.runThighN).toBe(jump.runThighN);
		expect(attack.weapon ?? "").toBe("");
	}
	expect(mageTarget(240, -1, createTrainingTargets())?.x).toBe(38);
});

import { expect, it } from "vitest";
import { createMageCast } from "../components/character-studio/mage-attack";
import { createEngineerCast } from "../components/character-studio/engineer-attack";
import { createHomingAttack } from "../components/character-studio/gunner-attack";
import {
	screenRange,
	inScreen,
} from "../components/character-studio/screen-range";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import { rigStatusActor } from "../components/character-studio/body-status";
import { characterPose } from "../components/character-studio/pose";
import { createTrainingTargets } from "../components/character-studio/training-targets";
it("fills the screen with a missed beam from either edge instead of ending at a fixed reach", () => {
	const view = screenRange(true);
	for (const [x, dir, endX] of [
		[-100, 1, view.maxX - 5],
		[580, -1, view.minX + 5],
	]) {
		const [beam] = createMageCast(
			"beam",
			x,
			190,
			dir,
			[],
			() => {},
			1,
			undefined,
			view
		);
		beam.update(0.45);
		const frame = createFrame(804, 384, -162, -129);
		beam.draw(frame);
		let visible = false;
		for (let y = 138; y < 148; y++)
			for (let dx = -4; dx <= 4; dx++)
				visible ||=
					!!frame.color[
						(y - frame.oy) * frame.w +
							Math.round(endX + dx) -
							frame.ox
					];
		expect(visible).toBe(true);
	}
});
it("pulses survive the full screen distance and hit a far target after the former 1.2 second limit", () => {
	const view = screenRange(true),
		target = { ...createTrainingTargets()[0], x: 600 },
		hits: number[] = [];
	const cast = createEngineerCast(
		"pulse",
		-120,
		190,
		1,
		[target],
		(t) => hits.push(t.x),
		rigStatusActor(characterPose("engineer", "idle", 0)),
		1,
		undefined,
		view
	);
	for (let i = 0; i < 150; i++)
		for (const effect of cast.effects)
			if (!effect.done()) effect.update(1 / 60);
	expect(hits).toEqual([600]);
	expect(inScreen(620, 140, view)).toBe(true);
	expect(inScreen(650, 140, view)).toBe(false);
});
it("empty mortar shots exit without a target lock or a fabricated impact", () => {
	let hits = 0;
	const fx = createHomingAttack(240, 150, 640, 1, 1, () => hits++, false);
	fx.update(1.2);
	const frame = createFrame(804, 384, -162, -129);
	fx.draw(frame);
	expect(fx.done()).toBe(true);
	expect(hits).toBe(0);
	expect(frame.color.some((c) => c !== 0)).toBe(false);
});

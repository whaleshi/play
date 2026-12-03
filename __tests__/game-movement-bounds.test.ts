import { expect, it } from "vitest";
import {
	movementBounds,
	combatCamera,
} from "../components/character-studio/game-camera";
import {
	moveOnField,
	clampFieldX,
} from "../components/character-studio/movement";
import { blinkDestination } from "../components/character-studio/mage-moves";
import { warpDestination } from "../components/character-studio/engineer-moves";
import { createEngineerCast } from "../components/character-studio/engineer-attack";
import { rigStatusActor } from "../components/character-studio/body-status";
import { characterPose } from "../components/character-studio/pose";
import { createTrainingTargets } from "../components/character-studio/training-targets";
it("lets the smaller game character reach both screen edges while keeping studio limits", () => {
	const bounds = movementBounds(true),
		camera = combatCamera(true);
	const left = moveOnField(240, true, false, 10, true, bounds),
		right = moveOnField(240, false, true, 10, true, bounds);
	expect(left.x * camera.scale + camera.x).toBeCloseTo(18);
	expect(right.x * camera.scale + camera.x).toBeCloseTo(462);
	expect(moveOnField(240, true, false, 10).x).toBe(70);
	expect(moveOnField(240, false, true, 10).x).toBe(410);
	expect(left.moving).toBe(true);
	expect(moveOnField(left.x, true, false, 1, false, bounds).moving).toBe(
		false
	);
});
it("blink, warp and dash clamping share game edges instead of snapping into the studio", () => {
	const bounds = movementBounds(true);
	expect(blinkDestination(-90, -1, bounds)).toBe(bounds.minX);
	expect(warpDestination(580, 1, bounds)).toBe(bounds.maxX);
	expect(clampFieldX(580 + 120, bounds)).toBe(bounds.maxX);
	expect(blinkDestination(-90, 1, bounds)).toBe(50);
	expect(warpDestination(580, -1, bounds)).toBe(420);
	expect(blinkDestination(80, -1)).toBe(70);
});
it("an engineer pulse can hit a target beyond the old x=0 and x=480 boundaries", () => {
	const bounds = movementBounds(true),
		actor = rigStatusActor(characterPose("engineer", "idle", 0));
	for (const [x, tx, direction] of [
		[-50, -110, -1],
		[530, 600, 1],
	]) {
		const target = { ...createTrainingTargets()[0], x: tx },
			hits: number[] = [];
		const cast = createEngineerCast(
			"pulse",
			x,
			190,
			direction,
			[target],
			(t) => hits.push(t.x),
			actor,
			1,
			bounds
		);
		for (let i = 0; i < 90; i++)
			for (const effect of cast.effects)
				if (!effect.done()) effect.update(1 / 60);
		expect(hits).toEqual([tx]);
	}
});

import { expect, it } from "vitest";
import {
	resolveSwordGuard,
	crossesGuard,
	makeGuardThreat,
	reflectGuardThreat,
} from "../components/character-studio/sword-guard";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
import { createSwordEffect } from "../components/character-studio/sword-attack";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
it("parries only front-facing ordinary projectiles inside the first 0.2 seconds", () => {
	for (const facing of [-1, 1])
		for (const kind of ["arrow", "bullet"] as const) {
			expect(
				resolveSwordGuard(
					{ active: true, age: 0.2, facing },
					-facing,
					kind
				)
			).toEqual({ result: "parry", damage: 0 });
			expect(
				resolveSwordGuard(
					{ active: true, age: 0.201, facing },
					-facing,
					kind
				)
			).toEqual({ result: "block", damage: 0 });
			expect(
				resolveSwordGuard(
					{ active: true, age: 0.1, facing },
					facing,
					kind
				)
			).toEqual({ result: "hit", damage: 1 });
			expect(
				resolveSwordGuard(
					{ active: false, age: 0.1, facing },
					-facing,
					kind
				)
			).toEqual({ result: "hit", damage: 1 });
		}
});
it("reduces beams and explosive hits by 60 percent without reflecting them", () => {
	for (const kind of ["rocket", "beam"] as const)
		expect(
			resolveSwordGuard({ active: true, age: 0.1, facing: 1 }, -1, kind)
		).toEqual({ result: "mitigate", damage: 0.4 });
});
it("sweeps fast shots across the sword plane and reflects toward their original source", () => {
	expect(crossesGuard(320, 200, 142, 240, 190, 28)).toBe(true);
	expect(crossesGuard(320, 280, 142, 240, 190, 28)).toBe(false);
	expect(crossesGuard(320, 200, 142, 240, 80, 28)).toBe(false);
	for (const side of [-1, 1]) {
		const shot = makeGuardThreat(240, side, "arrow");
		const contact = 240 + side * 28;
		reflectGuardThreat(shot, contact);
		expect(shot.reflected).toBe(true);
		expect(shot.direction).toBe(side);
		expect(
			crossesGuard(
				shot.x,
				shot.sourceX + side * 10,
				shot.y,
				shot.sourceX,
				190
			)
		).toBe(true);
	}
});
it("uses a two-handed sword brace, retains airborne legs and expires native block effects", () => {
	const jump = characterPose("swordsman", "jump", 0.3);
	const guard = attackingPose(jump, 0.5, "pistol", "guard");
	expect(guard.two).toBe(true);
	expect(guard.runThighN).toBe(jump.runThighN);
	for (const action of ["parry", "block"] as const) {
		const fx = createSwordEffect(240, 190, 1, 9, action);
		fx.update(0.04);
		const frame = createFrame(480, 228);
		fx.draw(frame);
		expect(frame.color.some((v) => v !== 0)).toBe(true);
		fx.update(2);
		expect(fx.done()).toBe(true);
	}
});

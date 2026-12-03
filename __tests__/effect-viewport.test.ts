import { expect, it } from "vitest";
import {
	combatCamera,
	combatViewBounds,
} from "../components/character-studio/game-camera";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import { createEngineerCast } from "../components/character-studio/engineer-attack";
import { createMageCast } from "../components/character-studio/mage-attack";
import { createSwordEffect } from "../components/character-studio/sword-attack";
import {
	createBodyStatus,
	rigStatusActor,
} from "../components/character-studio/body-status";
import { characterPose } from "../components/character-studio/pose";
it("preserves the complete EMP and dome beyond the former left edge and keeps world positions aligned", () => {
	const actor = rigStatusActor(characterPose("engineer", "idle", 0));
	for (const action of ["emp", "field"] as const) {
		const effects = createEngineerCast(
			action,
			70,
			190,
			1,
			[],
			() => {},
			actor,
			1
		).effects;
		for (const e of effects) e.update(0.8);
		const expanded = createFrame(804, 384, -162, -129),
			standard = createFrame(480, 228);
		for (const e of effects) {
			e.draw(expanded);
			e.draw(standard);
		}
		// Dome extends left of x=0; EMP is centered farther forward without a target.
		if (action === "field")
			expect(
				expanded.color.some(
					(c, i) => c !== 0 && (i % expanded.w) + expanded.ox < 0
				)
			).toBe(true);
		for (let y = 0; y < 228; y += 3)
			for (let x = 0; x < 480; x += 3) {
				const at = (y - expanded.oy) * expanded.w + x - expanded.ox;
				expect(expanded.color[at]).toBe(standard.color[y * 480 + x]);
			}
	}
});
it("body statuses, sword effects and native spells respect the same translated render origin", () => {
	const actor = rigStatusActor(characterPose("swordsman", "idle", 0));
	const effects = [
		createBodyStatus("rage", 240, 190, 1, 6, actor, 1),
		createSwordEffect(240, 190, 1, 1, "spin"),
		...createMageCast("nova", 240, 190, 1, [], () => {}, 1),
	];
	for (const effect of effects) {
		effect.update(0.4);
		const a = createFrame(480, 228),
			b = createFrame(804, 384, -162, -129);
		effect.draw(a);
		effect.draw(b);
		for (let y = 0; y < 228; y += 2)
			for (let x = 0; x < 480; x += 2)
				expect(b.color[(y - b.oy) * b.w + x - b.ox]).toBe(
					a.color[y * 480 + x]
				);
	}
});
it("visible effect bounds include all four corners after pulling the camera back", () => {
	for (const game of [false, true]) {
		const camera = combatCamera(game),
			bounds = combatViewBounds(camera);
		for (const [sx, sy] of [
			[0, 0],
			[480, 0],
			[0, 228],
			[480, 228],
		]) {
			const wx = (sx - camera.x) / camera.scale,
				wy = (sy - camera.y) / camera.scale;
			expect(wx).toBeGreaterThanOrEqual(bounds.ox);
			expect(wx).toBeLessThan(bounds.ox + bounds.w);
			expect(wy).toBeGreaterThanOrEqual(bounds.oy);
			expect(wy).toBeLessThan(bounds.oy + bounds.h);
		}
	}
});

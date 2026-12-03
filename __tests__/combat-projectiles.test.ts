import { expect, it } from "vitest";
import {
	createCombatProjectile,
	createHomingImpact,
} from "../components/play/combat-projectiles";
import {
	createFrame,
	clearFrame,
} from "../components/character-studio/pixelfx/core/fx.js";
import type { Shot } from "../lib/duel/protocol";
it.each(["missile", "volley", "homing", "pulse"])(
	"renders original %s particles at server motion positions",
	(kind) => {
		const shot: Shot = {
			id: 50,
			owner: "a",
			x: 100,
			y: 140,
			vx: 300,
			vy: 0,
			kind,
			damage: 10,
			age: 0,
		};
		const fx = createCombatProjectile(shot);
		const frame = createFrame(800, 382, -160, -128);
		for (let i = 0; i < 25; i++) {
			fx.place({
				...shot,
				x: 100 + i * 4,
				y: 140 - Math.sin(i / 10) * 20,
			});
			fx.effect.update(1 / 60);
		}
		fx.effect.draw(frame);
		expect(
			frame.light.some((v) => v !== 0) || frame.color.some((v) => v !== 0)
		).toBe(true);
		fx.finish(false);
		expect(fx.motion.hit).toBe(false);
		fx.effect.update(0.01);
		fx.effect.draw(frame);
	}
);
it("misses never promote themselves to confirmed hits; hits retain full native bursts", () => {
	const s: Shot = {
			id: 70,
			owner: "a",
			x: 100,
			y: 140,
			vx: 300,
			vy: 0,
			kind: "missile",
			damage: 10,
			age: 0,
		},
		fx = createCombatProjectile(s),
		frame = createFrame(800, 382, -160, -128);
	for (let i = 0; i < 80; i++) fx.effect.update(1 / 60);
	expect(fx.motion.hit).toBe(false);
	fx.finish(true);
	fx.effect.update(1 / 60);
	clearFrame(frame);
	fx.effect.draw(frame);
	expect(frame.light.filter((v) => v !== 0).length).toBeGreaterThan(30);
});
it("homing impact keeps the library explosion instead of a generic hit spark", () => {
	const fx = createHomingImpact(300),
		frame = createFrame(800, 382, -160, -128);
	for (let i = 0; i < 12; i++) fx.update(1 / 60);
	fx.draw(frame);
	expect(frame.light.filter((v) => v !== 0).length).toBeGreaterThan(100);
});

import { describe, it, expect } from "vitest";
import { HERO_ORDER, ACTIONS } from "../components/character-studio/catalog";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
import { posed, skeleton } from "../components/character-studio/avatar/rig";
import type { Action } from "../components/character-studio/catalog";
const distance = (a: number[], b: number[]) =>
	Math.hypot(...a.map((v, i) => v - b[i]));
describe("character studio designs", () => {
	it("stows the bow during locomotion and draws it for an airborne attack without changing the legs", () => {
		for (const action of ["walk", "run", "jump", "land"] as const) {
			const base = characterPose("archer", action, 0.2);
			expect(base.stowedBow).toBe(true);
			expect(base.weapon).toBe("");
			expect(base.offWeapon).toBe("");
		}
		const base = characterPose("archer", "jump", 0.2),
			shot = attackingPose(base, 0.85);
		expect(shot.weapon).toBe("bow");
		expect(shot.stowedBow).toBe(false);
		expect(shot.nocked).toBe(true);
		expect(shot.runUpperN).toBeUndefined();
		expect(shot.runThighN).toBe(base.runThighN);
		expect(shot.y).toBe(base.y);
	});
	it("keeps the walking support foot planted and allows heel-to-toe roll", () => {
		for (const t of [0, 0.1, 0.2, 0.3]) {
			const p = characterPose("mage", "walk", t);
			expect(p.ffy).toBe(-4);
			expect(p.ffx as number).toBeCloseTo(7 - t * 35);
			expect(p.runThighN).toBeUndefined();
		}
		expect(
			characterPose("mage", "walk", 0).footPitchN as number
		).toBeGreaterThan(0);
		expect(
			characterPose("mage", "walk", 0.4).footPitchN as number
		).toBeLessThan(0);
	});
	it("uses actual vertical velocity for distinct rising and falling poses and settles the landing", () => {
		const rising = characterPose("mage", "jump", 10, 0, 100);
		const falling = characterPose("mage", "jump", 10, 0, -100);
		expect(rising.runKneeN as number).toBeGreaterThan(
			falling.runKneeN as number
		);
		expect(rising.y).toBeCloseTo(falling.y);
		expect(
			characterPose("mage", "land", 0).crouch as number
		).toBeGreaterThan(characterPose("mage", "land", 0.12).crouch as number);
	});
	it("points the recovering boot down instead of folding the toe into the shin", () => {
		for (const t of [0, 0.075, 0.15, 0.225, 0.3, 0.375, 0.45, 0.525]) {
			const p = characterPose("archer", "run", t),
				j = skeleton(p).joints;
			for (const side of ["N", "F"]) {
				if (
					(p["runThigh" + side] as number) -
						(p["runKnee" + side] as number) <
					-40
				) {
					expect(j["toe" + side][1]).toBeGreaterThan(
						j["ankle" + side][1]
					);
				}
			}
		}
	});
	it("keeps the running recovery knee folded and includes a real airborne phase", () => {
		const p = characterPose("mage", "run", 0.225),
			j = skeleton(p).joints;
		expect(j.ankleN[1] + p.y).toBeLessThan(-3);
		expect(j.ankleF[1] + p.y).toBeLessThan(-3);
		for (let t = 0; t < 0.6; t += 0.025) {
			const joints = skeleton(characterPose("mage", "run", t)).joints;
			for (const side of ["N", "F"]) {
				expect(
					distance(joints["hip" + side], joints["knee" + side])
				).toBeCloseTo(8.6);
				expect(
					distance(joints["knee" + side], joints["ankle" + side])
				).toBeCloseTo(8.3);
				const hip = joints["hip" + side],
					knee = joints["knee" + side],
					ankle = joints["ankle" + side];
				const bend =
					(knee[0] - hip[0]) * (ankle[1] - knee[1]) -
					(knee[1] - hip[1]) * (ankle[0] - knee[0]);
				expect(bend).toBeGreaterThan(0);
				expect(ankle[1]).toBeGreaterThan(knee[1]);
				const shoulder = joints["shoulder" + side],
					elbow = joints["elbow" + side],
					hand = joints["hand" + side];
				expect(elbow[2]).toBeCloseTo(shoulder[2]);
				expect(hand[2]).toBeCloseTo(shoulder[2]);
			}
		}
	});
	it("holds the drawn bow, then releases the string in a single key", () => {
		const held = characterPose("archer", "attack", 0.85);
		const before = characterPose("archer", "attack", 1.001);
		const after = characterPose("archer", "attack", 1.003);
		expect(held.pull).toBe(true);
		expect(before.nocked).toBe(true);
		expect(before.pull).toBe(true);
		expect(after.pull).toBe(false);
		expect(after.nocked).toBe(false);
		expect(after.weapon).toBe("bow");
	});
	it("keeps anatomical lengths in all three classes, actions and viewing angles", () => {
		for (const role of HERO_ORDER)
			for (const action of Object.keys(ACTIONS) as Action[])
				for (const yaw of [0, 0.8, Math.PI]) {
					const p = characterPose(role, action, 0.8, yaw),
						j = skeleton(p).joints;
					for (const side of ["N", "F"]) {
						expect(
							distance(j["shoulder" + side], j["elbow" + side])
						).toBeCloseTo(6.4);
						expect(
							distance(j["elbow" + side], j["hand" + side])
						).toBeCloseTo(6.2);
						expect(
							distance(j["hip" + side], j["knee" + side])
						).toBeCloseTo(8.6);
						expect(
							distance(j["knee" + side], j["ankle" + side])
						).toBeCloseTo(8.3);
					}
				}
	});
	it("renders independent silhouettes inside the studio safe area", () => {
		for (const role of HERO_ORDER)
			for (const action of Object.keys(ACTIONS) as Action[]) {
				const p = posed(characterPose(role, action, 0.8));
				expect(p.n).toBeGreaterThan(150);
				expect(p.y0).toBeGreaterThan(-85);
				expect(p.x1 - p.x0).toBeLessThan(90);
			}
	});
});

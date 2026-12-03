import { expect, it } from "vitest";
import {
	HERO_SKILLS,
	skillState,
	type SkillRuntime,
} from "../components/character-studio/skill-catalog";
const idle: SkillRuntime = {
	attackTime: -1,
	attackWeapon: "pistol",
	swordAction: "slash",
	mageAction: "missile",
	engineerAction: "pulse",
	guarding: false,
	rageRemaining: 0,
	rageCooldown: 0,
	techCooldowns: {},
};
it("uses actual cast recovery and lets arrow selection remain instant", () => {
	const gun = HERO_SKILLS.gunner;
	expect(
		skillState("gunner", gun[0], { ...idle, attackTime: 0.2 }).remaining
	).toBeCloseTo(0.3);
	expect(
		skillState("gunner", gun[1], { ...idle, attackTime: 0.2 }).remaining
	).toBeCloseTo(0.3);
	expect(
		skillState("gunner", gun[0], {
			...idle,
			attackTime: 0.2,
			attackWeapon: "gatling",
		}).remaining
	).toBeCloseTo(1.15);
	expect(
		skillState("archer", HERO_SKILLS.archer[2], {
			...idle,
			attackTime: 0.2,
		}).remaining
	).toBe(0);
	expect(
		skillState("archer", HERO_SKILLS.archer[0], {
			...idle,
			attackTime: 0.2,
		}).remaining
	).toBeCloseTo(0.3);
});
it("shows independent cooldowns separately from other skills and respects rage attack speed", () => {
	const engineer = HERO_SKILLS.engineer;
	expect(
		skillState("engineer", engineer[1], {
			...idle,
			techCooldowns: { emp: 2.2 },
		}).remaining
	).toBe(2.2);
	expect(
		skillState("engineer", engineer[0], {
			...idle,
			techCooldowns: { emp: 2.2 },
		}).remaining
	).toBe(0);
	const rage = HERO_SKILLS.swordsman.find((s) => s.id === "rage")!;
	expect(
		skillState("swordsman", rage, {
			...idle,
			rageRemaining: 4,
			rageCooldown: 8,
		})
	).toMatchObject({ remaining: 8, effect: 4 });
	expect(
		skillState("swordsman", HERO_SKILLS.swordsman[0], {
			...idle,
			attackTime: 0.25,
			rageRemaining: 3,
		}).remaining
	).toBeCloseTo(0.2);
	expect(
		skillState("swordsman", rage, { ...idle, guarding: true }).blocked
	).toBe(true);
});

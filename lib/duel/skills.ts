import { MAGE_MOVES } from "../../components/character-studio/mage-moves";
import { SWORD_MOVES } from "../../components/character-studio/sword-moves";
import { ENGINEER_MOVES } from "../../components/character-studio/engineer-moves";
import type { Role } from "./protocol";
export type SkillSpec = {
	duration: number;
	release: number;
	cooldown: number;
	damage: number;
	reach: number;
};
const spec = (
	duration: number,
	release: number,
	damage: number,
	reach = 0,
	cooldown = 0
): SkillSpec => ({ duration, release, damage, reach, cooldown });
export const DUEL_SKILLS: Record<Role, Record<string, SkillSpec>> = {
	archer: { shot: spec(0.5, 0.208, 10) },
	gunner: {
		pistol: spec(0.5, 0.18, 10),
		launcher: spec(0.5, 0.18, 26),
		gatling: spec(1.35, 0.2, 3),
		homing: spec(0.5, 0.12, 9),
	},
	swordsman: Object.fromEntries(
		Object.entries(SWORD_MOVES).map(([id, m]) => [
			id,
			spec(
				m.duration,
				Number.isFinite(m.effect) ? m.effect : 0,
				(
					{
						slash: 14,
						dash: 16,
						cross: 10,
						cleave: 28,
						thrust: 18,
						spin: 22,
						guard: 0,
						rage: 0,
					} as Record<string, number>
				)[id],
				m.reach,
				id === "rage" ? 10 : 0
			),
		])
	),
	mage: Object.fromEntries(
		Object.entries(MAGE_MOVES).map(([id, m]) => [
			id,
			spec(
				m.duration,
				m.release,
				(
					{
						missile: 12,
						beam: 6,
						volley: 4,
						blink: 0,
						nova: 24,
						stars: 5,
					} as Record<string, number>
				)[id]
			),
		])
	),
	engineer: Object.fromEntries(
		Object.entries(ENGINEER_MOVES).map(([id, m]) => [
			id,
			spec(
				m.duration,
				m.release,
				(
					{
						pulse: 10,
						emp: 18,
						grid: 5,
						field: 0,
						tractor: 12,
						warp: 0,
					} as Record<string, number>
				)[id],
				0,
				m.cooldown
			),
		])
	),
};
export const ARENA_BOUNDS = { minX: -130, maxX: 610 };
export const VIEW = { minX: -160, maxX: 640, minY: -127, maxY: 254 };
export const MAX_HP = 240;

export const BASIC_SKILL: Record<Role, string> = {
	archer: "shot",
	mage: "missile",
	gunner: "pistol",
	swordsman: "slash",
	engineer: "pulse",
};

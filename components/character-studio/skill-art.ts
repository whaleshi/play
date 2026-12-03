import type { HeroClass } from "./catalog";
export type SkillRarity = "R" | "SR" | "SSR";
export const RARITIES = {
	R: {
		label: "精良",
		color: "#84b8ce",
		edge: "#37576c",
		surface: "#102333",
		stars: 1,
	},
	SR: {
		label: "稀有",
		color: "#c59af5",
		edge: "#775093",
		surface: "#211b34",
		stars: 2,
	},
	SSR: {
		label: "史诗",
		color: "#f1cf83",
		edge: "#987344",
		surface: "#30251c",
		stars: 3,
	},
} as const;
export const SKILL_ART: Record<string, { rarity: SkillRarity; theme: string }> =
	{
		shot: { rarity: "R", theme: "精准" },
		normal: { rarity: "R", theme: "物理" },
		fire: { rarity: "SR", theme: "燃烧" },
		ice: { rarity: "SR", theme: "冻结" },
		explosive: { rarity: "SSR", theme: "爆破" },
		pistol: { rarity: "R", theme: "点射" },
		launcher: { rarity: "SR", theme: "爆破" },
		gatling: { rarity: "SSR", theme: "连射" },
		homing: { rarity: "SSR", theme: "追踪" },
		slash: { rarity: "R", theme: "近战" },
		dash: { rarity: "SR", theme: "突进" },
		cross: { rarity: "SR", theme: "连斩" },
		cleave: { rarity: "SSR", theme: "重击" },
		thrust: { rarity: "SR", theme: "穿刺" },
		spin: { rarity: "SSR", theme: "范围" },
		guard: { rarity: "SR", theme: "防御" },
		rage: { rarity: "SSR", theme: "增益" },
		missile: { rarity: "R", theme: "奥术" },
		beam: { rarity: "SSR", theme: "引导" },
		volley: { rarity: "SR", theme: "追踪" },
		blink: { rarity: "SR", theme: "位移" },
		nova: { rarity: "SR", theme: "爆发" },
		stars: { rarity: "SSR", theme: "范围" },
		pulse: { rarity: "R", theme: "脉冲" },
		emp: { rarity: "SR", theme: "失能" },
		grid: { rarity: "SR", theme: "部署" },
		field: { rarity: "SSR", theme: "防护" },
		tractor: { rarity: "SR", theme: "控制" },
		warp: { rarity: "SSR", theme: "位移" },
	};
export function skillArtUrl(id: string) {
	return `/game/skill-art/${id}.webp`;
}
export const CLASS_SIGILS: Record<HeroClass, string> = {
	archer: "林",
	gunner: "铳",
	swordsman: "锋",
	mage: "星",
	engineer: "械",
};

/** Stable collectible identity; draw probabilities and ownership belong to the future inventory system. */
export function skillCardId(role: HeroClass, id: string) {
	return `skill:${role}:${id}`;
}

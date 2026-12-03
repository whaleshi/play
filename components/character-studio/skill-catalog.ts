import type { HeroClass } from "./catalog";
import {
	ENGINEER_ACTIONS,
	ENGINEER_MOVES,
	type EngineerAction,
} from "./engineer-moves";
import { MAGE_ACTIONS, MAGE_MOVES, type MageAction } from "./mage-moves";
import { SWORD_ACTIONS, SWORD_MOVES, type SwordAction } from "./sword-moves";
import { ARCHER_ATTACK_SECONDS, gunnerAttackSeconds } from "./movement";
import type { GunWeapon } from "./pose";
import { RAGE_COOLDOWN, RAGE_DURATION, RAGE_ATTACK_SPEED } from "./body-status";
export type SkillDefinition = {
	id: string;
	key: string;
	label: string;
	short: string;
	description: string;
	color: string;
	duration: number;
	cooldown: number;
	effect?: string;
	mode?: "switch" | "hold";
};
const make = (
	id: string,
	key: string,
	label: string,
	short: string,
	description: string,
	color: string,
	duration: number,
	cooldown = 0,
	effect?: string
): SkillDefinition => ({
	id,
	key,
	label,
	short,
	description,
	color,
	duration,
	cooldown,
	effect,
});
const swordDescriptions: Record<string, [string, string]> = {
	slash: ["斜斩", "挥剑斜斩前方，以剑刃轨迹命中近处目标。"],
	dash: ["冲刺", "向前突进约 120 像素并挥剑，快速贴近前方目标。"],
	cross: ["双斩", "近距离连续两次交叉挥斩，形成十字剑光。"],
	cleave: ["重劈", "举剑蓄势后向下重劈，爆发厚重的落地冲击。"],
	thrust: ["突刺", "剑尖向前迅速刺出，以窄而长的剑芒贯击目标。"],
	spin: ["回旋", "围绕自身回旋挥斩；周围半径约 125 像素的可见剑光均可命中。"],
};
const mageDescriptions: Record<MageAction, [string, string, string?]> = {
	missile: [
		"飞弹",
		"掌心凝聚奥术飞弹，飞向目标并在命中时爆开；空中施法会向目标斜射。",
	],
	beam: [
		"光束",
		"持续引导奥术光束，对目标造成 5 次脉冲打击；起点随角色移动与下落。",
		"光束约 1.05 秒",
	],
	volley: [
		"飞弹群",
		"散射 5 枚奥术追踪飞弹，沿不同弧线汇聚到同一目标。",
		"5 枚飞弹",
	],
	blink: ["闪现", "化为紫色星屑向前闪现约 140 像素，在新位置重新凝聚。"],
	nova: ["法爆", "在身前引爆奥术能量，打击爆发范围内的近处目标。"],
	stars: [
		"落星",
		"锁定前方目标所在区域，从空中召下多颗星芒，在落点造成范围打击。",
		"星雨约 2.5 秒",
	],
};
const techDescriptions: Record<EngineerAction, [string, string, string?]> = {
	pulse: ["腕炮", "腕载脉冲炮发射高速能量弹，空中射击会自动瞄准附近目标。"],
	emp: [
		"EMP",
		"释放电磁脉冲，打击半径约 112 像素内的目标并使其短暂失能。",
		"失能 2 秒",
	],
	grid: [
		"栅栏",
		"在目标附近部署固定激光栅栏，持续产生 6 次范围打击。",
		"栅栏 3 秒",
	],
	field: [
		"力场",
		"在当前位置展开固定穹顶，拦截来袭箭矢、子弹与火箭，并降低光束伤害。",
		"力场 3.5 秒",
	],
	tractor: [
		"牵引",
		"部署空中牵引装置，将目标抬升后放回地面。",
		"牵引约 2.3 秒",
	],
	warp: ["跃迁", "化为青色数据粒子，向前跃迁约 160 像素，并在终点重构身体。"],
};
export const HERO_SKILLS: Record<HeroClass, SkillDefinition[]> = {
	archer: [
		make(
			"shot",
			"J",
			"长弓射击",
			"射箭",
			"拉弓发射当前选择的箭矢；空中攻击会瞄准附近目标。按 1–4 切换箭种。",
			"#c9df96",
			ARCHER_ATTACK_SECONDS
		),
		{
			...make(
				"normal",
				"1",
				"普通箭",
				"普箭",
				"切换钢制箭矢，按 J 发射，命中产生金属火花。",
				"#e3d3ae",
				0
			),
			mode: "switch",
		},
		{
			...make(
				"fire",
				"2",
				"火焰箭",
				"火箭",
				"切换火焰箭，按 J 发射；命中后火焰包裹目标身体持续燃烧。",
				"#ff9754",
				0,
				0,
				"燃烧约 3 秒"
			),
			mode: "switch",
		},
		{
			...make(
				"ice",
				"3",
				"寒冰箭",
				"冰箭",
				"切换冰箭，按 J 发射；命中后用冰晶冻结目标。",
				"#85def5",
				0,
				0,
				"冻结约 1.6 秒"
			),
			mode: "switch",
		},
		{
			...make(
				"explosive",
				"4",
				"爆炸箭",
				"爆箭",
				"切换爆炸箭，按 J 发射；命中后在地面产生大范围爆炸。",
				"#ffce65",
				0
			),
			mode: "switch",
		},
	],
	gunner: [
		make(
			"pistol",
			"J",
			"手枪射击",
			"手枪",
			"单次发射一发高速子弹，短促后坐后迅速回架。",
			"#eacb91",
			gunnerAttackSeconds("pistol")
		),
		make(
			"launcher",
			"K",
			"肩扛火箭炮",
			"火箭炮",
			"肩扛火箭炮发射一枚加速火箭，命中产生范围爆炸；结束后自动换回手枪。",
			"#ff9c69",
			gunnerAttackSeconds("launcher")
		),
		make(
			"gatling",
			"L",
			"加特林扫射",
			"扫射",
			"双手拎持加特林，连续扫射 12 发子弹，结束后收起武器。",
			"#ffd86c",
			gunnerAttackSeconds("gatling"),
			0,
			"连续 12 发"
		),
		make(
			"homing",
			"U",
			"追踪迫击炮",
			"迫击炮",
			"在地面放置小型迫击炮，连续发射 3 枚追踪导弹；发射后继续使用手枪。",
			"#a5cbd5",
			gunnerAttackSeconds("homing"),
			0,
			"追踪导弹 ×3"
		),
	],
	swordsman: [
		...SWORD_ACTIONS.map((id) =>
			make(
				id,
				SWORD_MOVES[id].key,
				SWORD_MOVES[id].label,
				swordDescriptions[id][0],
				swordDescriptions[id][1],
				"#a9d9f3",
				SWORD_MOVES[id].duration
			)
		),
		{
			...make(
				"guard",
				"H",
				"剑御 · 格挡",
				"格挡",
				"按住 H 防御正面攻击，起手 0.2 秒为完美格挡，可反弹普通箭矢和子弹；火箭与光束只减伤，不反弹。",
				"#e1e5cb",
				0,
				0,
				"按住维持 · 完美窗口 0.2 秒"
			),
			mode: "hold",
		},
		make(
			"rage",
			"R",
			"狂怒",
			"狂怒",
			"激发红色狂怒气息，提高攻击速度 25%；地面印记仅在释放点出现一次。",
			"#ff677e",
			SWORD_MOVES.rage.duration,
			RAGE_COOLDOWN,
			`增益 ${RAGE_DURATION} 秒 · 攻速 +25%`
		),
	],
	mage: MAGE_ACTIONS.map((id) =>
		make(
			id,
			MAGE_MOVES[id].key,
			MAGE_MOVES[id].label,
			mageDescriptions[id][0],
			mageDescriptions[id][1],
			"#d69afa",
			MAGE_MOVES[id].duration,
			0,
			mageDescriptions[id][2]
		)
	),
	engineer: ENGINEER_ACTIONS.map((id) =>
		make(
			id,
			ENGINEER_MOVES[id].key,
			ENGINEER_MOVES[id].label,
			techDescriptions[id][0],
			techDescriptions[id][1],
			"#77e8f1",
			ENGINEER_MOVES[id].duration,
			ENGINEER_MOVES[id].cooldown,
			techDescriptions[id][2]
		)
	),
};
export function skillTiming(skill: SkillDefinition) {
	if (skill.mode === "switch") return "即时切换 · 射击间隔 0.5 秒";
	if (skill.mode === "hold") return "无独立冷却 · 按住维持";
	return `${skill.cooldown ? `冷却 ${skill.cooldown} 秒` : "无独立冷却"} · 动作 ${skill.duration} 秒`;
}
export type SkillRuntime = {
	attackTime: number;
	attackWeapon: GunWeapon;
	swordAction: SwordAction;
	mageAction: MageAction;
	engineerAction: EngineerAction;
	guarding: boolean;
	rageRemaining: number;
	rageCooldown: number;
	techCooldowns: Partial<Record<EngineerAction, number>>;
};
export function skillState(
	role: HeroClass,
	skill: SkillDefinition,
	p: SkillRuntime
) {
	const activeId =
		role === "archer"
			? "shot"
			: role === "gunner"
				? p.attackWeapon
				: role === "swordsman"
					? p.swordAction
					: role === "mage"
						? p.mageAction
						: p.engineerAction;
	const active = HERO_SKILLS[role].find((s) => s.id === activeId);
	const rate =
		role === "swordsman" && p.rageRemaining > 0 && activeId !== "rage"
			? RAGE_ATTACK_SPEED
			: 1;
	const recovery =
		p.attackTime < 0
			? 0
			: Math.max(0, ((active?.duration ?? 0) - p.attackTime) / rate);
	const cooldown =
		role === "engineer"
			? (p.techCooldowns[skill.id as EngineerAction] ?? 0)
			: skill.id === "rage"
				? p.rageCooldown
				: 0;
	const remaining =
		skill.mode === "switch" ? 0 : Math.max(cooldown, recovery);
	return {
		remaining,
		total: Math.max(skill.cooldown, active?.duration ?? 0),
		active:
			skill.id === "guard"
				? p.guarding
				: p.attackTime >= 0 && skill.id === activeId,
		effect: skill.id === "rage" ? p.rageRemaining : 0,
		blocked: p.guarding && skill.id !== "guard" && skill.mode !== "switch",
	};
}

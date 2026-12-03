export type SwordAction =
	| "slash"
	| "dash"
	| "cross"
	| "cleave"
	| "thrust"
	| "spin"
	| "guard"
	| "rage";
export const SWORD_MOVES = {
	rage: {
		key: "R",
		label: "狂怒",
		duration: 0.5,
		effect: Infinity,
		hits: [],
		reach: 0,
	},
	guard: {
		key: "H",
		label: "剑御 · 格挡",
		duration: 1,
		effect: Infinity,
		hits: [],
		reach: 0,
	},
	slash: {
		key: "J",
		label: "斜斩",
		duration: 0.5,
		effect: 0.2,
		hits: [0.26],
		reach: 82,
	},
	dash: {
		key: "K",
		label: "踏锋 · 冲刺斩",
		duration: 0.65,
		effect: 0.27,
		hits: [0.33],
		reach: 92,
	},
	cross: {
		key: "L",
		label: "交锋 · 十字双斩",
		duration: 0.85,
		effect: 0.2,
		hits: [0.26, 0.36],
		reach: 112,
	},
	cleave: {
		key: "U",
		label: "断岳 · 重劈",
		duration: 1.05,
		effect: 0.2,
		hits: [0.535],
		reach: 95,
	},
	thrust: {
		key: "I",
		label: "破锋 · 突刺",
		duration: 0.65,
		effect: 0.2,
		hits: [0.27],
		reach: 100,
	},
	spin: {
		key: "O",
		label: "回锋 · 回旋斩",
		duration: 0.85,
		effect: 0.2,
		hits: [0.37],
		reach: 125,
	},
} as const;
export const SWORD_ACTIONS: SwordAction[] = [
	"slash",
	"dash",
	"cross",
	"cleave",
	"thrust",
	"spin",
];
export function swordEventsBetween(
	previous: number,
	current: number,
	times: readonly number[]
) {
	return previous < 0
		? []
		: times.flatMap((time, index) =>
				previous < time && current >= time ? [index] : []
			);
}
export function swordDashStep(
	previous: number,
	current: number,
	action: SwordAction
) {
	if (action !== "dash" || previous < 0) return 0;
	const distance = (t: number) => {
		const u = Math.min(1, Math.max(0, (t - 0.08) / 0.2));
		return 120 * (1 - (1 - u) ** 2);
	};
	return distance(current) - distance(previous);
}

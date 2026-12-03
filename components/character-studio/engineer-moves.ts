import { clampFieldX, type FieldBounds } from "./movement";
export type EngineerAction =
	"pulse" | "emp" | "grid" | "field" | "tractor" | "warp";
export const ENGINEER_MOVES = {
	pulse: {
		key: "J",
		label: "脉冲腕炮",
		duration: 0.5,
		release: 0.16,
		cooldown: 0,
	},
	emp: {
		key: "K",
		label: "EMP 脉冲",
		duration: 0.8,
		release: 0.22,
		cooldown: 3,
	},
	grid: {
		key: "L",
		label: "激光栅栏",
		duration: 0.7,
		release: 0.25,
		cooldown: 4,
	},
	field: {
		key: "U",
		label: "力场穹顶",
		duration: 0.65,
		release: 0.2,
		cooldown: 5,
	},
	tractor: {
		key: "I",
		label: "牵引光束",
		duration: 0.75,
		release: 0.25,
		cooldown: 4,
	},
	warp: {
		key: "O",
		label: "相位跃迁",
		duration: 1.3,
		release: 0,
		cooldown: 3,
	},
} as const;
export const ENGINEER_ACTIONS = Object.keys(ENGINEER_MOVES) as EngineerAction[];
export function warpDestination(
	x: number,
	direction: number,
	bounds?: FieldBounds
) {
	return clampFieldX(x + direction * 160, bounds);
}

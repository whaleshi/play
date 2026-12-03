import { clampFieldX, type FieldBounds } from "./movement";
export type MageAction =
	"missile" | "beam" | "volley" | "blink" | "nova" | "stars";
export const MAGE_MOVES = {
	missile: { key: "J", label: "魔法飞弹", duration: 0.5, release: 0 },
	beam: { key: "K", label: "奥术光束", duration: 1.35, release: 0.25 },
	volley: { key: "L", label: "奥术飞弹群", duration: 0.85, release: 0.2 },
	blink: { key: "U", label: "奥术闪现", duration: 1.1, release: 0 },
	nova: { key: "I", label: "法力爆发", duration: 0.8, release: 0.15 },
	stars: { key: "O", label: "落星术", duration: 0.85, release: 0.25 },
} as const;
export const MAGE_ACTIONS = Object.keys(MAGE_MOVES) as MageAction[];
export function blinkDestination(
	x: number,
	direction: number,
	bounds?: FieldBounds
) {
	return clampFieldX(x + direction * 140, bounds);
}

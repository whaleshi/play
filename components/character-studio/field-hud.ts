import { posed, skeleton } from "./avatar/rig";
import { characterPose } from "./pose";
import { type HeroClass } from "./catalog";
const portraits = new Map<
	HeroClass,
	{
		xs: Int16Array;
		ys: Int16Array;
		color: Uint32Array;
		n: number;
		cx: number;
		cy: number;
	}
>();
export function portraitFor(role: HeroClass) {
	let portrait = portraits.get(role);
	if (!portrait) {
		const pose = {
			...characterPose(role, "idle", 0, -0.2),
			weapon: "",
			offWeapon: "",
			stowedBow: false,
			turn: 0.7,
		};
		const pixels = posed(pose),
			head = skeleton(pose).joints.head;
		portrait = {
			xs: pixels.xs,
			ys: pixels.ys,
			color: pixels.color,
			n: pixels.n,
			cx: head[0],
			cy: head[1] + (role === "mage" ? -1 : 1),
		};
		portraits.set(role, portrait);
	}
	return portrait;
}

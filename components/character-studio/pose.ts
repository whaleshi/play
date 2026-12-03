import { ENGINEER_MOVES, type EngineerAction } from "./engineer-moves";
import { MAGE_MOVES, type MageAction } from "./mage-moves";
import * as arcaneBeam from "./pixelfx/fx/arcane/arcane-beam.js";
import * as arcaneVolley from "./pixelfx/fx/arcane/arcane-missiles.js";
import * as thrust from "./pixelfx/fx/melee/thrust.js";
import * as spinSlash from "./pixelfx/fx/melee/spin-slash.js";
import * as doubleSlash from "./pixelfx/fx/melee/double-slash.js";
import * as heavyCleave from "./pixelfx/fx/melee/heavy-cleave.js";
import { SWORD_MOVES, type SwordAction } from "./sword-moves";
import * as swordSlash from "./pixelfx/fx/melee/sword-slash.js";
import type { HeroClass, Action } from "./catalog";
import * as pistolShots from "./pixelfx/fx/moves/pistol-shots.js";
import {
	GUNNER_ATTACK_RATE,
	JUMP_SPEED,
	GRAVITY,
	LAND_DURATION,
} from "./movement";

// PixelFX (MIT): READY and the arrow-shot / pistol-shots / fireball-throw key poses.
// The timing includes anticipation, a held drawing, a snapped release and recovery.
export type GunWeapon = "pistol" | "launcher" | "gatling" | "homing";
type Pose = Record<string, number | string | boolean>;
type Key = [number, Pose, "snap"?];
const ready: Pose = {
	crouch: 3,
	lean: 0,
	fx: 11,
	fy: -21,
	bx: 9,
	by: -21,
	ffx: 7,
	ffy: -4,
	fbx: -7,
	fby: -4,
};
const bowRest = {
	...ready,
	weapon: "bow",
	sa: -0.4,
	fx: 12,
	fy: -20,
	bx: 6,
	by: -17,
};
const bowAim = {
	...bowRest,
	crouch: 3,
	lean: 1,
	fx: 18,
	fy: -28,
	sa: 0,
	bx: 10,
	by: -27,
	nocked: true,
	ffx: 11,
	fbx: -9,
};
const bowDraw = {
	...bowAim,
	crouch: 4,
	lean: -2,
	fx: 18,
	bx: -3,
	by: -29,
	pull: true,
};
const bowLoose = {
	...bowAim,
	lean: 2,
	fx: 19,
	bx: -9,
	by: -32,
	nocked: false,
	pull: false,
};
const gunRest = {
	...ready,
	weapon: "pistol",
	sa: 0.9,
	fx: 10,
	fy: -17,
	bx: 7,
	by: -16,
};
// Fireball throw's casting poses, without its later target-blast reaction.
const mageRest = { ...ready, x: -3 };
const mageHold = {
	...ready,
	x: -3,
	crouch: 4,
	lean: 2,
	fx: 18,
	fy: -22,
	bx: 11,
	by: -17,
	ffx: 10,
	fbx: -8,
};
const mageThrown = {
	...ready,
	x: 9,
	crouch: 4,
	lean: 6,
	fx: 19,
	fy: -22,
	bx: -6,
	by: -24,
	ffx: 13,
	fbx: -10,
	toeB: true,
};
const swordRest: Pose = {
	...ready,
	weapon: "sword",
	fx: 10,
	fy: -20,
	bx: -4,
	by: -18,
	sa: -0.85,
	two: false,
};
const engineerRest: Pose = {
	...ready,
	weapon: "",
	fx: 8,
	fy: -18,
	bx: -3,
	by: -20,
	turn: 0.6,
};
const tracks: Record<HeroClass, Key[]> = {
	engineer: [
		[0, engineerRest],
		[2.4, engineerRest],
	],
	swordsman: [
		[0, { ...swordRest, x: 0 }],
		[0.1 * 4.8, { ...(swordSlash.act.poses[1][1] as Pose), x: 0 }],
		[0.2 * 4.8, { ...(swordSlash.act.poses[3][1] as Pose), x: 1 }, "snap"],
		[0.23 * 4.8, { ...(swordSlash.act.poses[4][1] as Pose), x: 2 }, "snap"],
		[0.35 * 4.8, { ...(swordSlash.act.poses[5][1] as Pose), x: 1 }],
		[2.4, { ...swordRest, x: 0 }],
	],
	archer: [
		[0, bowRest],
		[0.3, bowAim],
		[0.6, bowDraw],
		[1, bowDraw],
		[1.002, bowLoose, "snap"],
		[1.54, { ...bowLoose, bx: -6, by: -25 }],
		[2.04, bowRest],
		[2.4, bowRest],
	],
	// Preserve pistol-shots' REST / AIM / KICK silhouettes, retimed to one
	// half-second shot instead of playing the original three-shot sequence.
	gunner: [
		[0, pistolShots.act.poses[0][1] as Pose],
		[0.12 * GUNNER_ATTACK_RATE, pistolShots.act.poses[1][1] as Pose],
		[0.18 * GUNNER_ATTACK_RATE, pistolShots.act.poses[2][1] as Pose],
		[
			0.181 * GUNNER_ATTACK_RATE,
			pistolShots.act.poses[3][1] as Pose,
			"snap",
		],
		[0.25 * GUNNER_ATTACK_RATE, pistolShots.act.poses[3][1] as Pose],
		[0.36 * GUNNER_ATTACK_RATE, pistolShots.act.poses[4][1] as Pose],
		[2.4, pistolShots.act.poses[0][1] as Pose],
	],
	mage: [
		[0, mageRest],
		[0.5, mageHold],
		[0.92, mageHold],
		[1.34, { ...mageHold, crouch: 5, lean: -2, fx: 17, bx: 5, by: -20 }],
		[1.37, mageThrown, "snap"],
		[1.81, { ...mageThrown, crouch: 3, lean: 4 }],
		[2.4, mageRest],
	],
};
function sample(track: Key[], t: number): Pose {
	for (let i = 0; i < track.length - 1; i++) {
		const [t0, a] = track[i],
			[t1, b, how] = track[i + 1];
		if (t >= t1) continue;
		if (how === "snap") return { ...a };
		const stepped = t0 + Math.floor((t - t0) * 12 + 1e-6) / 12;
		const u = Math.max(0, Math.min(1, (stepped - t0) / (t1 - t0))),
			ease = u * u * (3 - 2 * u);
		const p = { ...a };
		for (const k of Object.keys(b)) {
			const av = a[k],
				bv = b[k];
			if (typeof av === "number" && typeof bv === "number")
				p[k] = av + (bv - av) * ease;
			else if (av === undefined) p[k] = bv;
		}
		const rootU = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
		const rootEase = rootU * rootU * (3 - 2 * rootU);
		for (const k of ["x", "y"]) {
			const av = typeof a[k] === "number" ? (a[k] as number) : 0;
			const bv = typeof b[k] === "number" ? (b[k] as number) : 0;
			p[k] = av + (bv - av) * rootEase;
		}
		return p;
	}
	return { ...track[track.length - 1][1] };
}
function swordSkillPose(action: SwordAction, time: number): Pose {
	if (action === "rage")
		return sample(
			[
				[0, { ...swordRest, crouch: 3, sa: 0.6 }],
				[
					0.6,
					{
						...swordRest,
						crouch: 7,
						lean: -2,
						fx: 10,
						fy: -17,
						bx: -7,
						by: -23,
						sa: 0.5,
					},
				],
				[
					1.1,
					{
						...swordRest,
						crouch: 5,
						lean: 2,
						fx: 12,
						fy: -20,
						sa: -0.3,
					},
					"snap",
				],
				[2.4, swordRest],
			],
			time % 2.4
		);
	if (action === "guard")
		return {
			...swordRest,
			crouch: 4,
			lean: -2,
			fx: 14,
			fy: -24,
			bx: 10,
			by: -22,
			sa: -1.3,
			two: true,
			ffx: 9,
			fbx: -8,
		};
	if (action === "slash") return sample(tracks.swordsman, time % 2.4);
	const cut = swordSlash.act.poses,
		cross = doubleSlash.act.poses,
		heavy = heavyCleave.act.poses;
	const raw: Key[] =
		action === "thrust" || action === "spin"
			? [
					[0, swordRest],
					...((action === "thrust" ? thrust : spinSlash).act.poses
						.slice(1)
						.map(([t, pose, how]) => [
							Number(t) < 0
								? 0.2 + Number(t) * 0.6
								: 0.2 +
									Number(t) *
										(action === "thrust" ? 0.6 : 0.65),
							pose as Pose,
							how,
						]) as Key[]),
					[SWORD_MOVES[action].duration, swordRest],
				]
			: action === "dash"
				? [
						[0, swordRest],
						[
							0.06,
							{
								...swordRest,
								crouch: 5,
								lean: 6,
								fx: 0,
								fy: -18,
								sa: 2.95,
							},
						],
						[0.24, cut[1][1] as Pose],
						[0.27, cut[3][1] as Pose, "snap"],
						[0.33, cut[4][1] as Pose, "snap"],
						[0.46, { ...swordRest, crouch: 3, lean: 2 }],
						[0.65, swordRest],
					]
				: action === "cross"
					? [
							[0, swordRest],
							[0.1, cross[1][1] as Pose],
							[0.2, cross[3][1] as Pose, "snap"],
							[0.26, cross[4][1] as Pose, "snap"],
							[0.34, cross[5][1] as Pose],
							[0.37, cross[6][1] as Pose, "snap"],
							[0.41, cross[7][1] as Pose, "snap"],
							[0.55, cross[8][1] as Pose],
							[0.85, swordRest],
						]
					: [
							[0, { ...swordRest, two: true }],
							[0.12, heavy[1][1] as Pose],
							[0.38, heavy[2][1] as Pose],
							[0.47, heavy[3][1] as Pose],
							[0.48, heavy[4][1] as Pose, "snap"],
							[0.51, heavy[5][1] as Pose, "snap"],
							[0.535, heavy[6][1] as Pose, "snap"],
							[0.76, heavy[7][1] as Pose],
							[0.92, heavy[8][1] as Pose],
							[1.05, swordRest],
						];
	return sample(
		raw.map(([t, pose, how]) => [
			(t * 2.4) / SWORD_MOVES[action].duration,
			{ ...pose, weapon: "sword", x: 0, y: 0 },
			how,
		]),
		time % 2.4
	);
}
function mageSkillPose(action: MageAction, time: number): Pose {
	const rest = { ...mageRest, x: 0, weapon: "" };
	const gather = {
		...rest,
		crouch: 4,
		lean: -3,
		fx: 4,
		fy: -24,
		bx: 8,
		by: -24,
	};
	const open = {
		...rest,
		crouch: 4,
		lean: 4,
		fx: 20,
		fy: -24,
		bx: 10,
		by: -20,
		ffx: 10,
		fbx: -8,
	};
	let keys: Key[];
	if (action === "beam" || action === "volley") {
		const source = action === "beam" ? arcaneBeam : arcaneVolley;
		keys = [
			[0, rest],
			[0.12, gather],
			...source.act.poses
				.filter(
					([t]) =>
						Number(t) >= 0 &&
						Number(t) < (action === "beam" ? 1.05 : 0.5)
				)
				.map(
					([t, p, how]) =>
						[
							Number(t) + MAGE_MOVES[action].release,
							{ ...(p as Pose), x: 0, weapon: "" },
							how,
						] as Key
				),
			[MAGE_MOVES[action].duration, rest],
		];
	} else if (action === "nova" || action === "stars") {
		keys = [
			[0, rest],
			[0.15, { ...gather, fx: 6, fy: -34, bx: 0, by: -32 }],
			[
				0.3,
				{
					...open,
					fx: action === "stars" ? 8 : 20,
					fy: action === "stars" ? -42 : -25,
					bx: -10,
					by: -28,
				},
				"snap",
			],
			[0.55, { ...open, fx: 14, fy: -32, bx: -8, by: -26 }],
			[MAGE_MOVES[action].duration, rest],
		];
	} else if (action === "blink") {
		keys = [
			[0, rest],
			[0.25, { ...rest, crouch: 5, fx: 0, fy: -25, bx: 2, by: -25 }],
			[
				0.52,
				{ ...rest, crouch: 7, fx: 9, fy: -12, bx: 12, by: -12 },
				"snap",
			],
			[1.1, rest],
		];
	} else
		keys = [
			[0, rest],
			[0.1, gather],
			[0.2, open, "snap"],
			[0.32, { ...open, lean: 3 }],
			[0.5, rest],
		];
	return sample(
		keys.map(([t, p, how]) => [
			(t * 2.4) / MAGE_MOVES[action].duration,
			p,
			how,
		]),
		time % 2.4
	);
}
function engineerSkillPose(action: EngineerAction, time: number): Pose {
	const rest = engineerRest,
		arm = { ...rest, fx: 21, fy: -24, bx: 8, by: -23, crouch: 4, lean: 2 };
	let keys: Key[];
	if (action === "pulse")
		keys = [
			[0, rest],
			[0.1, { ...arm, fx: 18, lean: 0 }],
			[0.16, { ...arm, fx: 16, lean: -3 }, "snap"],
			[0.24, arm],
			[0.5, rest],
		];
	else if (action === "warp")
		keys = [
			[0, rest],
			[0.12, { ...rest, fx: 1, fy: -27, bx: 4, by: -26, crouch: 4 }],
			[
				0.4,
				{ ...rest, crouch: 7, fx: 10, fy: -15, bx: 9, by: -18 },
				"snap",
			],
			[1.1, { ...rest, crouch: 4 }],
			[1.3, rest],
		];
	else
		keys = [
			[0, rest],
			[0.12, { ...rest, fx: 4, fy: -22, bx: 7, by: -24, lean: -1 }],
			[
				ENGINEER_MOVES[action].release,
				{
					...arm,
					fx: action === "tractor" ? 14 : 20,
					fy: action === "tractor" ? -32 : -23,
				},
				"snap",
			],
			[ENGINEER_MOVES[action].duration, rest],
		];
	return sample(
		keys.map(([t, p, how]) => [
			(t * 2.4) / ENGINEER_MOVES[action].duration,
			p,
			how,
		]),
		time % 2.4
	);
}
export type CharacterPose = Pose & {
	heroClass: HeroClass;
	x: number;
	y: number;
	yaw: number;
};
export function characterPose(
	role: HeroClass,
	action: Action,
	time: number,
	yaw = 0,
	verticalVelocity?: number,
	gunWeapon: GunWeapon = "pistol",
	swordAction: SwordAction = "slash",
	mageAction: MageAction = "missile",
	engineerAction: EngineerAction = "pulse"
): CharacterPose {
	const p: CharacterPose = {
		...{
			archer: bowRest,
			mage: mageRest,
			gunner: gunRest,
			swordsman: swordRest,
			engineer: engineerRest,
		}[role],
		heroClass: role,
		x: 0,
		y: 0,
		yaw,
	};
	if (action === "attack")
		Object.assign(
			p,
			role === "swordsman"
				? swordSkillPose(swordAction, time)
				: role === "mage"
					? mageSkillPose(mageAction, time)
					: role === "engineer"
						? engineerSkillPose(engineerAction, time)
						: sample(tracks[role], time % 2.4)
		);
	if (action === "attack" && role === "swordsman" && swordAction === "spin")
		p.yaw = yaw + (p.yaw ?? 0);
	if (action === "idle") {
		// One seamless 2.4s breath; feet stay planted while chest, hands and
		// head settle at slightly different phases instead of bobbing as a unit.
		const phase = time * ((Math.PI * 2) / 2.4);
		const breath = Math.sin(phase);
		const settle = Math.sin(phase - 0.45);
		Object.assign(p, {
			crouch: 1.6 - breath * 0.45,
			lean: 0.65 + settle * 0.18,
			turn: 0.48 + settle * 0.025,
			hipTurn: 0.55,
			ffx: 5,
			fbx: -4.5,
			ffy: -4,
			fby: -4,
			hy: -0.08 + Math.sin(phase - 0.65) * 0.045,
			hx: 0,
		});
		if (role === "archer")
			Object.assign(p, {
				// Bow held low ahead of the thigh; string hand rests by the belt.
				fx: 8 + settle * 0.18,
				fy: -17 - breath * 0.35,
				bx: -2.5 + settle * 0.2,
				by: -18 - breath * 0.3,
				sa: -0.12 + settle * 0.025,
				nocked: false,
				pull: false,
			});
		if (role === "mage")
			Object.assign(p, {
				// An open casting hand, opposite hand relaxed at the waist.
				fx: 8 + settle * 0.25,
				fy: -23 - breath * 0.4,
				bx: -3,
				by: -17 - breath * 0.25,
				turn: 0.56 + settle * 0.025,
			});
		if (role === "swordsman")
			Object.assign(p, {
				fx: 10,
				fy: -20 - breath * 0.3,
				bx: -4,
				by: -18 - breath * 0.2,
				sa: -0.85 + settle * 0.02,
				ffx: 6,
				fbx: -5.5,
				turn: 0.6,
			});
		if (role === "gunner")
			Object.assign(p, {
				// Low-ready pistol, with a loose supporting arm rather than two
				// hands permanently raised into the firing pose.
				fx: 6 + settle * 0.15,
				fy: -16 - breath * 0.3,
				bx: -3,
				by: -18 - breath * 0.25,
				sa: 1.05 + settle * 0.025,
			});
	}
	if (action === "walk") Object.assign(p, walkingPose(role, time));

	if (action === "run") Object.assign(p, runningPose(role, time));

	if (action === "jump") {
		const flight = (JUMP_SPEED * 2) / GRAVITY;
		const elapsed =
			verticalVelocity === undefined
				? time % 2.4
				: (JUMP_SPEED - verticalVelocity) / GRAVITY;
		if (elapsed <= flight) {
			const t = Math.max(0, Math.min(1, elapsed / flight));
			const keys = [
				[0, 5, 10, -10, 20, -5, 0, 0.5],
				[0.24, 35, 65, -5, 55, -15, 10, 1],
				[0.5, 30, 65, -10, 50, -5, 5, 1.5],
				[0.75, 15, 25, -10, 20, 5, 0, 0.8],
				[1, 5, 12, -5, 12, 0, 0, 0.5],
			];
			let i = 0;
			while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
			const a = keys[i],
				b = keys[i + 1],
				u = (t - a[0]) / (b[0] - a[0]);
			const v = a.map((n, k) => n + (b[k] - n) * u);
			Object.assign(p, {
				y:
					-Math.max(
						0,
						JUMP_SPEED * elapsed - (GRAVITY * elapsed * elapsed) / 2
					) / 2,
				pelvisHeight: 20.8,
				crouch: v[7],
				lean: t < 0.5 ? 1.5 : 0.5,
				turn: 0.45,
				hipTurn: 0.45,
				runThighN: v[1],
				runKneeN: v[2],
				runThighF: v[3],
				runKneeF: v[4],
				runUpperN: v[5],
				runElbowN: 85,
				runUpperF: v[6],
				runElbowF: 85,
				hy: t < 0.6 ? -0.25 : 0.2,
			});
			if (role === "archer")
				Object.assign(p, {
					weapon: "",
					offWeapon: "",
					stowedBow: true,
				});
			if (role === "gunner") p.sa = 0.65;
		} else if (elapsed < flight + LAND_DURATION) {
			Object.assign(p, landingPose(elapsed - flight));
			if (role === "archer") p.sa = 0.15;
		} else {
			Object.assign(p, {
				crouch: 0.7,
				ffx: 3,
				fbx: -3,
				ffy: -4,
				fby: -4,
			});
		}
	}
	if (action === "land") {
		Object.assign(p, landingPose(time));
		if (role === "archer") p.sa = 0.15;
	}

	if (role === "archer" && (action === "land" || action === "jump")) {
		Object.assign(p, { weapon: "", offWeapon: "", stowedBow: true });
	}
	if (role === "gunner" && ["walk", "run", "jump", "land"].includes(action)) {
		// A stable low-ready carry, independently of the free arm's swing.
		// Previously the gun hand followed running arm angles while the gun
		// stayed at a fixed world angle, bending the wrist through every step.
		const running = action === "run";
		const airborne = action === "jump";
		Object.assign(p, {
			fx: running || airborne ? 7 : 6,
			fy: airborne ? -24 : running ? -23 : -19,
			sa: airborne ? 1.05 : 1.2,
		});
		delete p.runUpperN;
		delete p.runElbowN;
	}

	if (role === "gunner" && gunWeapon === "launcher") {
		const shoulder: Pose = {
			weapon: "launcher",
			two: true,
			sa: 0,
			fx: 7,
			fy: -27,
			turn: 0.55,
			crouch: 1.3,
			lean: 0.5,
			ffx: 7,
			fbx: -6,
			ffy: -4,
			fby: -4,
			x: 0,
		};
		if (action === "attack")
			Object.assign(
				p,
				sample(
					[
						[0, shoulder],
						[0.18 * GUNNER_ATTACK_RATE, shoulder],
						[
							0.181 * GUNNER_ATTACK_RATE,
							{
								...shoulder,
								x: -2,
								lean: -1.4,
								fx: 5,
								fy: -27.5,
								sa: -0.05,
							},
							"snap",
						],
						[0.32 * GUNNER_ATTACK_RATE, { ...shoulder, x: -1 }],
						[2.4, shoulder],
					],
					time % 2.4
				)
			);
		else
			Object.assign(p, {
				weapon: "launcher",
				two: true,
				sa: 0,
				fx: 7,
				fy: -27,
				turn: 0.55,
			});
		for (const key of ["runUpperN", "runElbowN", "runUpperF", "runElbowF"])
			delete p[key];
	}

	if (role === "gunner" && gunWeapon === "gatling") {
		const seconds = ((time % 2.4) * 1.35) / 2.4;
		const firing = action === "attack" && seconds >= 0.2 && seconds < 1.2;
		const kick = firing
			? Math.sin((seconds - 0.2) * Math.PI * 24) * 0.25
			: 0;
		Object.assign(p, {
			weapon: "gatling",
			two: true,
			fx: 8 - kick,
			fy: -20,
			sa: action === "attack" ? 0 : 0.05,
			turn: 0.45,
			gatlingSpin: Math.floor(seconds * (firing ? 36 : 12)) % 12,
		});
		if (action === "attack")
			Object.assign(p, { crouch: 2, lean: 1.5 - kick, ffx: 8, fbx: -7 });
		for (const key of ["runUpperN", "runElbowN", "runUpperF", "runElbowF"])
			delete p[key];
	}

	if (role === "gunner" && gunWeapon === "homing") {
		// The mortar is separate ground equipment, never held in the hands.
		Object.assign(p, {
			weapon: "",
			two: false,
			fx: 11,
			fy: -14,
			bx: 5,
			by: -15,
			turn: 0.5,
		});
		if (action === "attack")
			Object.assign(p, { lean: 4, crouch: 5, ffx: 7, fbx: -6 });
		for (const key of ["runUpperN", "runElbowN", "runUpperF", "runElbowF"])
			delete p[key];
	}

	if (
		role === "swordsman" &&
		["walk", "run", "jump", "land"].includes(action)
	) {
		Object.assign(p, {
			weapon: "sword",
			fx: 2,
			fy: action === "jump" ? -23 : -19,
			sa: action === "run" ? 2.95 : 2.8,
		});
		delete p.runUpperN;
		delete p.runElbowN;
	}

	return p;
}

// Original poses informed by SLYNYRD Pixelblog 8 and Rusty Animator's contact/down/pass/up breakdown.
// Angles are from vertical: the knee folds backwards, never solves to the opposite side.
const RUN_KEYS = [
	{
		thigh: 40,
		knee: 12,
		otherThigh: -35,
		otherKnee: 45,
		y: 0,
		crouch: 0.5,
		lean: 3.5,
		hand: -8,
		handY: -23,
		otherHand: 12,
		otherHandY: -27,
	},
	{
		thigh: 25,
		knee: 65,
		otherThigh: -20,
		otherKnee: 60,
		y: -0.4,
		crouch: 0.7,
		lean: 4,
		hand: -5,
		handY: -24,
		otherHand: 10,
		otherHandY: -26,
	},
	{
		thigh: -15,
		knee: 15,
		otherThigh: 35,
		otherKnee: 85,
		y: -1,
		crouch: 0,
		lean: 3,
		hand: 3,
		handY: -22,
		otherHand: 3,
		otherHandY: -22,
	},
	{
		thigh: -40,
		knee: 30,
		otherThigh: 40,
		otherKnee: 55,
		y: -4,
		crouch: 0,
		lean: 3,
		hand: 12,
		handY: -27,
		otherHand: -8,
		otherHandY: -22,
	},
];
function runningPose(role: HeroClass, time: number): Pose {
	const frame = ((((time % 0.6) + 0.6) % 0.6) / 0.6) * 8;
	const key = (index: number): Pose => {
		const k = RUN_KEYS[index % 4],
			swap = index % 8 >= 4;
		return {
			pelvisHeight: 17.9,
			y: k.y,
			crouch: k.crouch,
			lean: k.lean,
			runThighN: swap ? k.otherThigh : k.thigh,
			runKneeN: swap ? k.otherKnee : k.knee,
			runThighF: swap ? k.thigh : k.otherThigh,
			runKneeF: swap ? k.knee : k.otherKnee,
			runUpperN: ((swap ? k.otherHand : k.hand) - 2) * 3,
			runElbowN: 85,
			runUpperF: ((swap ? k.hand : k.otherHand) - 2) * 3,
			runElbowF: 85,
			fx: swap ? k.otherHand : k.hand,
			fy: swap ? k.otherHandY : k.handY,
			bx: swap ? k.hand : k.otherHand,
			by: swap ? k.handY : k.otherHandY,
			turn: 0.45 + (swap ? -0.04 : 0.04) * (index % 4 === 2 ? 0 : 1),
			hipTurn: 0.45 + (swap ? 0.04 : -0.04) * (index % 4 === 2 ? 0 : 1),
			hy: -0.2,
		};
	};
	const index = Math.floor(frame),
		u = frame - index,
		a = key(index),
		b = key(index + 1),
		p = { ...a };
	for (const k of Object.keys(a))
		p[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * u;
	// Carry the bow on the back so both arms follow the locomotion cycle.
	if (role === "archer")
		Object.assign(p, { weapon: "", offWeapon: "", stowedBow: true });

	if (role === "gunner") p.sa = 0.8;
	return p;
}

function landingPose(time: number): Pose {
	const progress = Math.min(1, Math.max(0, time / LAND_DURATION));
	const settle = (1 - progress) * (1 - progress);
	return {
		y: 0,
		crouch: 0.7 + 3.2 * settle,
		lean: 1.8 * settle,
		turn: 0.45,
		hy: 0.3 * settle,
		ffx: 4,
		fbx: -4,
		ffy: -4,
		fby: -4,
		fx: 7,
		fy: -18,
		bx: 2,
		by: -18,
	};
}

// Eight side-view walking keys: contact, weight transfer, pass, swing, then the opposite leg.
// The planted foot travels 14 native pixels per half-cycle, matching 70 px/s at field scale 2.
function walkingPose(role: HeroClass, time: number): Pose {
	const feet = [
		[7, -4, 8, -7, -4, -35],
		[3.5, -4, 0, -4, -6, -30],
		[0, -4, 0, 0, -7, -15],
		[-3.5, -4, -10, 4, -5.5, 0],
	];
	const arm = [-18, -10, 0, 10];
	const frame = ((((time % 0.8) + 0.8) % 0.8) / 0.8) * 8;
	const key = (index: number): Pose => {
		const i = index % 4,
			swap = index % 8 >= 4,
			f = feet[i];
		const upper = swap ? -arm[i] : arm[i];
		return {
			lean: 0.6,
			crouch: [0.9, 1.2, 0.2, 0.5][i],
			turn: 0.45 + (swap ? -0.03 : 0.03),
			hipTurn: 0.45 + (swap ? 0.03 : -0.03),
			ffx: swap ? f[3] : f[0],
			ffy: swap ? f[4] : f[1],
			footPitchN: swap ? f[5] : f[2],
			fbx: swap ? f[0] : f[3],
			fby: swap ? f[1] : f[4],
			footPitchF: swap ? f[2] : f[5],
			runUpperN: upper,
			runElbowN: 20,
			runUpperF: -upper,
			runElbowF: 20,
			fx: 3,
			fy: -18,
			bx: 3,
			by: -18,
			hy: 0,
		};
	};
	const index = Math.floor(frame),
		u = frame - index,
		a = key(index),
		b = key(index + 1),
		p = { ...a };
	for (const k of Object.keys(a))
		p[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * u;
	if (role === "archer")
		Object.assign(p, { weapon: "", offWeapon: "", stowedBow: true });

	if (role === "gunner") Object.assign(p, { sa: 1, runElbowN: 45 });
	return p;
}

/** Keep locomotion / jumping below the waist while applying the class attack. */
export function attackingPose(
	base: CharacterPose,
	time: number,
	gunWeapon: GunWeapon = "pistol",
	swordAction: SwordAction = "slash",
	mageAction: MageAction = "missile",
	engineerAction: EngineerAction = "pulse"
): CharacterPose {
	const attack = characterPose(
		base.heroClass,
		"attack",
		time,
		0,
		undefined,
		gunWeapon,
		swordAction,
		mageAction,
		engineerAction
	);
	const p: CharacterPose = { ...base, stowedBow: false };
	for (const key of [
		"fx",
		"fy",
		"bx",
		"by",
		"sa",
		"weapon",
		"turn",
		"two",
		"gatlingSpin",
		"armsFront",
	])
		p[key] = attack[key];
	if (swordAction === "spin") p.yaw = base.yaw + attack.yaw;
	p.pull = attack.pull ?? false;
	p.nocked = attack.nocked ?? false;
	p.offWeapon = "";
	for (const key of ["runUpperN", "runElbowN", "runUpperF", "runElbowF"])
		delete p[key];
	return p;
}

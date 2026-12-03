import {
	createMortarDeployment,
	mortarMuzzle,
} from "../components/character-studio/ground-mortar";
import { skeleton } from "../components/character-studio/avatar/rig";
import { expect, it } from "vitest";
import {
	createGunEffect,
	renderBulletFrame,
	renderRocketFrame,
	rocketDistance,
	gunHitFeedback,
	startGunnerAttack,
	finishGunnerAttack,
	createGatlingMuzzle,
	createHomingAttack,
} from "../components/character-studio/gunner-attack";
import { createFrame } from "../components/character-studio/pixelfx/core/fx.js";
import {
	characterPose,
	attackingPose,
} from "../components/character-studio/pose";
import {
	GUNNER_RELEASE,
	GUNNER_ATTACK_RATE,
	gunnerShotsBetween,
	GUNNER_SHOTS,
} from "../components/character-studio/movement";
it("uses a pistol during airborne fire while preserving the jump and legs", () => {
	const jump = characterPose("gunner", "jump", 0.2);
	const fired = attackingPose(jump, GUNNER_RELEASE * GUNNER_ATTACK_RATE);
	expect(fired.weapon).toBe("pistol");
	expect(fired.runThighN).toBe(jump.runThighN);
	expect(fired.runKneeF).toBe(jump.runKneeF);
	expect(fired.y).toBe(jump.y);
	expect(fired.runUpperN).toBeUndefined();
	const before = characterPose(
		"gunner",
		"attack",
		GUNNER_RELEASE * GUNNER_ATTACK_RATE - 0.001
	);
	const after = characterPose(
		"gunner",
		"attack",
		(GUNNER_RELEASE + 0.005) * GUNNER_ATTACK_RATE
	);
	expect(after.fy as number).toBeLessThan(before.fy as number);
});
it("renders tracer, muzzle and impact effects in both directions and expires them", () => {
	expect(renderBulletFrame(0.05).color.some((value) => value !== 0)).toBe(
		true
	);
	for (const direction of [-1, 1])
		for (const hit of [false, true]) {
			const fx = createGunEffect(240, 138, direction, 4, hit);
			const frame = createFrame(480, 228);
			fx.draw(frame);
			expect(frame.color.some((value) => value !== 0)).toBe(true);
			expect(fx.impactY).toBe(138);
			for (let i = 0; i < 120; i++) fx.update(1 / 60);
			expect(fx.done()).toBe(true);
		}
});

it("emits exactly one shot per half-second attack with no duplicate cue", () => {
	expect(GUNNER_SHOTS).toEqual([0.18]);
	expect(gunnerShotsBetween(-1, 0)).toEqual([]);
	expect(gunnerShotsBetween(0, 0.19)).toEqual([0]);
	expect(gunnerShotsBetween(0.19, 0.5)).toEqual([]);
	expect(gunnerShotsBetween(0.18, 0.18)).toEqual([]);
});

it("carries the compact pistol downward during locomotion, then aims for shooting", () => {
	for (const action of ["walk", "run", "jump", "land"] as const) {
		for (const time of [0, 0.15, 0.3, 0.45]) {
			const pose = characterPose("gunner", action, time);
			const { joints } = skeleton(pose);
			expect(pose.runUpperN).toBeUndefined();
			expect(joints.gunMuzzle[1]).toBeGreaterThan(joints.handN[1]);
			expect(joints.handN[0] - joints.chest[0]).toBeLessThan(9);
		}
	}
	const aim = characterPose(
		"gunner",
		"attack",
		GUNNER_RELEASE * GUNNER_ATTACK_RATE
	);
	const { joints } = skeleton(aim);
	expect(joints.gunMuzzle[0] - joints.handN[0]).toBeCloseTo(6.65);
});

it("supports the launcher with both hands in movement and preserves it for air attacks", () => {
	for (const action of ["idle", "walk", "run", "jump", "attack"] as const) {
		const pose = characterPose(
			"gunner",
			action,
			0.2,
			0,
			undefined,
			"launcher"
		);
		expect(pose.weapon).toBe("launcher");
		expect(pose.two).toBe(true);
		const { joints } = skeleton(pose);
		expect(joints.gunMuzzle.every(Number.isFinite)).toBe(true);
	}
	const jump = characterPose("gunner", "jump", 0.2, 0, undefined, "launcher");
	const shot = attackingPose(jump, 0.9, "launcher");
	expect(shot.two).toBe(true);
	expect(shot.runThighN).toBe(jump.runThighN);
});

it("accelerates rockets and anchors their blast on the ground", () => {
	expect(rocketDistance(0)).toBe(0);
	expect(rocketDistance(0.4) - rocketDistance(0.2)).toBeGreaterThan(
		rocketDistance(0.2)
	);
	expect(renderRocketFrame(0.2).color.some((value) => value !== 0)).toBe(
		true
	);
	const blast = createGunEffect(240, 138, 1, 4, true, "launcher");
	expect(blast.kind).toBe("explosive");
	expect(blast.impactY).toBe(190);
	for (let i = 0; i < 180; i++) blast.update(1 / 60);
	expect(blast.done()).toBe(true);
});

it("uses the original launcher recoil and recovers its root within one shot", () => {
	const aim = characterPose(
		"gunner",
		"attack",
		0.17 * GUNNER_ATTACK_RATE,
		0,
		undefined,
		"launcher"
	);
	const kick = characterPose(
		"gunner",
		"attack",
		0.19 * GUNNER_ATTACK_RATE,
		0,
		undefined,
		"launcher"
	);
	const rest = characterPose(
		"gunner",
		"attack",
		0.499 * GUNNER_ATTACK_RATE,
		0,
		undefined,
		"launcher"
	);
	expect(kick.x).toBeLessThan(aim.x);
	expect(kick.lean as number).toBeLessThan(0);
	expect(Math.abs(rest.x)).toBeLessThan(0.05);
});

it("keeps rocket impacts moving without globally pausing the field", () => {
	const blast = gunHitFeedback("launcher");
	expect(blast.freeze).toBe(0);
	expect(blast.shake).toBe(0.45);
	expect(blast.amp).toBe(4);
	expect(gunHitFeedback("pistol").freeze).toBe(0.04);
});

it("fires one launcher skill and returns to pistol before the next normal attack", () => {
	const state = { attackTime: -1, attackWeapon: "pistol" as const } as {
		attackTime: number;
		attackWeapon: "pistol" | "launcher";
	};
	expect(startGunnerAttack(state, "launcher")).toBe(true);
	expect(state.attackWeapon).toBe("launcher");
	const inFlight = { weapon: state.attackWeapon };
	expect(startGunnerAttack(state, "pistol")).toBe(false);
	state.attackTime = 0.49;
	expect(finishGunnerAttack(state)).toBe(false);
	state.attackTime = 0.5;
	expect(finishGunnerAttack(state)).toBe(true);
	expect(state.attackWeapon).toBe("pistol");
	expect(inFlight.weapon).toBe("launcher");
	expect(startGunnerAttack(state, "pistol")).toBe(true);
	expect(state.attackWeapon).toBe("pistol");
});

it("fires a twelve-round gatling skill and returns to pistol after its burst", () => {
	const state: Parameters<typeof startGunnerAttack>[0] = {
		attackTime: -1,
		attackWeapon: "pistol",
	};
	expect(startGunnerAttack(state, "gatling")).toBe(true);
	expect(gunnerShotsBetween(0, 1.2, "gatling")).toHaveLength(12);
	expect(gunnerShotsBetween(1.2, 1.35, "gatling")).toEqual([]);
	state.attackTime = 0.5;
	expect(finishGunnerAttack(state)).toBe(false);
	state.attackTime = 1.35;
	expect(finishGunnerAttack(state)).toBe(true);
	expect(state.attackWeapon).toBe("pistol");
	expect(gunHitFeedback("gatling", 11).freeze).toBe(0);
});

it("renders the sustained gatling muzzle at a moving muzzle and fades it after stopping", () => {
	const flash = createGatlingMuzzle(240, 138, 1, 6);
	const frame = createFrame(480, 228);
	flash.update(0.1);
	flash.place(280, 120, -1);
	flash.draw(frame);
	expect(frame.color.some((value) => value !== 0)).toBe(true);
	flash.stop();
	flash.update(0.31);
	expect(flash.done()).toBe(true);
	const pose = characterPose("gunner", "attack", 1, 0, undefined, "gatling");
	expect(pose.weapon).toBe("gatling");
	expect(pose.two).toBe(true);
	expect(skeleton(pose).joints.gunMuzzle.every(Number.isFinite)).toBe(true);
});

it("launches the homing effect from either live muzzle and applies its impact once", () => {
	for (const direction of [-1, 1]) {
		let hits = 0;
		const effect = createHomingAttack(
			240,
			130,
			direction > 0 ? 442 : 38,
			direction,
			8,
			() => {
				hits++;
			}
		);
		expect(effect.impactY).toBe(146);
		expect(effect.impactY).toBeLessThan(effect.groundY);
		const frame = createFrame(480, 228);
		effect.draw(frame);
		let launchPixels = 0;
		for (let y = 120; y < 140; y++)
			for (let x = 225; x < 255; x++)
				if (frame.color[y * 480 + x]) launchPixels++;
		expect(launchPixels).toBeGreaterThan(0);
		effect.update(1.1);
		expect(hits).toBe(0);
		effect.update(0.06);
		expect(hits).toBe(1);
		effect.update(3);
		expect(hits).toBe(1);
		expect(effect.done()).toBe(true);
	}
});

it("deploys the mortar on the ground and keeps its muzzle fixed when the player leaves", () => {
	const equipment = createMortarDeployment(240, 1);
	expect(equipment.x).toBe(262);
	expect(mortarMuzzle(equipment)).toEqual({ x: 273, y: 154 });
	equipment.age = 0.4;
	expect(mortarMuzzle(equipment)).toEqual({ x: 273, y: 154 });
	const pose = characterPose("gunner", "attack", 0.8, 0, undefined, "homing");
	expect(pose.weapon).toBe("");
});
it("rests the rocket tube near shoulder height and keeps the minigun below its handle", () => {
	const launcher = characterPose(
		"gunner",
		"attack",
		0.17 * GUNNER_ATTACK_RATE,
		0,
		undefined,
		"launcher"
	);
	const rocket = skeleton(launcher).joints;
	expect(Math.abs(rocket.gunMuzzle[1] - rocket.shoulderN[1])).toBeLessThan(7);
	expect(launcher.sa).toBe(0);
	const minigun = skeleton(
		characterPose("gunner", "attack", 1, 0, undefined, "gatling")
	).joints;
	expect(minigun.gunMuzzle[1]).toBeGreaterThan(minigun.handN[1]);
});

it("launches three homing rounds before the half-second deployment finishes", () => {
	expect(gunnerShotsBetween(0, 0.49, "homing")).toEqual([0, 1, 2]);
	expect(gunnerShotsBetween(0, 0.13, "homing")).toEqual([0]);
	expect(gunnerShotsBetween(0.13, 0.3, "homing")).toEqual([1]);
	expect(gunnerShotsBetween(0.3, 0.49, "homing")).toEqual([2]);
	expect(gunnerShotsBetween(0.49, 0.8, "homing")).toEqual([]);
});

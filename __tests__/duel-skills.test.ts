// @vitest-environment node
import { describe, it, expect } from "vitest";
import { DuelRoom } from "../lib/server/duel-engine";
import type { Role } from "../lib/duel/protocol";
function step(room: DuelRoom, s: number) {
	for (let i = 0; i < s * 60; i++) room.tick(1 / 60);
}
function battle(role: Role) {
	const room = new DuelRoom("SKILLS"),
		a = room.add("A", role),
		b = room.add("B", "archer");
	room.setReady(a, true);
	room.setReady(b, true);
	room.sceneReady(a, 1);
	room.sceneReady(b, 1);
	step(room, 3.1);
	return { room, a, b };
}
describe("live skill contact and placement", () => {
	it.each(["emp", "grid", "tractor"])(
		"%s targets a visible opponent beyond the former 360px cap",
		(skill) => {
			const { room, a, b } = battle("engineer");
			a.fighter.x = -130;
			b.fighter.x = 610;
			room.cast(a, skill);
			step(room, 1.2);
			expect(
				room.state.events.find((e) => e.type === "cast")?.centerX
			).toBe(skill === "grid" ? 580 : 610);
			expect(b.fighter.hp).toBeLessThan(240);
			if (skill === "tractor") {
				expect(b.fighter.stunned).toBeGreaterThan(0);
				expect(b.fighter.lift).toBeGreaterThan(0);
			}
		}
	);
	it("a target that moves out of a placed tractor beam is not lifted or damaged", () => {
		const { room, a, b } = battle("engineer");
		room.cast(a, "tractor");
		step(room, 0.3);
		b.fighter.x = 610;
		step(room, 1);
		expect(b.fighter.hp).toBe(240);
		expect(b.fighter.stunned).toBe(0);
		expect(b.fighter.lift).toBe(0);
		expect(room.state.events.some((e) => e.type === "hit")).toBe(false);
	});
	it("EMP does not stun a target above its visible ground volume", () => {
		const { room, a, b } = battle("engineer");
		b.fighter.height = 300;
		room.cast(a, "emp");
		step(room, 0.7);
		expect(b.fighter.hp).toBe(240);
		expect(b.fighter.stunned).toBe(0);
	});
	it.each([
		["mage", "missile", 12],
		["mage", "volley", 20],
		["mage", "beam", 30],
		["engineer", "pulse", 10],
		["gunner", "pistol", 10],
		["gunner", "launcher", 26],
		["gunner", "gatling", 36],
		["gunner", "homing", 27],
	] as const)(
		"%s %s damages only through live contacts",
		(role, skill, damage) => {
			const { room, a, b } = battle(role);
			a.fighter.facing = -1;
			room.cast(a, skill);
			step(room, 4);
			expect(b.fighter.hp).toBe(240 - damage);
			if (skill !== "beam")
				expect(
					room.state.events
						.filter((e) => e.type === "hit")
						.every((e) => e.projectileId !== undefined)
				).toBe(true);
		}
	);
	it("melee and nova cannot damage a distant opponent", () => {
		for (const [role, skill] of [
			["swordsman", "slash"],
			["swordsman", "spin"],
			["mage", "nova"],
		] as const) {
			const { room, a, b } = battle(role);
			room.cast(a, skill);
			step(room, 3);
			expect(b.fighter.hp).toBe(240);
			expect(room.state.events.some((e) => e.type === "hit")).toBe(false);
		}
	});
	it("a close melee strike and native nova burst do hit", () => {
		for (const [role, skill] of [
			["swordsman", "slash"],
			["mage", "nova"],
		] as const) {
			const { room, a, b } = battle(role);
			b.fighter.x = a.fighter.x + 45;
			room.cast(a, skill);
			step(room, 2);
			expect(b.fighter.hp).toBeLessThan(240);
		}
	});
	it("homing missiles rise from the deployed ground mortar before seeking", () => {
		const { room, a } = battle("gunner");
		room.cast(a, "homing");
		step(room, 0.35);
		expect(room.state.shots.length).toBeGreaterThan(0);
		expect(room.state.shots[0].y).toBeLessThan(150);
	});
	it("native nova bursts settle only one hit per target", () => {
		const { room, a, b } = battle("mage");
		b.fighter.x = a.fighter.x + 45;
		room.cast(a, "nova");
		step(room, 3);
		expect(b.fighter.hp).toBe(216);
		expect(room.state.events.filter((e) => e.type === "hit")).toHaveLength(
			1
		);
	});
	it("a deployed field intercepts the actual projectile without reporting a body hit", () => {
		const { room, a, b } = battle("engineer");
		room.cast(a, "field");
		step(room, 0.3);
		room.cast(b, "shot");
		step(room, 2);
		expect(a.fighter.hp).toBe(240);
		expect(
			room.state.events.some(
				(e) => e.type === "block" && e.skill === "field"
			)
		).toBe(true);
		expect(room.state.events.some((e) => e.type === "hit")).toBe(false);
	});
	it("a real frontal sword guard blocks the incoming arrow", () => {
		const { room, a, b } = battle("swordsman");
		room.input(a, 1, {
			left: false,
			right: false,
			run: false,
			guard: true,
		});
		room.cast(b, "shot");
		step(room, 2);
		expect(a.fighter.hp).toBe(240);
		expect(
			room.state.events.some(
				(e) => e.type === "block" && e.skill === "guard"
			)
		).toBe(true);
	});
});

// @vitest-environment node
import { describe, it, expect } from "vitest";
import { DuelRoom } from "../lib/server/duel-engine";
import { EMPTY_INPUT } from "../lib/duel/protocol";
function battle() {
	const room = new DuelRoom("ABC123"),
		a = room.add("Alice", "archer"),
		b = room.add("Bob", "archer");
	room.setReady(a, true);
	room.setReady(b, true);
	room.sceneReady(a, room.state.round);
	room.sceneReady(b, room.state.round);
	for (let i = 0; i < 181; i++) room.tick(1 / 60);
	return { room, a, b };
}
function step(room: DuelRoom, seconds: number) {
	for (let i = 0; i < seconds * 60; i++) room.tick(1 / 60);
}
describe("authoritative duel", () => {
	it("switches roles in combat without restoring health, position, status or cooldowns", () => {
		const { room, a } = battle();
		Object.assign(a.fighter, {
			hp: 137,
			x: 123,
			height: 40,
			burning: 2,
			frozen: 1,
		});
		a.fighter.cooldowns.beam = 4;
		room.switchRole(a, "mage");
		expect(a.fighter).toMatchObject({
			role: "mage",
			skill: "missile",
			hp: 137,
			x: 123,
			height: 40,
			burning: 2,
			frozen: 1,
		});
		room.switchRole(a, "archer");
		room.switchRole(a, "mage");
		expect(a.fighter.cooldowns.beam).toBe(4);
	});
	it("finishes the current cast before switching and keeps released shots", () => {
		const { room, a } = battle();
		room.cast(a, "shot");
		room.switchRole(a, "mage");
		expect(a.fighter.role).toBe("archer");
		expect(a.fighter.pendingRole).toBe("mage");
		step(room, 0.3);
		expect(a.fighter.role).toBe("archer");
		expect(room.state.shots.length).toBeGreaterThan(0);
		step(room, 0.25);
		expect(a.fighter.role).toBe("mage");
		expect(a.fighter.pendingRole).toBeNull();
		expect(room.state.shots.length).toBeGreaterThan(0);
	});
	it("allows changing or cancelling a queued switch without bypassing the action", () => {
		const { room, a } = battle();
		room.cast(a, "shot");
		room.switchRole(a, "mage");
		room.switchRole(a, "engineer");
		expect(a.fighter.pendingRole).toBe("engineer");
		room.switchRole(a, "archer");
		expect(a.fighter.pendingRole).toBeNull();
		expect(a.fighter.attackTime).toBeGreaterThanOrEqual(0);
	});
	it("requires two ready players before starting", () => {
		const r = new DuelRoom("A"),
			a = r.add("A", "archer");
		r.setReady(a, true);
		expect(r.state.phase).toBe("waiting");
		r.add("B", "archer");
		expect(() => r.add("C", "mage")).toThrow("已满");
	});
	it("waits for both scene loads and ignores stale round acknowledgements", () => {
		const room = new DuelRoom("LOAD"),
			a = room.add("A", "archer"),
			b = room.add("B", "archer");
		room.setReady(a, true);
		room.setReady(b, true);
		step(room, 10);
		expect(room.state.countdown).toBe(3);
		room.sceneReady(a, room.state.round);
		room.sceneReady(b, room.state.round - 1);
		step(room, 4);
		expect(room.state.phase).toBe("countdown");
		room.sceneReady(b, room.state.round);
		step(room, 3.1);
		expect(room.state.phase).toBe("playing");
	});
	it("selects a new shared weather and transition every round", () => {
		const { room, a, b } = battle(),
			first = {
				weather: room.state.weather,
				transition: room.state.transition,
			};
		room.finish(a.fighter.id, "test");
		room.setReady(a, true);
		room.setReady(b, true);
		expect(room.state.weather).not.toBe(first.weather);
		expect(room.state.transition).not.toBe(first.transition);
		expect(a.sceneReadyRound).toBe(-1);
		expect(b.sceneReadyRound).toBe(-1);
	});

	it("replicates movement and rejects stale input", () => {
		const { room, a } = battle();
		const x = a.fighter.x;
		room.input(a, 2, { ...EMPTY_INPUT, right: true, run: true });
		room.input(a, 1, EMPTY_INPUT);
		step(room, 1);
		expect(a.fighter.x).toBeCloseTo(x + 160);
	});
	it("allows exactly two airborne jumps", () => {
		const { room, a } = battle();
		room.jump(a);
		step(room, 0.1);
		room.jump(a);
		step(room, 0.1);
		room.jump(a);
		expect(a.fighter.jumps).toBe(2);
		expect(a.fighter.velocity).toBeLessThan(220);
		step(room, 2);
		expect(a.fighter.height).toBe(0);
		expect(a.fighter.jumps).toBe(0);
	});
	it("does not damage on a miss, damages swept projectile hits", () => {
		const { room, a, b } = battle();
		a.fighter.facing = -1;
		room.cast(a, "shot");
		expect(a.fighter.facing).toBe(1);
		step(room, 0.3);
		b.fighter.x = -100;
		step(room, 2);
		expect(b.fighter.hp).toBe(240);
		b.fighter.x = 450;
		a.fighter.facing = 1;
		room.cast(a, "shot");
		step(room, 2);
		expect(b.fighter.hp).toBe(230);
	});
	it("pauses simulation while disconnected and resumes", () => {
		const { room, a } = battle();
		room.disconnect(a, Date.now());
		const t = room.state.time;
		step(room, 3);
		expect(room.state.time).toBe(t);
		expect(room.state.phase).toBe("paused");
		room.resume(a);
		expect(room.state.phase).toBe("playing");
	});
	it("finishes once and clears queued projectiles; rematch resets", () => {
		const { room, a, b } = battle();
		b.fighter.hp = 5;
		room.cast(a, "shot");
		step(room, 2);
		expect(room.state.winner).toBe(a.fighter.id);
		expect(room.state.shots).toHaveLength(0);
		expect(room.tasks).toHaveLength(0);
		room.setReady(a, true);
		room.setReady(b, true);
		expect(room.state.round).toBe(2);
		expect(b.fighter.hp).toBe(240);
	});
	it("fixed field stays where cast and expires", () => {
		const { room, a } = battle();
		a.fighter.role = "engineer";
		room.cast(a, "field");
		step(room, 0.3);
		const x = room.state.zones[0].x;
		room.input(a, 1, { ...EMPTY_INPUT, left: true });
		step(room, 1);
		expect(a.fighter.x).toBeLessThan(x);
		expect(room.state.zones[0].x).toBe(x);
		step(room, 4);
		expect(room.state.zones).toHaveLength(0);
	});
});

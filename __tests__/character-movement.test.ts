import { expect, it } from "vitest";
import {
	moveOnField,
	jumpOnField,
	JUMP_SPEED,
	beginJump,
} from "../components/character-studio/movement";
it("moves at the same speed across frame rates and stops with opposing keys", () => {
	const walk = (fps: number) => {
		let x = 240;
		for (let i = 0; i < fps; i++)
			x = moveOnField(x, false, true, 1 / fps).x;
		return x;
	};
	expect(walk(30)).toBeCloseTo(walk(120));
	expect(walk(60)).toBeCloseTo(320);
	expect(moveOnField(240, true, true, 1)).toEqual({
		x: 240,
		direction: 0,
		moving: false,
	});
	expect(moveOnField(240, false, false, 1).moving).toBe(false);
});
it("keeps the whole character inside the field at both edges", () => {
	expect(moveOnField(70, true, false, 0.05)).toEqual({
		x: 70,
		direction: -1,
		moving: false,
	});
	expect(moveOnField(410, false, true, 0.05)).toEqual({
		x: 410,
		direction: 1,
		moving: false,
	});
	expect(moveOnField(240, true, false, 1).x).toBe(160);
});

it("runs twice as fast while held and returns to walk speed when released", () => {
	const walk = moveOnField(200, false, true, 0.5);
	const run = moveOnField(200, false, true, 0.5, true);
	expect(run.x - 200).toBe((walk.x - 200) * 2);
	expect(moveOnField(run.x, false, true, 0.5).x - run.x).toBe(walk.x - 200);
	expect(moveOnField(200, false, false, 0.5, true).moving).toBe(false);
	expect(moveOnField(410, false, true, 0.5, true).x).toBe(410);
});

it("jumps and lands without falling through the platform at different frame rates", () => {
	for (const fps of [30, 60, 120]) {
		let p = { height: 0, velocity: JUMP_SPEED },
			peak = 0;
		for (let i = 0; i < fps; i++) {
			p = jumpOnField(p.height, p.velocity, 1 / fps);
			peak = Math.max(peak, p.height);
		}
		expect(peak).toBeGreaterThan(36);
		expect(p).toEqual({ height: 0, velocity: 0 });
	}
});

it("allows one extra jump in the air and rejects a third until the count resets", () => {
	const first = beginJump(0)!;
	const air = jumpOnField(0, first.velocity, 0.2);
	const second = beginJump(first.jumpsUsed)!;
	expect(air.height).toBeGreaterThan(0);
	expect(second.jumpsUsed).toBe(2);
	expect(second.velocity).toBe(JUMP_SPEED);
	expect(beginJump(second.jumpsUsed)).toBeNull();
	let landing = { height: air.height, velocity: second.velocity };
	for (let i = 0; i < 120; i++)
		landing = jumpOnField(landing.height, landing.velocity, 1 / 60);
	expect(landing).toEqual({ height: 0, velocity: 0 });
	expect(beginJump(0)?.jumpsUsed).toBe(1);
});

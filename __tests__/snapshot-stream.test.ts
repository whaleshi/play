// @vitest-environment node
import { expect, it } from "vitest";
import { DuelRoom } from "../lib/server/duel-engine";
import { mergeSnapshot } from "../lib/duel/snapshot";
import type { BattleEvent } from "../lib/duel/protocol";
const event = (id: number, at = 1): BattleEvent => ({
	id,
	at,
	type: "cast",
	owner: "a",
	role: "archer",
	skill: "shot",
	x: 0,
	y: 0,
	direction: 1,
	targetX: 100,
	targetHeight: 0,
});
it("keeps effects from consecutive delta packets until the renderer can consume them", () => {
	const state = new DuelRoom("ABC123").state;
	const first = { ...state, time: 1, events: [event(1)] };
	const second = mergeSnapshot(first, {
		...state,
		time: 1.05,
		events: [event(2)],
	});
	const third = mergeSnapshot(second, { ...state, time: 1.1, events: [] });
	expect(third.events.map((e) => e.id)).toEqual([1, 2]);
	expect(
		mergeSnapshot(third, { ...state, time: 1.2, events: [event(2)] }).events
	).toHaveLength(2);
	expect(
		mergeSnapshot(third, { ...state, time: 3, events: [] }).events
	).toEqual([]);
});
it("does not replay effects after changing rooms or rounds", () => {
	const state = new DuelRoom("ABC123").state;
	const previous = { ...state, time: 1, events: [event(1)] };
	expect(mergeSnapshot(previous, { ...state, round: 1 }).events).toEqual([]);
	expect(mergeSnapshot(previous, { ...state, code: "OTHER" }).events).toEqual(
		[]
	);
});

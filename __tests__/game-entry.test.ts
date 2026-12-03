import { expect, it } from "vitest";
import {
	chooseScene,
	WEATHER,
	TRANSITIONS,
} from "../components/game/scene-selection";
import {
	weatherLoaders,
	transitionsLoaders,
} from "../components/game/effect-loaders";
import {
	createFx,
	createFrame,
} from "../components/character-studio/pixelfx/core/fx.js";
it("selects independent weather and transition entries and avoids the preceding choices", () => {
	expect(Object.keys(WEATHER)).toHaveLength(12);
	expect(Object.keys(TRANSITIONS)).toHaveLength(10);
	const first = chooseScene(undefined, () => 0),
		next = chooseScene(first, () => 0);
	expect(next.weather).not.toBe(first.weather);
	expect(next.transition).not.toBe(first.transition);
	const weather = new Set(),
		transitions = new Set();
	for (let i = 0; i < 120; i++) {
		const entry = chooseScene(undefined, () => i / 120);
		weather.add(entry.weather);
		transitions.add(entry.transition);
	}
	expect(weather.size).toBe(12);
	expect(transitions.size).toBe(10);
});
it("loads and renders every weather effect without a stock actor or fixed studio background", async () => {
	for (const [key, load] of Object.entries(weatherLoaders)) {
		const mod = await load(),
			fx = createFx(mod, { seed: 3 });
		const frame = createFrame(
			320,
			180,
			-mod.meta.origin[0],
			-mod.meta.origin[1]
		);
		fx.update(0.6);
		fx.draw(frame);
		expect(
			frame.color.some((v) => v !== 0) ||
				frame.light.some((v) => v !== 0),
			key
		).toBe(true);
		expect(fx.done(), key).toBe(false);
	}
}, 20000);
it("all ten screen transitions cover their frame and finish as finite loading effects", async () => {
	for (const [key, load] of Object.entries(transitionsLoaders)) {
		const mod = await load(),
			fx = createFx(mod, { seed: 3, color: "#071218" }),
			frame = createFrame(320, 180);
		fx.update(mod.meta.duration * 0.5);
		fx.draw(frame);
		expect(
			frame.color.some((v) => v !== 0),
			key
		).toBe(true);
		fx.update(mod.meta.duration * 0.51);
		expect(fx.done(), key).toBe(true);
	}
}, 20000);

import { expect, it } from "vitest";
import {
	createFx,
	createFrame,
} from "../components/character-studio/pixelfx/core/fx.js";
import * as beam from "../components/character-studio/pixelfx/fx/arcane/arcane-beam.js";
it("tapers a missed beam into a thin tip instead of ending as a full-width rectangle", () => {
	for (const time of [0.15, 0.45, 0.8]) {
		const frame = createFrame(250, 100, 0, -60);
		const fx = createFx(beam, {
			reach: 180,
			contactSparks: false,
			seed: 10,
		});
		fx.update(time);
		fx.draw(frame);
		const thickness = (x: number) => {
			let n = 0;
			for (let y = -35; y < -12; y++)
				if (frame.color[(y - frame.oy) * frame.w + x]) n++;
			return n;
		};
		expect(thickness(170)).toBeGreaterThan(thickness(190));
		expect(thickness(193)).toBeLessThan(4);
	}
});
it("retains a visible impact flare when the beam actually reaches a target", () => {
	const count = (contactSparks: boolean) => {
		const frame = createFrame(250, 100, 0, -60),
			fx = createFx(beam, { reach: 180, contactSparks, seed: 10 });
		fx.update(0.45);
		fx.draw(frame);
		let n = 0;
		for (let x = 188; x < 208; x++)
			for (let y = -40; y < -8; y++)
				if (frame.color[(y - frame.oy) * frame.w + x]) n++;
		return n;
	};
	expect(count(true)).toBeGreaterThan(count(false) * 2);
});

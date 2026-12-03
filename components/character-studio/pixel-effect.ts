import { FIELD_FLOOR } from "./movement";
import { createFx, createFrame, clearFrame } from "./pixelfx/core/fx.js";
export function wrapFx(
	mod: Parameters<typeof createFx>[0],
	x: number,
	y: number,
	direction: number,
	options: Record<string, unknown>,
	lifetime: number,
	delay = 0,
	scale = 2,
	rate = 1,
	rotation = 0,
	pivot: [number, number] = [0, 0]
) {
	const fx = createFx(mod, { ...options });
	const extent = Number(options.reach ?? options.targetX ?? 0);
	const local = createFrame(
		Math.max(400, Math.ceil(extent + 190)),
		320,
		-130,
		-190
	);
	let age = -delay;
	return {
		kind: "normal" as const,
		x,
		groundY: FIELD_FLOOR,
		impactY: y - 48,
		aim(angle: number, anchor: [number, number] = [0, 0]) {
			rotation = angle;
			pivot = anchor;
		},
		configure(options: Record<string, unknown>) {
			Object.assign(fx.options, options);
		},
		follow(nextX: number, nextY: number, nextDirection: number) {
			x = nextX;
			y = nextY;
			direction = nextDirection;
		},
		update(dt: number) {
			const before = age;
			age += dt;
			if (age > 0) fx.update((age - Math.max(0, before)) * rate);
		},
		stop() {
			fx.stop();
		},
		done() {
			return age >= lifetime;
		},
		draw(frame: ReturnType<typeof createFrame>) {
			if (age < 0 || age >= lifetime) return;
			clearFrame(local);
			fx.draw(local);
			const fade = Math.min(1, (lifetime - age) / 0.12);
			const cs = Math.cos(rotation),
				sn = Math.sin(rotation);
			for (let row = 0; row < local.h; row++)
				for (let col = 0; col < local.w; col++) {
					const i = row * local.w + col,
						c = local.color[i],
						l = local.light[i];
					if (!c && !l) continue;
					const lx = col + local.ox - pivot[0],
						ly = row + local.oy - pivot[1];
					const xx = Math.round(
							x +
								direction *
									(pivot[0] + lx * cs - ly * sn) *
									scale
						),
						yy = Math.round(
							y + (pivot[1] + lx * sn + ly * cs) * scale
						);
					for (let dy = 0; dy < Math.ceil(scale); dy++)
						for (let dx = 0; dx < Math.ceil(scale); dx++) {
							const px = xx + direction * dx - frame.ox,
								py = yy + dy - frame.oy;
							if (
								px < 0 ||
								px >= frame.w ||
								py < 0 ||
								py >= frame.h
							)
								continue;
							const at = py * frame.w + px;
							if (c && ((px * 13 + py * 7) % 17) / 17 < fade)
								frame.color[at] = c;
							if (l) {
								const old = frame.light[at];
								frame.light[at] =
									(255 << 24) |
									Math.min(
										255,
										(old & 255) + (l & 255) * fade
									) |
									(Math.min(
										255,
										((old >>> 8) & 255) +
											((l >>> 8) & 255) * fade
									) <<
										8) |
									(Math.min(
										255,
										((old >>> 16) & 255) +
											((l >>> 16) & 255) * fade
									) <<
										16);
							}
						}
				}
		},
	};
}

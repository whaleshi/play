"use client";
import { useEffect, useRef } from "react";
import {
	createFx,
	createFrame,
	clearFrame,
	composite,
} from "../character-studio/pixelfx/core/fx.js";
import { hex } from "../character-studio/pixelfx/core/color.js";
import type { NativeEffect } from "./weather-renderer";
export function EntryTransition({
	effect,
	seed,
	onComplete,
}: {
	effect: NativeEffect;
	seed: number;
	onComplete: () => void;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const cover = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx) {
			onComplete();
			return;
		}
		const fx = createFx(effect, { seed, color: "#071218" }),
			frame = createFrame(320, 180),
			bytes = new Uint8ClampedArray(320 * 180 * 4),
			duration = effect.meta.duration;
		let raf = 0,
			last = 0,
			time = 0;
		const tick = (now: number) => {
			const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
			last = now;
			time += dt;
			fx.update(dt);
			clearFrame(frame);
			if (time < duration * 0.5) frame.color.fill(hex("#071218"));
			fx.draw(frame);
			composite(frame, bytes);
			ctx.putImageData(new ImageData(bytes, 320, 180), 0, 0);
			if (cover.current)
				cover.current.style.backgroundColor =
					time < duration * 0.5 ? "#071218" : "transparent";
			if (time >= duration) {
				onComplete();
				return;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [effect, seed, onComplete]);
	return (
		<div
			ref={cover}
			className="fixed inset-0 z-50"
			style={{ backgroundColor: "#071218" }}
			role="status"
			aria-label="正在进入游戏"
		>
			<canvas
				ref={canvas}
				width={320}
				height={180}
				className="h-full w-full [image-rendering:pixelated]"
			/>
			<span className="sr-only">正在进入游戏…</span>
		</div>
	);
}

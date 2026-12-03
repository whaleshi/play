"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { createLandingScene } from "./landing-scene";
export function HomePage() {
	const canvas = useRef<HTMLCanvasElement>(null),
		pointer = useRef({ x: 0, y: 0 });
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx) return;
		const draw = createLandingScene(),
			reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		let raf = 0,
			last = 0,
			time = 0;
		const tick = (now: number) => {
			const dt = last ? Math.min((now - last) / 1000, 0.06) : 0;
			last = now;
			time += dt;
			draw(ctx, time, reduced.matches ? 0 : dt, pointer.current);
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, []);
	return (
		<main
			className="relative isolate h-dvh min-h-80 overflow-hidden bg-[#060c1b]"
			onPointerMove={(event) => {
				const rect = event.currentTarget.getBoundingClientRect();
				pointer.current = {
					x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
					y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
				};
			}}
			onPointerLeave={() => {
				pointer.current = { x: 0, y: 0 };
			}}
		>
			<h1 className="sr-only">像素远征</h1>
			<canvas
				ref={canvas}
				width={640}
				height={360}
				aria-hidden="true"
				className="absolute inset-0 h-full w-full object-cover [image-rendering:pixelated]"
			/>
			<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#020813a6_100%)]" />
			<div className="absolute inset-x-0 top-[65%] flex justify-center">
				<Link
					href="/play"
					className="group relative border border-[#99c8c3] bg-[#0b202beF] px-12 py-4 text-xl font-semibold tracking-[.24em] text-[#e8ecda] shadow-[0_0_0_4px_#07121dd9,0_0_28px_#48a2b333,inset_0_0_20px_#76cbb00d] transition duration-300 hover:border-[#dddbaf] hover:bg-[#183a42] hover:shadow-[0_0_0_4px_#07121d,0_0_42px_#76d9c766] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#c4e5d7]"
				>
					<span
						aria-hidden="true"
						className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-[#dfd29a]"
					/>
					<span
						aria-hidden="true"
						className="absolute -right-1 -bottom-1 h-3 w-3 border-r-2 border-b-2 border-[#dfd29a]"
					/>
					加入游戏
				</Link>
			</div>
		</main>
	);
}

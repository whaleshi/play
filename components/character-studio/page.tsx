"use client";
import { SkillGuide } from "./skill-guide";
import Link from "next/link";
import { createEntryKey } from "../../lib/client/entry-key";
import { useRouter } from "next/navigation";
import { ENGINEER_MOVES, type EngineerAction } from "./engineer-moves";
import { MAGE_MOVES, type MageAction } from "./mage-moves";
import { SWORD_MOVES, type SwordAction } from "./sword-moves";
import type { GunWeapon } from "./pose";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	HEROES,
	HERO_ORDER,
	ACTIONS,
	type HeroClass,
	type Action,
} from "./catalog";
import { drawStudio } from "./draw";
import { MovementField } from "./movement-field";
import {
	MOVE_ANIMATION_RATE,
	ARCHER_ATTACK_RATE,
	gunnerAttackRate,
} from "./movement";
export function CharacterStudio() {
	const router = useRouter();
	const canvas = useRef<HTMLCanvasElement>(null),
		clock = useRef(0);
	const [selected, setSelected] = useState<HeroClass>("archer"),
		[action, setAction] = useState<Action>("attack"),
		[playing, setPlaying] = useState(true),
		[bones, setBones] = useState(false),
		[solo, setSolo] = useState(true),
		[yaw, setYaw] = useState(0),
		[speed, setSpeed] = useState(1),
		[time, setTime] = useState(0);
	const [gunWeapon, setGunWeapon] = useState<GunWeapon>("pistol");
	const [swordAction, setSwordAction] = useState<SwordAction>("slash");
	const [mageAction, setMageAction] = useState<MageAction>("missile");
	const [engineerAction, setEngineerAction] =
		useState<EngineerAction>("pulse");
	const hero = HEROES[selected];
	const cycleRole = useCallback(() => {
		setSelected(
			(current) =>
				HERO_ORDER[
					(HERO_ORDER.indexOf(current) + 1) % HERO_ORDER.length
				]
		);
	}, []);
	useEffect(() => {
		let frame = 0,
			last = 0;
		const tick = (now: number) => {
			const dt = last ? Math.min(0.05, (now - last) / 1000) * speed : 0;
			last = now;
			if (playing) {
				const rate =
					action === "walk" || action === "run"
						? MOVE_ANIMATION_RATE
						: action === "attack" && selected === "archer"
							? ARCHER_ATTACK_RATE
							: action === "attack" && selected === "swordsman"
								? 2.4 / SWORD_MOVES[swordAction].duration
								: action === "attack" && selected === "engineer"
									? 2.4 /
										ENGINEER_MOVES[engineerAction].duration
									: action === "attack" && selected === "mage"
										? 2.4 / MAGE_MOVES[mageAction].duration
										: action === "attack" &&
											  selected === "gunner"
											? gunnerAttackRate(gunWeapon)
											: 1;
				clock.current = (clock.current + dt * rate) % 2.4;
			}
			const ctx = canvas.current?.getContext("2d");
			if (ctx) {
				ctx.imageSmoothingEnabled = false;
				drawStudio(
					ctx,
					selected,
					action,
					clock.current,
					(yaw * Math.PI) / 180,
					bones,
					solo,
					gunWeapon,
					swordAction,
					mageAction,
					engineerAction
				);
			}
			setTime(clock.current);
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [
		selected,
		action,
		playing,
		bones,
		solo,
		yaw,
		speed,
		gunWeapon,
		swordAction,
		mageAction,
		engineerAction,
	]);
	const button =
		"rounded border border-[#42535b] px-4 py-2 text-sm transition hover:border-[#95b2b7] hover:bg-[#24363e]";
	return (
		<main className="min-h-screen bg-[#0e181f] px-5 py-8 text-[#e7e9de] sm:px-10">
			<div className="mx-auto max-w-7xl">
				<header className="mb-8 flex items-center justify-between gap-4">
					<div>
						<p className="mb-2 text-xs tracking-[.22em] text-[#91a6a8]">
							横版闯关 · 角色设定
						</p>
						<h1 className="text-3xl font-semibold tracking-wider">
							角色设计室
						</h1>
						<p className="mt-3 text-sm text-[#a6b7b8]">
							长剑、长弓、法术、枪火与科技，五种不同的战斗风格。
						</p>
					</div>
					<Link
						href={`/game?hero=${selected}`}
						onNavigate={(event) => {
							event.preventDefault();
							router.push(
								`/game?hero=${selected}&entry=${createEntryKey()}`
							);
						}}
						className="shrink-0 rounded border border-[#a1c6a3] bg-[#304c3e] px-5 py-3 text-sm font-semibold tracking-wider text-[#e8f2d8] transition hover:bg-[#42634d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a8d5b0]"
					>
						进入游戏 <span aria-hidden="true">→</span>
					</Link>
				</header>
				<MovementField
					role={selected}
					engineerAction={engineerAction}
					onEngineerActionChange={setEngineerAction}
					mageAction={mageAction}
					onMageActionChange={setMageAction}
					onCycleRole={cycleRole}
					swordAction={swordAction}
					onSwordActionChange={setSwordAction}
					gunWeapon={gunWeapon}
					onGunWeaponChange={setGunWeapon}
				/>
				<SkillGuide role={selected} onRoleChange={setSelected} />
				<div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
					<div>
						<section className="overflow-hidden rounded-lg border border-[#3b5058] bg-[#14232b]">
							<div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#31474f] px-5 py-3">
								<p className="text-sm text-[#c6d3d0]">
									{solo
										? `${hero.name} · ${hero.title}`
										: "五人造型对照"}
								</p>
								<div className="flex gap-1 rounded bg-[#0d1b23] p-1">
									{[
										[false, "五人对照"],
										[true, "单人检视"],
									].map(([value, label]) => (
										<button
											key={String(value)}
											onClick={() =>
												setSolo(value as boolean)
											}
											className={`rounded px-3 py-1 text-xs ${solo === value ? "bg-[#39545b] text-white" : "text-[#94a9ae]"}`}
										>
											{label}
										</button>
									))}
								</div>
							</div>
							<canvas
								ref={canvas}
								width={480}
								height={228}
								aria-label="弓箭手、法师、枪手、武器大师与工程师的骨架角色造型展示"
								className="block w-full [image-rendering:pixelated]"
								onClick={(e) => {
									if (solo) return;
									const r =
										e.currentTarget.getBoundingClientRect();
									setSelected(
										HERO_ORDER[
											Math.min(
												2,
												Math.floor(
													((e.clientX - r.left) /
														r.width) *
														3
												)
											)
										]
									);
								}}
							/>
							<div className="grid grid-cols-2 sm:grid-cols-5 border-t border-[#31474f]">
								{HERO_ORDER.map((role, i) => (
									<button
										key={role}
										onClick={() => setSelected(role)}
										aria-pressed={selected === role}
										aria-label={`选择${HEROES[role].title}`}
										className={`border-r border-[#31474f] px-3 py-4 text-left last:border-r-0 ${selected === role ? "bg-[#263d44]" : "bg-[#172a32] hover:bg-[#21353d]"}`}
									>
										<span className="text-[10px] text-[#8da3a7]">
											0{i + 1} / {HEROES[role].tag}
										</span>
										<span
											className="mt-1 block text-base font-semibold"
											style={{
												color: HEROES[role].color,
											}}
										>
											{HEROES[role].name}
											<span className="ml-2 text-xs font-normal text-[#b6c4c4]">
												{HEROES[role].title}
											</span>
										</span>
									</button>
								))}
							</div>
						</section>
						<section className="mt-4 rounded-lg border border-[#31474f] bg-[#14232b] p-5">
							<div className="mb-5 flex flex-wrap gap-2">
								{(Object.keys(ACTIONS) as Action[]).map(
									(key) => (
										<button
											key={key}
											className={`${button} ${action === key ? "border-[#b6c69c] bg-[#31473e] text-[#e3ebd2]" : ""}`}
											onClick={() => {
												setAction(key);
												clock.current = 0;
												setTime(0);
												setPlaying(true);
											}}
											aria-pressed={action === key}
										>
											{ACTIONS[key]}
										</button>
									)
								)}
								<button
									className={`${button} ml-auto`}
									onClick={() => setPlaying(!playing)}
								>
									{playing ? "暂停" : "播放"}
								</button>
								<button
									className={button}
									onClick={() => {
										setPlaying(false);
										clock.current = Math.min(
											2.399,
											clock.current + 1 / 12
										);
										setTime(clock.current);
									}}
								>
									逐帧
								</button>
							</div>
							<div className="grid gap-5 sm:grid-cols-2">
								<label className="text-xs text-[#a6b9bc]">
									动作时间 {time.toFixed(2)} s
									<input
										aria-label="角色动作时间"
										type="range"
										min={0}
										max={2.399}
										step={1 / 120}
										value={time}
										onChange={(e) => {
											setPlaying(false);
											clock.current = Number(
												e.target.value
											);
											setTime(clock.current);
										}}
										className="mt-3 block w-full accent-[#b0c99a]"
									/>
								</label>
								<label className="text-xs text-[#a6b9bc]">
									角色转向 {yaw}°
									<input
										aria-label="角色转向"
										type="range"
										min={-180}
										max={180}
										step={5}
										value={yaw}
										onChange={(e) =>
											setYaw(Number(e.target.value))
										}
										className="mt-3 block w-full accent-[#b0c99a]"
									/>
								</label>
							</div>
							<div className="mt-5 flex flex-wrap items-center gap-5 text-sm">
								<label className="flex items-center gap-2">
									<input
										type="checkbox"
										checked={bones}
										onChange={(e) =>
											setBones(e.target.checked)
										}
									/>
									显示骨架
								</label>
								<button
									className="text-xs text-[#9eb4b7] underline underline-offset-4"
									onClick={() => setYaw(0)}
								>
									重置朝向
								</button>
								<label className="ml-auto flex items-center gap-2 text-xs text-[#a6b9bc]">
									动作速度
									<select
										aria-label="动作速度"
										value={speed}
										onChange={(e) =>
											setSpeed(Number(e.target.value))
										}
										className="rounded border border-[#42535b] bg-[#0d1b23] p-2"
									>
										<option value={0.25}>¼ 速</option>
										<option value={0.5}>½ 速</option>
										<option value={1}>正常</option>
									</select>
								</label>
							</div>
						</section>
					</div>
					<aside className="rounded-lg border border-[#3b5058] bg-[#172830] p-6">
						<p className="text-xs tracking-[.2em] text-[#8ea5aa]">
							CHARACTER / 0{HERO_ORDER.indexOf(selected) + 1}
						</p>
						<h2
							className="mt-4 text-3xl font-semibold"
							style={{ color: hero.color }}
						>
							{hero.name}
						</h2>
						<p className="mt-2 text-sm text-[#c0cecb]">
							{hero.title} · {hero.tag}
						</p>
						<div className="my-6 flex gap-2" aria-label="角色配色">
							{hero.palette.map((color) => (
								<span
									key={color}
									className="h-7 w-7 rounded-sm border border-white/10"
									style={{ backgroundColor: color }}
									title={color}
								/>
							))}
						</div>
						<p className="text-sm leading-7 text-[#b5c4c3]">
							{hero.description}
						</p>
						<dl className="mt-6 space-y-5 border-t border-[#354a51] pt-6 text-sm">
							<div>
								<dt className="mb-2 text-xs text-[#7e989f]">
									武器与装备
								</dt>
								<dd className="leading-6">{hero.weapon}</dd>
							</div>
							<div>
								<dt className="mb-2 text-xs text-[#7e989f]">
									轮廓识别
								</dt>
								<dd className="leading-6">{hero.silhouette}</dd>
							</div>
							<div>
								<dt className="mb-2 text-xs text-[#7e989f]">
									{selected === "swordsman" ||
									selected === "mage" ||
									selected === "engineer"
										? "技能组合"
										: "后续招式方向"}
								</dt>
								<dd className="leading-6">{hero.future}</dd>
							</div>
						</dl>
						<div className="mt-6 border-t border-[#354a51] pt-5">
							<p className="mb-3 text-xs text-[#7e989f]">
								PIXELFX 特效参考
							</p>
							{hero.fx.map((id) => (
								<a
									key={id}
									href={`https://patch-gg.github.io/pixelfx/`}
									target="_blank"
									rel="noreferrer"
									className="mb-2 block text-xs break-all text-[#a5bfc3] underline decoration-[#3d5962] underline-offset-4"
								>
									{id}
								</a>
							))}
						</div>
					</aside>
				</div>
			</div>
		</main>
	);
}

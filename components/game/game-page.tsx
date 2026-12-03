"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
	HEROES,
	HERO_ORDER,
	type HeroClass,
} from "../character-studio/catalog";
import { MovementField } from "../character-studio/movement-field";
import {
	SWORD_MOVES,
	SWORD_ACTIONS,
	type SwordAction,
} from "../character-studio/sword-moves";
import {
	MAGE_MOVES,
	MAGE_ACTIONS,
	type MageAction,
} from "../character-studio/mage-moves";
import {
	ENGINEER_MOVES,
	ENGINEER_ACTIONS,
	type EngineerAction,
} from "../character-studio/engineer-moves";
import type { GunWeapon } from "../character-studio/pose";
import { loadEntry, rememberEntry, type GameEntry } from "./load-entry";
import { WEATHER } from "./scene-selection";
import { EntryTransition } from "./entry-transition";
export function GamePage({ initialHero }: { initialHero: HeroClass }) {
	const [role, setRole] = useState(initialHero),
		[sword, setSword] = useState<SwordAction>("slash"),
		[mage, setMage] = useState<MageAction>("missile"),
		[engineer, setEngineer] = useState<EngineerAction>("pulse"),
		[gun, setGun] = useState<GunWeapon>("pistol");
	const [entry, setEntry] = useState<GameEntry | null>(null),
		[visit, setVisit] = useState(0),
		[ready, setReady] = useState(false),
		[error, setError] = useState(false);
	useEffect(() => {
		let active = true;
		loadEntry()
			.then((next) => {
				if (active) {
					rememberEntry(next);
					setEntry(next);
				}
			})
			.catch(() => {
				if (active) setError(true);
			});
		return () => {
			active = false;
		};
	}, [visit]);
	const finish = useCallback(() => setReady(true), []);
	const cycle = useCallback(
		() =>
			setRole(
				(current) =>
					HERO_ORDER[
						(HERO_ORDER.indexOf(current) + 1) % HERO_ORDER.length
					]
			),
		[]
	);
	const reenter = () => {
		setReady(false);
		setEntry(null);
		setError(false);
		setVisit((v) => v + 1);
	};
	const hints =
		role === "swordsman"
			? [
					...SWORD_ACTIONS.map((a) => SWORD_MOVES[a]),
					{ key: "H", label: "剑御" },
					{ key: "R", label: "狂怒" },
				]
			: role === "mage"
				? MAGE_ACTIONS.map((a) => MAGE_MOVES[a])
				: role === "engineer"
					? ENGINEER_ACTIONS.map((a) => ENGINEER_MOVES[a])
					: role === "gunner"
						? [
								{ key: "J", label: "手枪" },
								{ key: "K", label: "火箭炮" },
								{ key: "L", label: "加特林" },
								{ key: "U", label: "追踪导弹" },
							]
						: [
								{ key: "J", label: "射箭" },
								{ key: "1–4", label: "切换箭矢" },
							];
	return (
		<main className="flex h-dvh flex-col overflow-hidden bg-[#071218] text-[#dae9e4]">
			<header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#29434a] bg-[#0b1b23] px-5 py-3 sm:px-8">
				<div className="flex items-center gap-4">
					<Link
						href="/character-studio"
						className="text-xs text-[#8fa9ae] hover:text-white"
					>
						← 设计室
					</Link>
					<div>
						<h1 className="text-sm font-semibold tracking-[.18em]">
							像素远征
						</h1>
						<p className="mt-1 text-[11px] text-[#819da4]">
							初始之境
							{entry ? ` / ${WEATHER[entry.weather]}` : ""}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-4">
					<span className="text-xs text-[#a0c9ca]">
						{HEROES[role].name} · {HEROES[role].title}
					</span>
					<button
						type="button"
						onClick={reenter}
						disabled={!ready && !error}
						className="rounded border border-[#426873] px-3 py-2 text-xs text-[#a8d5d7] hover:bg-[#19343e] disabled:opacity-40"
					>
						重新进入
					</button>
				</div>
			</header>
			<div className="relative min-h-0 flex-1">
				{entry ? (
					<MovementField
						presentation="game"
						world={entry.world}
						interactive={ready}
						role={role}
						onCycleRole={cycle}
						swordAction={sword}
						onSwordActionChange={setSword}
						mageAction={mage}
						onMageActionChange={setMage}
						engineerAction={engineer}
						onEngineerActionChange={setEngineer}
						gunWeapon={gun}
						onGunWeaponChange={setGun}
					/>
				) : error ? (
					<p
						role="alert"
						className="flex h-full items-center justify-center text-sm text-[#a3bbc1]"
					>
						场景加载失败，请重新进入
					</p>
				) : null}
			</div>
			<footer className="shrink-0 border-t border-[#29434a] bg-[#0b1b23] px-4 py-3 sm:px-8">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap gap-2" aria-label="游戏角色">
						{HERO_ORDER.map((hero) => (
							<button
								type="button"
								key={hero}
								onClick={() => setRole(hero)}
								disabled={!ready}
								aria-pressed={role === hero}
								className={`rounded border px-3 py-1.5 text-xs disabled:opacity-40 ${role === hero ? "border-[#87b7bd] bg-[#1e3d46] text-[#d9f5ed]" : "border-[#29434a] text-[#7c9ca4] hover:text-[#cde8e5]"}`}
							>
								{HEROES[hero].title}
							</button>
						))}
					</div>
					<p className="text-[11px] text-[#829da4]">
						A D 移动 · Shift 跑步 · 空格二段跳 · Tab 换角色
					</p>
				</div>
				<div
					className="mt-3 flex flex-wrap gap-x-4 gap-y-2"
					aria-label="当前角色技能"
				>
					{hints.map((hint) => (
						<span
							key={hint.key}
							className="text-[11px] text-[#a7bfc3]"
						>
							<kbd className="mr-1.5 rounded border border-[#36535e] bg-[#142c36] px-1.5 py-0.5 text-[#c6e5df]">
								{hint.key}
							</kbd>
							{hint.label}
						</span>
					))}
				</div>
			</footer>
			{!entry && !error && (
				<div
					role="status"
					aria-label="正在进入游戏"
					className="fixed inset-0 z-50"
					style={{ backgroundColor: "#071218" }}
				/>
			)}
			{entry && !ready && (
				<EntryTransition
					effect={entry.transitionEffect}
					seed={entry.seed}
					onComplete={finish}
				/>
			)}
		</main>
	);
}

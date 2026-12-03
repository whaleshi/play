"use client";
import { memo, useEffect, useState, type RefObject } from "react";
import { HEROES, type HeroClass } from "./catalog";
import { ARROW_TYPES, type ArrowKind } from "./arrow-types";
import {
	HERO_SKILLS,
	skillState,
	skillTiming,
	type SkillRuntime,
	type SkillDefinition,
} from "./skill-catalog";
import { SKILL_ART, RARITIES } from "./skill-art";
import { SkillIcon } from "./skill-icons";
import { portraitFor } from "./field-hud";
function timeLabel(time: number) {
	return (Math.ceil(time * 10) / 10).toFixed(1);
}
const Portrait = memo(function Portrait({ role }: { role: HeroClass }) {
	const portrait = portraitFor(role),
		scale = role === "mage" ? 2.7 : 3.3;
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 48 48"
			shapeRendering="crispEdges"
			className="h-full w-full"
		>
			{Array.from({ length: portrait.n }, (_, i) => {
				const c = portrait.color[i];
				return (
					<rect
						key={i}
						x={Math.round(
							24 + (portrait.xs[i] - portrait.cx) * scale
						)}
						y={Math.round(
							24 + (portrait.ys[i] - portrait.cy) * scale
						)}
						width={Math.ceil(scale)}
						height={Math.ceil(scale)}
						fill={`rgb(${c & 255},${(c >>> 8) & 255},${(c >>> 16) & 255})`}
					/>
				);
			})}
		</svg>
	);
});
export const FieldOverlay = memo(function FieldOverlay({
	role,
	arrow,
	runtime,
	interactive,
	onSkill,
	onGuardEnd,
}: {
	role: HeroClass;
	arrow: ArrowKind;
	runtime: RefObject<SkillRuntime>;
	interactive: boolean;
	onSkill: (skill: SkillDefinition) => void;
	onGuardEnd: () => void;
}) {
	const [snapshot, setSnapshot] = useState<SkillRuntime>(() => ({
		...runtime.current,
		techCooldowns: { ...runtime.current.techCooldowns },
	}));
	useEffect(() => {
		const timer = window.setInterval(
			() =>
				setSnapshot({
					...runtime.current,
					techCooldowns: { ...runtime.current.techCooldowns },
				}),
			50
		);
		return () => window.clearInterval(timer);
	}, [runtime]);
	const accent = HEROES[role].color;
	const weapon =
		role === "archer"
			? ARROW_TYPES[arrow].label
			: role === "mage"
				? "奥术"
				: role === "engineer"
					? "脉冲腕炮"
					: role === "swordsman"
						? "长剑"
						: {
								pistol: "手枪",
								launcher: "火箭炮",
								gatling: "加特林",
								homing: "迫击炮",
							}[
								snapshot.attackTime >= 0
									? snapshot.attackWeapon
									: "pistol"
							];
	return (
		<div
			className="pointer-events-none absolute inset-0 z-10 select-none"
			aria-label="战斗界面"
		>
			<div className="absolute bottom-3 left-3 flex items-end gap-3 sm:bottom-5 sm:left-5">
				<div
					className="relative border-2 bg-[#10232ee8] shadow-[0_3px_0_#050e19]"
					style={{ borderColor: accent }}
				>
					<div className="h-16 w-16 overflow-hidden sm:h-20 sm:w-20">
						<Portrait role={role} />
					</div>
					<p className="border-t border-white/15 bg-[#081724] py-1 text-center text-xs font-semibold tracking-wider text-[#e7eedf]">
						{HEROES[role].name}
					</p>
					<div
						className="absolute -top-5 left-10 whitespace-nowrap border bg-[#0b2030] px-2 py-1 text-[11px] font-medium shadow-lg"
						style={{ borderColor: accent, color: accent }}
					>
						{weapon}
					</div>
				</div>
				<kbd className="hidden border border-[#49606f] bg-[#0a1b27e8] px-2.5 py-1.5 text-[11px] text-[#b6cbd1] sm:block">
					Tab 切换角色
				</kbd>
			</div>
			<div
				className="pointer-events-auto absolute right-3 bottom-3 grid grid-cols-4 gap-1.5 sm:right-5 sm:bottom-5 sm:flex sm:gap-2"
				aria-label="快捷技能栏"
			>
				{HERO_SKILLS[role].map((skill) => {
					const state = skillState(role, skill, snapshot),
						selected =
							skill.mode === "switch" && skill.id === arrow;
					const icon =
						role === "archer" &&
						skill.id === "shot" &&
						arrow !== "normal"
							? HERO_SKILLS.archer.find((s) => s.id === arrow)!
							: skill;
					return (
						<div key={skill.id} className="group">
							{state.effect > 0 && (
								<div className="absolute -top-6 right-0 whitespace-nowrap border border-[#b95167] bg-[#321422] px-2 py-0.5 text-[10px] text-[#ffb1c4]">
									狂怒 {timeLabel(state.effect)}s
								</div>
							)}
							<button
								type="button"
								disabled={
									!interactive ||
									state.remaining > 0 ||
									state.blocked
								}
								aria-label={`${skill.key} ${skill.label}，${state.remaining > 0 ? `剩余 ${timeLabel(state.remaining)} 秒` : state.blocked ? "防御中" : selected ? "已选择" : "就绪"}`}
								aria-pressed={selected || state.active}
								onPointerDown={(event) => {
									if (skill.mode === "hold") {
										event.currentTarget.setPointerCapture(
											event.pointerId
										);
										onSkill(skill);
									}
								}}
								onPointerUp={() => {
									if (skill.mode === "hold") onGuardEnd();
								}}
								onPointerCancel={onGuardEnd}
								onLostPointerCapture={() => {
									if (skill.mode === "hold") onGuardEnd();
								}}
								onClick={() => {
									if (skill.mode !== "hold") onSkill(skill);
								}}
								className="relative flex w-12 flex-col overflow-hidden border-2 bg-[#102330ef] shadow-[0_3px_0_#050e19] transition-colors hover:bg-[#23404f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d5f3e4] sm:w-16"
								style={{
									borderColor:
										state.active || selected
											? skill.color
											: RARITIES[
													SKILL_ART[icon.id].rarity
												].edge,
								}}
							>
								<div className="relative h-12 w-full sm:h-16">
									<SkillIcon
										skill={icon}
										className="h-full w-full"
									/>
									{state.remaining > 0 && (
										<>
											<div
												className="absolute inset-x-0 top-0 bg-[#030b19bd]"
												style={{
													height: `${100 * Math.min(1, state.remaining / (state.total || 1))}%`,
												}}
											/>
											<span className="absolute inset-0 flex items-center justify-center font-mono text-lg font-bold text-[#fff5d5] [text-shadow:0_2px_3px_#000,1px_0_2px_#000] sm:text-xl">
												{timeLabel(state.remaining)}
											</span>
										</>
									)}
									{state.blocked && state.remaining === 0 && (
										<span className="absolute inset-0 flex items-center justify-center bg-[#030b19bd] text-[10px] text-[#c0d0d6]">
											防御中
										</span>
									)}
									<kbd className="absolute top-0 left-0 min-w-4 border-r border-b border-white/15 bg-[#07131ee8] px-1 text-center font-mono text-[10px] leading-4 text-[#e7f1ed]">
										{skill.key}
									</kbd>
									{selected && (
										<span className="absolute top-1 right-1 h-1.5 w-1.5 bg-[#e8f5b9]" />
									)}
								</div>
								<span className="w-full border-t border-white/10 bg-[#081724] px-0.5 py-1 text-center text-[10px] leading-3 text-[#ccdbde] sm:text-[11px]">
									{skill.short}
								</span>
							</button>
							<div
								role="tooltip"
								className="pointer-events-none absolute right-0 bottom-full mb-3 hidden w-60 border border-[#506e7e] bg-[#081722f5] p-3 text-left shadow-xl group-hover:block group-focus-within:block"
							>
								<p
									className="mb-2 text-sm font-semibold"
									style={{ color: skill.color }}
								>
									{skill.key} · {skill.label}
								</p>
								<p className="text-xs leading-5 text-[#b7cbd1]">
									{skill.description}
								</p>
								<p className="mt-2 text-[11px] text-[#dfc79d]">
									{skillTiming(skill)}
								</p>
								{skill.effect && (
									<p className="mt-1 text-[11px] text-[#82acb9]">
										{skill.effect}
									</p>
								)}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
});

"use client";
import { memo, useState } from "react";
import { HEROES, HERO_ORDER, type HeroClass } from "./catalog";
import { HERO_SKILLS } from "./skill-catalog";
import { SkillCard } from "./skill-card";
import { RARITIES, SKILL_ART, type SkillRarity } from "./skill-art";
export const SkillGuide = memo(function SkillGuide({
	role,
	onRoleChange,
}: {
	role: HeroClass;
	onRoleChange: (role: HeroClass) => void;
}) {
	const [rarity, setRarity] = useState<"all" | SkillRarity>("all");
	const skills = HERO_SKILLS[role].filter(
		(skill) => rarity === "all" || SKILL_ART[skill.id].rarity === rarity
	);
	return (
		<section
			className="mb-8 border border-[#344b59] bg-[#0b1721] px-5 py-6 sm:px-7"
			aria-label={`${HEROES[role].title}技能图鉴`}
		>
			<div className="mb-6 flex flex-wrap items-end justify-between gap-4">
				<div>
					<p className="mb-2 text-[10px] tracking-[.28em] text-[#7896a6]">
						SKILL COLLECTION / 技能收藏
					</p>
					<h2 className="text-xl font-semibold tracking-wide text-[#e8e2d2]">
						{HEROES[role].title} · 技能卡片
					</h2>
					<p className="mt-2 text-xs text-[#829ba8]">
						每一招，都是一张独有的像素技能卡。
					</p>
				</div>
				<div
					className="flex gap-1 border border-[#304553] bg-[#08131c] p-1"
					aria-label="卡片稀有度"
				>
					{(["all", "R", "SR", "SSR"] as const).map((r) => (
						<button
							key={r}
							type="button"
							onClick={() => setRarity(r)}
							aria-pressed={rarity === r}
							className={`px-3 py-1.5 text-xs transition ${rarity === r ? "bg-[#283a48]" : "hover:bg-[#182833]"}`}
							style={{
								color:
									r === "all" ? "#cbd9dc" : RARITIES[r].color,
							}}
						>
							{r === "all" ? "全部" : r}
						</button>
					))}
				</div>
			</div>
			<div
				className="mb-6 flex flex-wrap gap-2 border-b border-[#263b48] pb-5"
				aria-label="卡片角色分类"
			>
				{HERO_ORDER.map((hero) => (
					<button
						key={hero}
						type="button"
						onClick={() => {
							onRoleChange(hero);
							setRarity("all");
						}}
						aria-pressed={hero === role}
						className="border px-3 py-2 text-xs transition hover:bg-[#20323e]"
						style={{
							borderColor:
								hero === role ? HEROES[hero].color : "#2a404e",
							color:
								hero === role ? HEROES[hero].color : "#829ba8",
							backgroundColor:
								hero === role ? "#1a2a34" : undefined,
						}}
					>
						{HEROES[hero].title}
						<span className="ml-2 font-mono opacity-50">
							{HERO_SKILLS[hero].length
								.toString()
								.padStart(2, "0")}
						</span>
					</button>
				))}
			</div>
			{skills.length ? (
				<div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{skills.map((skill) => (
						<SkillCard key={skill.id} skill={skill} role={role} />
					))}
				</div>
			) : (
				<p className="py-12 text-center text-sm text-[#829ba8]">
					这个角色暂无此稀有度的技能卡。
				</p>
			)}
			<p className="mt-6 text-[11px] leading-5 text-[#728996]">
				无独立冷却的技能需等当前动作结束后再次释放。箭种即时切换，按 J
				发射。
			</p>
		</section>
	);
});

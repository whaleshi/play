import { HEROES, type HeroClass } from "./catalog";
import type { SkillDefinition } from "./skill-catalog";
import {
	RARITIES,
	SKILL_ART,
	CLASS_SIGILS,
	skillArtUrl,
	skillCardId,
} from "./skill-art";
export function SkillCard({
	skill,
	role,
}: {
	skill: SkillDefinition;
	role: HeroClass;
}) {
	const art = SKILL_ART[skill.id],
		rarity = RARITIES[art.rarity];
	return (
		<article
			className="group relative isolate flex h-full flex-col border bg-[#0b1720] p-1 shadow-[0_6px_0_#050a10,0_12px_24px_#0005] transition duration-200 hover:-translate-y-1"
			style={{ borderColor: rarity.edge }}
			data-card-id={skillCardId(role, skill.id)}
			aria-label={`${art.rarity} ${skill.label}技能卡`}
		>
			<div
				className="pointer-events-none absolute inset-1 z-10 border"
				style={{ borderColor: `${rarity.color}35` }}
			/>
			<span
				className="pointer-events-none absolute -top-px -left-px z-20 h-3 w-3 border-t-2 border-l-2"
				style={{ borderColor: rarity.color }}
			/>
			<span
				className="pointer-events-none absolute -right-px -bottom-px z-20 h-3 w-3 border-r-2 border-b-2"
				style={{ borderColor: rarity.color }}
			/>
			<div className="relative aspect-square overflow-hidden bg-[#08131d]">
				<div
					role="img"
					aria-label={`${skill.label}像素插画`}
					className="absolute inset-0 bg-cover bg-center [image-rendering:pixelated] transition duration-300 group-hover:scale-[1.04]"
					style={{
						backgroundImage: `url("${skillArtUrl(skill.id)}")`,
					}}
				/>
				<div className="absolute inset-0 bg-gradient-to-t from-[#0b1720] via-transparent to-black/25" />
				<div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
					<span
						className="border bg-[#09141fe8] px-2 py-1 font-mono text-sm font-bold italic tracking-[.12em]"
						style={{
							color: rarity.color,
							borderColor: rarity.edge,
						}}
					>
						{art.rarity}
					</span>
					<span className="border border-white/20 bg-[#07111dcc] px-2 py-1 text-[10px] tracking-wider text-[#cedbdc]">
						{art.theme}
					</span>
				</div>
				<div className="absolute right-3 bottom-4 left-3 flex items-end justify-between">
					<span
						className="text-xs tracking-[.25em]"
						style={{ color: rarity.color }}
					>
						{"◆".repeat(rarity.stars)}
					</span>
					<span
						className="flex h-8 w-8 rotate-45 items-center justify-center border bg-[#0a1725cc]"
						style={{
							borderColor: `${rarity.color}80`,
							color: rarity.color,
						}}
					>
						<span className="-rotate-45 text-xs">
							{CLASS_SIGILS[role]}
						</span>
					</span>
				</div>
			</div>
			<div
				className="relative flex flex-1 flex-col px-4 pb-4"
				style={{
					background: `linear-gradient(165deg,${rarity.surface},#0b1720 65%)`,
				}}
			>
				<p className="pt-1 text-[10px] tracking-[.2em] text-[#899fa9]">
					{HEROES[role].title} · {rarity.label}技能
				</p>
				<div className="mt-2 flex items-start justify-between gap-2">
					<h3
						className="text-base font-semibold leading-6 tracking-wide"
						style={{ color: rarity.color }}
					>
						{skill.label}
					</h3>
					<kbd className="mt-0.5 shrink-0 border border-[#50606b] bg-[#101f2b] px-1.5 font-mono text-[11px] leading-5 text-[#b9c9d0]">
						{skill.key}
					</kbd>
				</div>
				<div
					className="my-3 h-px w-full"
					style={{
						background: `linear-gradient(90deg,${rarity.edge},transparent)`,
					}}
				/>
				<p className="flex-1 text-xs leading-6 text-[#b2c2cb]">
					{skill.description}
				</p>
				<dl className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[11px]">
					<div>
						<dt className="mb-1 text-[#728b98]">
							{skill.mode === "switch" ? "切换" : "冷却"}
						</dt>
						<dd className="font-mono text-[#e1d9bf]">
							{skill.mode === "switch"
								? "即时"
								: skill.cooldown
									? `${skill.cooldown.toFixed(1)} s`
									: "无独立冷却"}
						</dd>
					</div>
					<div>
						<dt className="mb-1 text-[#728b98]">
							{skill.mode === "hold"
								? "施放方式"
								: skill.mode === "switch"
									? "射击间隔"
									: "动作时间"}
						</dt>
						<dd className="font-mono text-[#e1d9bf]">
							{skill.mode === "hold"
								? "按住维持"
								: `${(skill.mode === "switch" ? 0.5 : skill.duration).toFixed(2).replace(/0$/, "")} s`}
						</dd>
					</div>
				</dl>
				{skill.effect && (
					<p
						className="mt-3 border-l-2 pl-2 text-[10px] leading-5"
						style={{
							borderColor: rarity.edge,
							color: rarity.color,
						}}
					>
						{skill.effect}
					</p>
				)}
			</div>
			<div className="flex items-center justify-between border-t border-white/10 bg-[#08121b] px-4 py-2 text-[9px] tracking-[.15em] text-[#657f8f]">
				<span>PIXEL ODYSSEY</span>
				<span>SKILL · {skill.id.toUpperCase()}</span>
			</div>
		</article>
	);
}

import type { SkillDefinition } from "./skill-catalog";
import { skillArtUrl } from "./skill-art";
/** The battle thumbnail and collectible card use the exact same pixel illustration. */
export function SkillIcon({
	skill,
	className = "",
}: {
	skill: SkillDefinition;
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			data-skill-art={skill.id}
			className={`block overflow-hidden bg-[#07151e] bg-cover bg-center [image-rendering:pixelated] ${className}`}
			style={{ backgroundImage: `url("${skillArtUrl(skill.id)}")` }}
		/>
	);
}

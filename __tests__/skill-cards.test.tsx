import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SkillCard } from "../components/character-studio/skill-card";
import { HERO_ORDER } from "../components/character-studio/catalog";
import { HERO_SKILLS } from "../components/character-studio/skill-catalog";
import {
	SKILL_ART,
	RARITIES,
	skillArtUrl,
} from "../components/character-studio/skill-art";
it("each of the 29 collectible skill cards has its own illustration and a valid rarity", () => {
	const paths = new Set<string>();
	for (const role of HERO_ORDER)
		for (const skill of HERO_SKILLS[role]) {
			expect(SKILL_ART[skill.id]).toBeDefined();
			expect(RARITIES[SKILL_ART[skill.id].rarity].stars).toBeGreaterThan(
				0
			);
			expect(paths.has(skillArtUrl(skill.id))).toBe(false);
			paths.add(skillArtUrl(skill.id));
		}
	expect(paths.size).toBe(29);
});
it("card fronts show real descriptions, cooldowns, cast times and effects without claiming ownership or draw odds", () => {
	for (const role of HERO_ORDER)
		for (const skill of HERO_SKILLS[role]) {
			const card = renderToStaticMarkup(
				<SkillCard role={role} skill={skill} />
			);
			expect(card).toContain(skill.label);
			expect(card).toContain(skill.description);
			expect(card).toContain(skillArtUrl(skill.id));
			expect(card).toContain(SKILL_ART[skill.id].rarity);
			if (skill.cooldown)
				expect(card).toContain(`${skill.cooldown.toFixed(1)} s`);
			if (skill.effect) expect(card).toContain(skill.effect);
			expect(card).not.toContain("已拥有");
			expect(card).not.toContain("中奖概率");
		}
});

it("all card illustration URLs resolve to real pixel artwork in the workspace", async () => {
	const { existsSync, readFileSync } = await import("node:fs");
	const { join } = await import("node:path");
	const hashes = new Set<string>();
	for (const id of Object.keys(SKILL_ART)) {
		const file = join(process.cwd(), "public", skillArtUrl(id));
		expect(existsSync(file), id).toBe(true);
		const data = readFileSync(file);
		expect(data.length, id).toBeGreaterThan(1000);
		expect(data.subarray(0, 4).toString()).toBe("RIFF");
		const { createHash } = await import("node:crypto");
		const hash = createHash("sha256").update(data).digest("hex");
		expect(hashes.has(hash), id).toBe(false);
		hashes.add(hash);
	}
});

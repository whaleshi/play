import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EntryTransition } from "../components/game/entry-transition";
import { GamePage } from "../components/game/game-page";
import * as dissolve from "../components/character-studio/pixelfx/fx/transitions/pixel-dissolve.js";
it("covers the scene before assets have loaded and before the first canvas animation frame", () => {
	for (const markup of [
		renderToStaticMarkup(<GamePage initialHero="archer" />),
		renderToStaticMarkup(
			<EntryTransition effect={dissolve} seed={1} onComplete={() => {}} />
		),
	]) {
		const root = document.createElement("div");
		root.innerHTML = markup;
		const cover = root.querySelector<HTMLElement>(
			'[aria-label="正在进入游戏"]'
		);
		expect(cover).not.toBeNull();
		expect(cover?.style.backgroundColor).toBe("rgb(7, 18, 24)");
		expect(cover?.classList.contains("fixed")).toBe(true);
		expect(markup).not.toContain("正在准备场景");
	}
});

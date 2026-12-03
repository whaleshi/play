import { expect, it, vi, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BattleScene } from "../components/play/battle-scene";
import { loadScene } from "../components/game/load-entry";
import type { RoomSnapshot } from "../lib/duel/protocol";
vi.mock("../components/game/load-entry", () => ({ loadScene: vi.fn() }));
vi.mock("../components/play/arena-canvas", () => ({
	ArenaCanvas: () => <div>arena</div>,
}));
vi.mock("../components/game/entry-transition", () => ({
	EntryTransition: ({ onComplete }: { onComplete: () => void }) => (
		<button onClick={onComplete}>完成过渡</button>
	),
}));
const room = {
	code: "ABC123",
	round: 1,
	weather: "aurora",
	transition: "iris",
	seed: 25,
} as RoomSnapshot;
const entry = {
	...room,
	world: { update: vi.fn(), drawBack: vi.fn(), drawFront: vi.fn() },
	transitionEffect: {},
} as Awaited<ReturnType<typeof loadScene>>;
let root: Root;
async function mount(ready: (round: number) => void) {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	const div = document.createElement("div");
	document.body.append(div);
	root = createRoot(div);
	await act(async () => {
		root.render(
			<BattleScene
				room={room}
				snapshot={{ current: room }}
				onReady={ready}
			/>
		);
	});
}
afterEach(async () => {
	await act(async () => root?.unmount());
	document.body.innerHTML = "";
	vi.unstubAllGlobals();
	vi.resetAllMocks();
});
it("covers pending assets and acknowledges the server round only after its chosen transition completes", async () => {
	let resolve!: (value: typeof entry) => void;
	vi.mocked(loadScene).mockReturnValue(
		new Promise((r) => {
			resolve = r;
		})
	);
	const ready = vi.fn();
	await mount(ready);
	expect(document.querySelector('[role="status"]')).toHaveStyle({
		backgroundColor: "#071218",
	});
	expect(ready).not.toHaveBeenCalled();
	expect(loadScene).toHaveBeenCalledWith({
		weather: "aurora",
		transition: "iris",
		seed: 25,
	});
	await act(async () => {
		resolve(entry);
	});
	await act(async () => {
		document.querySelector("button")!.click();
	});
	expect(ready).toHaveBeenCalledWith(1);
});
it("keeps a failed scene covered and supports retry", async () => {
	vi.mocked(loadScene)
		.mockRejectedValueOnce(Error("network"))
		.mockResolvedValue(entry);
	const ready = vi.fn();
	await mount(ready);
	expect(document.querySelector("button")?.textContent).toBe("重新加载");
	await act(async () => {
		document.querySelector("button")!.click();
	});
	expect(document.querySelector("button")?.textContent).toBe("完成过渡");
	expect(ready).not.toHaveBeenCalled();
});

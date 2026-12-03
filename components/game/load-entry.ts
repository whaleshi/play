import { chooseScene, type SceneChoice } from "./scene-selection";
import { weatherLoaders, transitionsLoaders } from "./effect-loaders";
import { createWeatherWorld, type NativeEffect } from "./weather-renderer";
const LAST_SCENE = "pixel-adventure:last-entry";
export async function loadEntry() {
	let previous: Partial<SceneChoice> | undefined;
	try {
		previous =
			JSON.parse(sessionStorage.getItem(LAST_SCENE) ?? "null") ??
			undefined;
	} catch {}
	const choice = chooseScene(previous);
	return loadScene(choice);
}
export async function loadScene(choice: SceneChoice) {
	const [weather, transition] = await Promise.all([
		weatherLoaders[choice.weather](),
		transitionsLoaders[choice.transition](),
	]);
	return {
		...choice,
		world: createWeatherWorld(
			weather as NativeEffect,
			choice.seed,
			choice.weather
		),
		transitionEffect: transition as NativeEffect,
	};
}
export type GameEntry = Awaited<ReturnType<typeof loadEntry>>;

export function rememberEntry({ weather, transition, seed }: SceneChoice) {
	try {
		sessionStorage.setItem(
			LAST_SCENE,
			JSON.stringify({ weather, transition, seed })
		);
	} catch {}
}

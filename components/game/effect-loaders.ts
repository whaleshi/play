import type { WeatherKey, TransitionKey } from "./scene-selection";
export const weatherLoaders = {
	aurora: () => import("../character-studio/pixelfx/fx/weather/aurora.js"),
	blizzard: () =>
		import("../character-studio/pixelfx/fx/weather/blizzard.js"),
	"cherry-blossoms": () =>
		import("../character-studio/pixelfx/fx/weather/cherry-blossoms.js"),
	clouds: () => import("../character-studio/pixelfx/fx/weather/clouds.js"),
	"falling-leaves": () =>
		import("../character-studio/pixelfx/fx/weather/falling-leaves.js"),
	fireflies: () =>
		import("../character-studio/pixelfx/fx/weather/fireflies.js"),
	fog: () => import("../character-studio/pixelfx/fx/weather/fog.js"),
	"god-rays": () =>
		import("../character-studio/pixelfx/fx/weather/god-rays.js"),
	rain: () => import("../character-studio/pixelfx/fx/weather/rain.js"),
	"shooting-stars": () =>
		import("../character-studio/pixelfx/fx/weather/shooting-stars.js"),
	snow: () => import("../character-studio/pixelfx/fx/weather/snow.js"),
	storm: () => import("../character-studio/pixelfx/fx/weather/storm.js"),
} satisfies Record<WeatherKey, () => Promise<unknown>>;
export const transitionsLoaders = {
	blinds: () =>
		import("../character-studio/pixelfx/fx/transitions/blinds.js"),
	"burn-away": () =>
		import("../character-studio/pixelfx/fx/transitions/burn-away.js"),
	"crt-off": () =>
		import("../character-studio/pixelfx/fx/transitions/crt-off.js"),
	"diamond-wipe": () =>
		import("../character-studio/pixelfx/fx/transitions/diamond-wipe.js"),
	"glitch-wipe": () =>
		import("../character-studio/pixelfx/fx/transitions/glitch-wipe.js"),
	iris: () => import("../character-studio/pixelfx/fx/transitions/iris.js"),
	"pixel-dissolve": () =>
		import("../character-studio/pixelfx/fx/transitions/pixel-dissolve.js"),
	"shatter-wipe": () =>
		import("../character-studio/pixelfx/fx/transitions/shatter-wipe.js"),
	"slash-wipe": () =>
		import("../character-studio/pixelfx/fx/transitions/slash-wipe.js"),
	"star-iris": () =>
		import("../character-studio/pixelfx/fx/transitions/star-iris.js"),
} satisfies Record<TransitionKey, () => Promise<unknown>>;

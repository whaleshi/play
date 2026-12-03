export const WEATHER = {
	aurora: "极光",
	blizzard: "暴风雪",
	"cherry-blossoms": "樱花",
	clouds: "流云",
	"falling-leaves": "落叶",
	fireflies: "萤火虫",
	fog: "薄雾",
	"god-rays": "晨光",
	rain: "细雨",
	"shooting-stars": "流星",
	snow: "飘雪",
	storm: "雷暴",
} as const;
export const TRANSITIONS = {
	blinds: "百叶",
	"burn-away": "燃尽",
	"crt-off": "荧幕",
	"diamond-wipe": "菱晶",
	"glitch-wipe": "信号",
	iris: "虹膜",
	"pixel-dissolve": "像素消散",
	"shatter-wipe": "碎片",
	"slash-wipe": "斩幕",
	"star-iris": "星幕",
} as const;
export type WeatherKey = keyof typeof WEATHER;
export type TransitionKey = keyof typeof TRANSITIONS;
export type SceneChoice = {
	weather: WeatherKey;
	transition: TransitionKey;
	seed: number;
};
export function randomUnit() {
	const value = new Uint32Array(1);
	crypto.getRandomValues(value);
	return value[0] / 4294967296;
}
export function chooseScene(
	previous?: Partial<SceneChoice>,
	random: () => number = randomUnit
): SceneChoice {
	const weather = (Object.keys(WEATHER) as WeatherKey[]).filter(
		(key) => key !== previous?.weather
	);
	const transitions = (Object.keys(TRANSITIONS) as TransitionKey[]).filter(
		(key) => key !== previous?.transition
	);
	const pick = <T>(items: T[]) =>
		items[
			Math.min(
				items.length - 1,
				Math.max(0, Math.floor(random() * items.length))
			)
		];
	return {
		weather: pick(weather),
		transition: pick(transitions),
		seed: Math.floor(random() * 0xffffffff),
	};
}

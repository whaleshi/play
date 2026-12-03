export type ArrowKind = "normal" | "fire" | "ice" | "explosive";
export const ARROW_ORDER: ArrowKind[] = ["normal", "fire", "ice", "explosive"];
export const ARROW_TYPES = {
	normal: {
		label: "普通箭",
		key: "1",
		color: "#e3d3ae",
		description: "钢制箭头 · 命中火花",
	},
	fire: {
		label: "火箭",
		key: "2",
		color: "#ffad68",
		description: "火焰尾迹 · 附身燃烧",
	},
	ice: {
		label: "冰箭",
		key: "3",
		color: "#85def5",
		description: "冰晶尾迹 · 命中冻结",
	},
	explosive: {
		label: "爆炸箭",
		key: "4",
		color: "#ffcf6d",
		description: "引燃箭头 · 地面范围爆炸",
	},
} as const;

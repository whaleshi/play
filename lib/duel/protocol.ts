import type { HeroClass } from "../../components/character-studio/catalog";
import type { ArrowKind } from "../../components/character-studio/arrow-types";
import type {
	WeatherKey,
	TransitionKey,
} from "../../components/game/scene-selection";
export type Role = HeroClass;
export const ROLES: Role[] = [
	"archer",
	"mage",
	"gunner",
	"swordsman",
	"engineer",
];
export type Input = {
	left: boolean;
	right: boolean;
	run: boolean;
	guard: boolean;
};
export const EMPTY_INPUT: Input = {
	left: false,
	right: false,
	run: false,
	guard: false,
};
export type Fighter = {
	id: string;
	name: string;
	role: Role;
	pendingRole?: Role | null;
	online: boolean;
	ready: boolean;
	x: number;
	height: number;
	velocity: number;
	facing: number;
	moving: boolean;
	running: boolean;
	jumps: number;
	hp: number;
	maxHp: number;
	skill: string;
	attackTime: number;
	cooldowns: Record<string, number>;
	arrow: ArrowKind;
	guarding: boolean;
	guardAge: number;
	burning: number;
	frozen: number;
	stunned: number;
	rage: number;
	lift: number;
	hitFlash: number;
};
export type Shot = {
	id: number;
	owner: string;
	x: number;
	y: number;
	vx: number;
	vy: number;
	kind: string;
	damage: number;
	age: number;
	index?: number;
	startX?: number;
	startY?: number;
};
export type Zone = {
	id: number;
	owner: string;
	kind: string;
	x: number;
	radius: number;
	remaining: number;
};
export type BattleEvent = {
	id: number;
	type: "cast" | "hit" | "block" | "parry";
	owner: string;
	role: Role;
	skill: string;
	x: number;
	y: number;
	direction: number;
	targetX: number;
	targetHeight: number;
	at: number;
	damage?: number;
	projectileId?: number;
	centerX?: number;
	rate?: number;
};
export type RoomSnapshot = {
	code: string;
	phase: "waiting" | "countdown" | "playing" | "paused" | "finished";
	players: Fighter[];
	shots: Shot[];
	zones: Zone[];
	events: BattleEvent[];
	weather: WeatherKey;
	transition: TransitionKey;
	seed: number;
	time: number;
	countdown: number;
	winner: string | null;
	reason: string;
	round: number;
};
export type ClientMessage =
	| { type: "create"; name: string; role: Role }
	| { type: "join"; code: string; name: string; role: Role }
	| { type: "resume"; code: string; token: string }
	| { type: "ready"; ready: boolean }
	| { type: "scene-ready"; round: number }
	| { type: "role"; role: Role }
	| { type: "input"; seq: number; input: Input }
	| { type: "cast"; skill: string }
	| { type: "jump" }
	| { type: "leave" }
	| { type: "ping"; at: number };
export type ServerMessage =
	| { type: "welcome"; code: string; self: string; token: string }
	| { type: "snapshot"; room: RoomSnapshot }
	| { type: "error"; message: string }
	| { type: "pong"; at: number };

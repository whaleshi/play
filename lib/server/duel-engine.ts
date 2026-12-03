import { barrierContact } from "../../components/character-studio/engineer-attack";
import { createFx } from "../../components/character-studio/pixelfx/core/fx.js";
import * as novaFx from "../../components/character-studio/pixelfx/fx/arcane/mana-burst.js";
import * as starsFx from "../../components/character-studio/pixelfx/fx/arcane/star-fall.js";
import { randomUUID } from "node:crypto";
import {
	EMPTY_INPUT,
	type Fighter,
	type Input,
	type Role,
	type RoomSnapshot,
	type BattleEvent,
} from "../duel/protocol";
import {
	BASIC_SKILL,
	ARENA_BOUNDS,
	DUEL_SKILLS,
	MAX_HP,
	VIEW,
} from "../duel/skills";
import { chooseScene } from "../../components/game/scene-selection";
import { SWORD_MOVES } from "../../components/character-studio/sword-moves";
import { findRangedHit } from "../../components/character-studio/ranged-aim";
export type Seat = {
	fighter: Fighter;
	token: string;
	userId: string;
	input: Input;
	seq: number;
	offlineAt: number;
	sceneReadyRound: number;
};
type Task = { at: number; owner: string; run: () => void };
const clamp = (x: number) =>
	Math.max(ARENA_BOUNDS.minX, Math.min(ARENA_BOUNDS.maxX, x));
export class DuelRoom {
	state: RoomSnapshot;
	seats: Seat[] = [];
	tasks: Task[] = [];
	private serial = 0;
	private simulations: ReturnType<typeof createFx>[] = [];
	private lifts = new Map<string, number>();
	private pausedPhase: "playing" | "countdown" = "playing";
	constructor(code: string) {
		const scene = chooseScene();
		this.state = {
			code,
			phase: "waiting",
			players: [],
			shots: [],
			zones: [],
			events: [],
			...scene,
			time: 0,
			countdown: 0,
			winner: null,
			reason: "",
			round: 0,
		};
	}
	add(name: string, role: Role) {
		if (this.seats.length >= 2) throw Error("房间已满，仅支持两人对战");
		const fighter: Fighter = {
			id: randomUUID(),
			name,
			role,
			online: true,
			ready: false,
			x: this.seats.length ? 450 : 30,
			height: 0,
			velocity: 0,
			facing: this.seats.length ? -1 : 1,
			moving: false,
			running: false,
			jumps: 0,
			hp: MAX_HP,
			maxHp: MAX_HP,
			skill:
				role === "archer"
					? "shot"
					: role === "mage"
						? "missile"
						: role === "gunner"
							? "pistol"
							: role === "engineer"
								? "pulse"
								: "slash",
			attackTime: -1,
			cooldowns: {},
			arrow: "normal",
			guarding: false,
			guardAge: 0,
			burning: 0,
			frozen: 0,
			stunned: 0,
			rage: 0,
			lift: 0,
			hitFlash: 0,
		};
		const seat = {
			fighter,
			token: randomUUID(),
			userId: "",
			input: { ...EMPTY_INPUT },
			seq: -1,
			offlineAt: 0,
			sceneReadyRound: -1,
		};
		this.seats.push(seat);
		this.state.players = this.seats.map((s) => s.fighter);
		return seat;
	}
	opponent(id: string) {
		return this.seats.find((s) => s.fighter.id !== id)?.fighter;
	}
	emit(
		type: BattleEvent["type"],
		p: Fighter,
		skill = p.skill,
		x = p.x,
		y = 190 - p.height,
		damage?: number,
		projectileId?: number,
		centerX?: number
	) {
		const target = this.opponent(p.id);
		this.state.events.push({
			id: ++this.serial,
			type,
			owner: p.id,
			role: p.role,
			skill,
			x,
			y,
			direction: p.facing,
			targetX: target?.x ?? p.x + p.facing * 150,
			targetHeight: (target?.height ?? 0) + (target?.lift ?? 0),
			at: this.state.time,
			damage,
			projectileId,
			centerX,
			rate: p.rage > 0 && skill !== "rage" ? 1.25 : 1,
		});
		this.state.events = this.state.events.slice(-96);
		return this.serial;
	}
	schedule(p: Fighter, delay: number, run: () => void) {
		this.tasks.push({ at: this.state.time + delay, owner: p.id, run });
	}
	switchRole(seat: Seat, role: Role) {
		const p = seat.fighter;
		if (this.state.phase === "playing" && p.hp <= 0) return;
		if (
			p.attackTime >= 0 &&
			["playing", "paused"].includes(this.state.phase)
		) {
			p.pendingRole = role === p.role ? null : role;
			return;
		}
		p.pendingRole = null;
		if (p.role === role) return;
		p.role = role;
		p.skill = BASIC_SKILL[role];
		p.attackTime = -1;
		p.guarding = false;
		p.guardAge = 0;
		p.rage = 0;
		seat.input.guard = false;
		if (["waiting", "finished"].includes(this.state.phase)) p.ready = false;
	}
	setReady(seat: Seat, ready: boolean) {
		if (!["waiting", "finished"].includes(this.state.phase)) return;
		seat.fighter.ready = ready;
		if (
			this.seats.length === 2 &&
			this.seats.every((s) => s.fighter.ready && s.fighter.online)
		)
			this.start();
	}
	sceneReady(seat: Seat, round: number) {
		if (round === this.state.round) seat.sceneReadyRound = round;
	}
	start() {
		Object.assign(this.state, chooseScene(this.state));
		this.state.round++;
		this.state.phase = "countdown";
		this.state.countdown = 3;
		this.state.reason = "";
		this.state.winner = null;
		this.state.shots = [];
		this.state.zones = [];
		this.tasks = [];
		this.simulations = [];
		this.lifts.clear();
		this.seats.forEach((s, i) => {
			Object.assign(s.fighter, {
				x: i ? 450 : 30,
				height: 0,
				velocity: 0,
				facing: i ? -1 : 1,
				hp: MAX_HP,
				skill: BASIC_SKILL[s.fighter.role],
				arrow: "normal",
				pendingRole: null,
				attackTime: -1,
				cooldowns: {},
				guarding: false,
				burning: 0,
				frozen: 0,
				stunned: 0,
				rage: 0,
				lift: 0,
				moving: false,
				running: false,
				hitFlash: 0,
				jumps: 0,
			});
			s.input = { ...EMPTY_INPUT };
			s.sceneReadyRound = -1;
		});
	}
	disconnect(seat: Seat, now: number) {
		seat.fighter.online = false;
		seat.offlineAt = now;
		seat.input = { ...EMPTY_INPUT };
		seat.fighter.guarding = false;
		if (
			this.state.phase === "playing" ||
			this.state.phase === "countdown"
		) {
			this.pausedPhase = this.state.phase;
			this.state.phase = "paused";
			this.state.reason = "玩家断线，等待重连（30 秒）";
		}
	}
	resume(seat: Seat) {
		seat.fighter.online = true;
		seat.offlineAt = 0;
		seat.input = { ...EMPTY_INPUT };
		if (
			this.state.phase === "paused" &&
			this.seats.every((s) => s.fighter.online)
		) {
			this.state.phase = this.pausedPhase;
			this.state.reason = "";
		}
	}
	finish(winner: string | null, reason: string) {
		this.state.phase = "finished";
		this.state.winner = winner;
		this.state.reason = reason;
		this.state.shots = [];
		this.tasks = [];
		this.simulations = [];
		this.lifts.clear();
		this.seats.forEach((s) => {
			s.fighter.ready = false;
			s.input = { ...EMPTY_INPUT };
			s.fighter.guarding = false;
		});
	}
	forfeit(id: string) {
		if (["playing", "paused", "countdown"].includes(this.state.phase))
			this.finish(this.opponent(id)?.id ?? null, "对方离开了对战");
	}
	input(seat: Seat, seq: number, input: Input) {
		if (seq <= seat.seq) return;
		seat.seq = seq;
		seat.input = input;
	}
	jump(seat: Seat) {
		const p = seat.fighter;
		if (
			this.state.phase !== "playing" ||
			p.frozen > 0 ||
			p.stunned > 0 ||
			p.jumps >= 2 ||
			p.guarding
		)
			return;
		p.jumps++;
		p.velocity = 220;
	}
	cast(seat: Seat, skill: string) {
		const p = seat.fighter;
		if (
			this.state.phase !== "playing" ||
			p.hp <= 0 ||
			p.frozen > 0 ||
			p.stunned > 0
		)
			return;
		if (
			p.role === "archer" &&
			["normal", "fire", "ice", "explosive"].includes(skill)
		) {
			p.arrow = skill as Fighter["arrow"];
			return;
		}
		const move = DUEL_SKILLS[p.role][skill];
		if (
			!move ||
			skill === "guard" ||
			p.attackTime >= 0 ||
			p.guarding ||
			(p.cooldowns[skill] ?? 0) > 0
		)
			return;
		p.skill = skill;
		p.attackTime = 0;
		p.cooldowns[skill] = move.cooldown;
		if (skill === "rage") p.rage = 6;
		const target = this.opponent(p.id);
		if (
			target &&
			p.role !== "swordsman" &&
			!["field", "warp", "blink"].includes(skill)
		)
			p.facing = target.x >= p.x ? 1 : -1;
		const castX = p.x,
			dir = p.facing,
			targetX = target?.x ?? p.x + dir * 150;
		const center =
			skill === "grid"
				? Math.max(
						ARENA_BOUNDS.minX + 30,
						Math.min(ARENA_BOUNDS.maxX - 30, targetX)
					)
				: clamp(targetX);
		let visualX = castX,
			visualHeight = p.height + p.lift;
		const playback =
			p.role === "swordsman" && p.rage > 0 && skill !== "rage" ? 1.25 : 1;
		this.schedule(p, move.release / playback, () => {
			visualX = p.x;
			visualHeight = p.height + p.lift;
			const burstHits = new Set<string>();
			const seed = this.emit(
				"cast",
				p,
				skill,
				p.x,
				190 - visualHeight,
				undefined,
				undefined,
				center
			);
			if (p.role === "mage" && skill === "nova")
				this.simulations.push(
					createFx(novaFx, {
						seed,
						onBurst: (bx: number, by: number, r: number) => {
							const enemy = this.opponent(p.id);
							if (
								enemy &&
								!burstHits.has(enemy.id) &&
								Math.hypot(
									enemy.x - (visualX + dir * bx * 2),
									190 -
										enemy.height -
										enemy.lift -
										44 -
										(190 - visualHeight + by * 2)
								) <=
									r * 2 + 12
							) {
								if (
									this.damage(p, enemy, move.damage, "arcane")
								)
									burstHits.add(enemy.id);
							}
						},
					})
				);
			if (p.role === "mage" && skill === "stars")
				this.simulations.push(
					createFx(starsFx, {
						seed,
						onLand: (sx: number) => {
							const enemy = this.opponent(p.id);
							if (
								enemy &&
								Math.abs(enemy.x - (center + dir * sx * 2)) <=
									28 &&
								enemy.height + enemy.lift < 88
							)
								this.damage(p, enemy, move.damage, "arcane");
						},
					})
				);
		});
		if (p.role === "archer")
			this.schedule(p, move.release, () =>
				this.shoot(p, p.arrow, move.damage)
			);
		if (p.role === "gunner") {
			const times =
				skill === "gatling"
					? Array.from({ length: 12 }, (_, i) => 0.2 + i / 12)
					: skill === "homing"
						? [0.12, 0.26, 0.4]
						: [0.18];
			for (const at of times)
				this.schedule(p, at, () =>
					this.shoot(
						p,
						skill,
						move.damage,
						0,
						skill === "homing" ? castX : undefined
					)
				);
		}
		if (p.role === "swordsman" && skill !== "rage") {
			for (const at of SWORD_MOVES[skill as keyof typeof SWORD_MOVES]
				.hits)
				this.schedule(p, at / playback, () => {
					const enemy = this.opponent(p.id);
					if (!enemy) return;
					const dx = (enemy.x - visualX) * dir,
						dy = enemy.height + enemy.lift - visualHeight;
					if (
						skill === "spin"
							? Math.hypot(dx, dy) <= 125
							: dx >= 0 && dx <= move.reach && Math.abs(dy) < 72
					)
						this.damage(p, enemy, move.damage, "melee");
				});
		}
		if (p.role === "mage") {
			if (skill === "missile")
				this.schedule(p, 0.2, () =>
					this.shoot(p, "missile", move.damage)
				);
			if (skill === "volley")
				for (let i = 0; i < 5; i++)
					this.schedule(p, 0.2 + i * 0.1, () =>
						this.shoot(p, "volley", move.damage, i)
					);
			if (skill === "beam")
				for (let i = 0; i < 5; i++)
					this.schedule(p, 0.25 + (i + 1) * 0.18, () => {
						const enemy = this.opponent(p.id);
						if (enemy && (enemy.x - p.x) * p.facing > 0)
							this.damage(p, enemy, move.damage, "beam");
					});
			if (skill === "blink")
				this.schedule(p, 0.52, () => {
					p.x = clamp(castX + dir * 140);
				});
		}
		if (p.role === "engineer") {
			if (skill === "pulse")
				this.schedule(p, 0.16, () =>
					this.shoot(p, "pulse", move.damage)
				);
			if (skill === "emp")
				this.schedule(p, 0.64, () => {
					const enemy = this.opponent(p.id);
					if (
						enemy &&
						Math.abs(enemy.x - center) <= 112 &&
						enemy.height + enemy.lift < 90
					) {
						if (this.damage(p, enemy, move.damage, "emp"))
							enemy.stunned = 2;
					}
				});
			if (skill === "grid") {
				this.schedule(p, 0.25, () =>
					this.state.zones.push({
						id: ++this.serial,
						owner: p.id,
						kind: "grid",
						x: center,
						radius: 66,
						remaining: 3,
					})
				);
				for (let i = 0; i < 6; i++)
					this.schedule(p, 0.25 + (i + 1) * 0.45, () =>
						this.area(p, center, 66, move.damage, "energy", 88)
					);
			}
			if (skill === "field")
				this.schedule(p, 0.2, () =>
					this.state.zones.push({
						id: ++this.serial,
						owner: p.id,
						kind: "field",
						x: p.x,
						radius: 88,
						remaining: 3.5,
					})
				);
			if (skill === "tractor")
				this.schedule(p, 0.75, () => {
					const enemy = this.opponent(p.id);
					if (
						enemy &&
						Math.abs(enemy.x - center) <= 42 &&
						enemy.height + enemy.lift < 88
					) {
						if (this.damage(p, enemy, move.damage, "energy")) {
							enemy.stunned = 2.3;
							this.lifts.set(enemy.id, this.state.time);
						}
					}
				});
			if (skill === "warp")
				this.schedule(p, 0.4, () => {
					p.x = clamp(castX + dir * 160);
				});
		}
	}
	shoot(
		p: Fighter,
		kind: string,
		damage: number,
		index = 0,
		mortarX?: number
	) {
		const enemy = this.opponent(p.id);
		if (!enemy) return;
		const x =
				kind === "homing"
					? (mortarX ?? p.x) + p.facing * 33
					: p.x + p.facing * 30,
			y = kind === "homing" ? 154 : 190 - p.height - p.lift - 48;
		let angle = p.facing < 0 ? Math.PI : 0;
		if (enemy)
			angle = Math.atan2(
				190 - enemy.height - enemy.lift - 44 - y,
				enemy.x - x
			);
		const speed =
			kind === "pistol" || kind === "gatling"
				? 1100
				: kind === "pulse"
					? 430
					: kind === "launcher"
						? 600
						: kind === "homing"
							? 320
							: kind === "missile" || kind === "volley"
								? 410
								: 390;
		if (kind === "volley") angle += (index - 2) * 0.25;
		this.state.shots.push({
			id: ++this.serial,
			owner: p.id,
			x,
			y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			kind,
			index,
			startX: x,
			startY: y,
			damage,
			age: 0,
		});
	}
	area(
		p: Fighter,
		x: number,
		r: number,
		damage: number,
		kind: string,
		heightLimit = Infinity
	) {
		const enemy = this.opponent(p.id);
		if (
			enemy &&
			Math.abs(enemy.x - x) <= r &&
			enemy.height + enemy.lift < heightLimit
		)
			this.damage(p, enemy, damage, kind);
	}
	damage(
		p: Fighter,
		enemy: Fighter,
		value: number,
		kind: string,
		projectileId?: number
	) {
		if (this.state.phase !== "playing" || enemy.hp <= 0) return;
		const field = this.state.zones.find(
			(z) =>
				z.owner === enemy.id &&
				z.kind === "field" &&
				Math.abs(enemy.x - z.x) <= z.radius
		);
		if (field) {
			if (kind === "beam") value *= 0.5;
			else if (!["melee", "emp", "arcane", "burn"].includes(kind)) return;
		}
		const incoming =
			projectileId === undefined
				? undefined
				: this.state.shots.find((s) => s.id === projectileId);
		if (
			kind !== "burn" &&
			enemy.guarding &&
			(incoming
				? incoming.vx * enemy.facing < 0
				: (p.x - enemy.x) * enemy.facing > 0)
		) {
			this.emit(
				enemy.guardAge <= 0.2 ? "parry" : "block",
				enemy,
				"guard",
				enemy.x,
				190 - enemy.height - 48
			);
			if (["launcher", "homing", "beam", "fire"].includes(kind))
				value *= 0.4;
			else return;
		}
		const dealt = Math.min(enemy.hp, Math.max(1, Math.round(value)));
		enemy.hp -= dealt;
		enemy.hitFlash = 0.15;
		this.emit(
			"hit",
			p,
			kind,
			enemy.x,
			190 - enemy.height - enemy.lift - 44,
			dealt,
			projectileId
		);
		if (kind === "fire") {
			enemy.burning = 3;
			enemy.frozen = 0;
		}
		if (kind === "ice") {
			enemy.frozen = 1.61;
			enemy.burning = 0;
		}
		if (enemy.hp <= 0) this.finish(p.id, "生命值归零");
		return true;
	}
	tick(dt: number) {
		if (this.state.phase !== "playing" && this.state.phase !== "countdown")
			return;
		if (
			this.state.phase === "countdown" &&
			this.seats.some((s) => s.sceneReadyRound !== this.state.round)
		)
			return;
		this.state.time += dt;
		if (this.state.phase === "countdown") {
			this.state.countdown = Math.max(0, this.state.countdown - dt);
			if (this.state.countdown <= 0) this.state.phase = "playing";
			return;
		}
		for (const s of this.seats) {
			const p = s.fighter,
				enemy = this.opponent(p.id);
			for (const key of Object.keys(p.cooldowns))
				p.cooldowns[key] = Math.max(0, p.cooldowns[key] - dt);
			const beforeBurn = Math.ceil(p.burning * 2);
			p.burning = Math.max(0, p.burning - dt);
			if (p.burning > 0 && Math.ceil(p.burning * 2) < beforeBurn && enemy)
				this.damage(enemy, p, 2, "burn");
			if (this.state.phase !== "playing") return;
			p.frozen = Math.max(0, p.frozen - dt);
			p.stunned = Math.max(0, p.stunned - dt);
			p.rage = Math.max(0, p.rage - dt);
			p.hitFlash = Math.max(0, p.hitFlash - dt);
			const liftAge =
				this.state.time - (this.lifts.get(p.id) ?? -Infinity);
			p.lift =
				liftAge < 2.3 ? Math.sin((Math.PI * liftAge) / 2.3) * 55 : 0;
			const locked = p.frozen > 0 || p.stunned > 0;
			const guard =
				!locked &&
				p.role === "swordsman" &&
				s.input.guard &&
				p.attackTime < 0;
			if (guard && !p.guarding) p.guardAge = 0;
			p.guarding = guard;
			if (guard) p.guardAge += dt;
			const prev = p.attackTime;
			if (p.attackTime >= 0) {
				p.attackTime +=
					dt * (p.rage > 0 && p.skill !== "rage" ? 1.25 : 1);
				if (p.attackTime >= DUEL_SKILLS[p.role][p.skill].duration)
					p.attackTime = -1;
			}
			const channel =
				p.attackTime >= 0 &&
				["beam", "blink", "warp"].includes(p.skill);
			const direction =
				locked || channel
					? 0
					: Number(s.input.right) - Number(s.input.left);
			p.moving = !!direction;
			p.running = s.input.run && !!direction;
			if (direction) {
				p.x = clamp(
					p.x +
						direction *
							(p.running ? 160 : 80) *
							dt *
							(guard ? 0.35 : 1)
				);
				if (p.attackTime < 0) p.facing = direction;
			}
			if (
				p.role === "swordsman" &&
				p.skill === "dash" &&
				prev >= 0 &&
				prev < 0.28
			) {
				const step = (t: number) =>
					120 *
					(1 - (1 - Math.max(0, Math.min(1, (t - 0.08) / 0.2))) ** 2);
				p.x = clamp(
					p.x +
						p.facing *
							(step(p.attackTime < 0 ? 0.65 : p.attackTime) -
								step(prev))
				);
			}
			if (p.attackTime < 0 && p.pendingRole)
				this.switchRole(s, p.pendingRole);
			if (p.height > 0 || p.velocity > 0) {
				p.height = Math.max(
					0,
					p.height + p.velocity * dt - 325 * dt * dt
				);
				p.velocity -= 650 * dt;
				if (p.height === 0) {
					p.velocity = 0;
					p.jumps = 0;
				}
			}
		}
		const due = this.tasks.filter((t) => t.at <= this.state.time);
		this.tasks = this.tasks.filter((t) => t.at > this.state.time);
		for (const task of due) if (this.state.phase === "playing") task.run();
		for (const fx of this.simulations)
			if (this.state.phase === "playing") fx.update(dt);
		this.simulations = this.simulations.filter((fx) => !fx.done());
		this.state.zones = this.state.zones.filter(
			(z) => (z.remaining -= dt) > 0
		);
		this.state.shots = this.state.shots.filter((shot) => {
			const owner = this.seats.find(
					(s) => s.fighter.id === shot.owner
				)?.fighter,
				enemy = this.opponent(shot.owner);
			if (!owner || !enemy) return false;
			shot.age += dt;
			if (["missile", "volley", "homing"].includes(shot.kind)) {
				const angle = Math.atan2(
						190 - enemy.height - enemy.lift - 44 - shot.y,
						enemy.x - shot.x
					),
					speed = Math.hypot(shot.vx, shot.vy),
					steer = Math.min(1, dt * 5);
				shot.vx += (Math.cos(angle) * speed - shot.vx) * steer;
				shot.vy += (Math.sin(angle) * speed - shot.vy) * steer;
			}
			const fromX = shot.x,
				fromY = shot.y;
			if (shot.kind === "homing") {
				const u = Math.min(1, (shot.age / 1.15) ** 1.45),
					v = 1 - u,
					sx = shot.startX ?? fromX,
					sy = shot.startY ?? fromY,
					ex = enemy.x,
					ey = 190 - enemy.height - enemy.lift - 44,
					dir = ex >= sx ? 1 : -1;
				shot.x =
					v * v * v * sx +
					3 * v * v * u * (sx + dir * 18) +
					3 * v * u * u * (ex - dir * 24) +
					u * u * u * ex;
				shot.y =
					v * v * v * sy +
					3 * v * v * u * (sy - 65) +
					3 * v * u * u * Math.min(sy - 85, ey - 85) +
					u * u * u * ey;
				shot.vx = (shot.x - fromX) / dt;
				shot.vy = (shot.y - fromY) / dt;
			} else {
				shot.x += shot.vx * dt;
				shot.y += shot.vy * dt;
			}
			const target = {
				x: enemy.x,
				lift: enemy.height + enemy.lift,
				hits: 0,
				hitAge: 0,
				direction: 1,
				burning: 0,
				frozen: 0,
				charred: 0,
			};
			for (const zone of this.state.zones) {
				if (zone.kind !== "field" || zone.owner === shot.owner)
					continue;
				const contact = barrierContact(fromX, shot.x, shot.y, [
					{
						x: zone.x,
						radius: zone.radius,
						remaining: zone.remaining,
					},
				]);
				if (contact !== undefined) {
					this.emit("block", enemy, "field", contact, shot.y);
					return false;
				}
			}
			const hit = findRangedHit(fromX, fromY, shot.x, shot.y, [target]);
			if (hit) {
				const parry =
					enemy.guarding &&
					enemy.guardAge <= 0.2 &&
					(fromX - enemy.x) * enemy.facing > 0 &&
					!["fire", "launcher", "homing"].includes(shot.kind);
				if (parry) {
					shot.owner = enemy.id;
					shot.vx = -shot.vx;
					shot.vy = -shot.vy;
					shot.x = enemy.x + enemy.facing * 18;
					this.emit("parry", enemy, "guard", hit.x, hit.y);
					return true;
				}
				this.damage(owner, enemy, shot.damage, shot.kind, shot.id);
				return false;
			}
			return (
				shot.age < 6 &&
				shot.x >= VIEW.minX - 40 &&
				shot.x <= VIEW.maxX + 40 &&
				shot.y >= VIEW.minY - 40 &&
				shot.y <= VIEW.maxY + 40
			);
		});
		if (this.state.phase !== "playing") this.state.shots = [];
	}
}

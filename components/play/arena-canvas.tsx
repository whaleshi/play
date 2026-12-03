"use client";
import { drawFlyingArrow } from "../character-studio/archer-attack";
import {
	drawFlyingBullet,
	createGunEffect,
	drawFlyingRocket,
	createGatlingMuzzle,
} from "../character-studio/gunner-attack";

import { useEffect, useRef, type RefObject } from "react";
import type { RoomSnapshot } from "../../lib/duel/protocol";
import { DUEL_SKILLS, ARENA_BOUNDS, VIEW } from "../../lib/duel/skills";
import { drawCharacter } from "../character-studio/draw";
import type { GunWeapon } from "../character-studio/pose";
import type { SwordAction } from "../character-studio/sword-moves";
import type { MageAction } from "../character-studio/mage-moves";
import type { EngineerAction } from "../character-studio/engineer-moves";
import {
	createArrowImpact,
	drawArrowImpacts,
	type ArrowImpact,
} from "../character-studio/hit-effects";
import { createSwordEffect } from "../character-studio/sword-attack";
import { createMageCast } from "../character-studio/mage-attack";
import { createEngineerCast } from "../character-studio/engineer-attack";
import {
	createBodyStatus,
	rigStatusActor,
} from "../character-studio/body-status";
import type { GameWorld } from "../game/weather-renderer";
import {
	createCombatProjectile,
	createCombatCharge,
	createHomingImpact,
} from "./combat-projectiles";
import {
	createMortarDeployment,
	drawGroundMortar,
	type MortarDeployment,
} from "../character-studio/ground-mortar";
import { createEngineerImpact } from "../character-studio/engineer-attack";
import { wrapFx } from "../character-studio/pixel-effect";
import * as shieldBlock from "../character-studio/pixelfx/fx/impacts/shield-block.js";
import { characterPose } from "../character-studio/pose";
import { HEROES } from "../character-studio/catalog";
export function ArenaCanvas({
	snapshot,
	world,
}: {
	snapshot: RefObject<RoomSnapshot | null>;
	world?: GameWorld;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx) return;
		let raf = 0,
			last = 0,
			time = 0,
			eventId = 0,
			round = -1;
		let effects: ArrowImpact[] = [];
		const projectiles = new Map<
			number,
			ReturnType<typeof createCombatProjectile>
		>();
		let followers: { owner: string; effect: ArrowImpact }[] = [];
		let muzzles: {
			owner: string;
			effect: ReturnType<typeof createGatlingMuzzle>;
		}[] = [];
		let mortars: MortarDeployment[] = [];
		const positions = new Map<string, { x: number; y: number }>();
		const statuses = new Map<string, ReturnType<typeof createBodyStatus>>();
		const statusRemaining = new Map<string, number>();
		const tick = (now: number) => {
			const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
			last = now;
			time += dt;
			const room = snapshot.current;
			if (room) {
				if (round !== room.round) {
					round = room.round;
					effects = [];
					projectiles.clear();
					followers.length = 0;
					muzzles.length = 0;
					mortars.length = 0;
					statuses.clear();
					statusRemaining.clear();
					positions.clear();
					eventId = room.events.at(-1)?.id ?? 0;
				}
				world?.update(dt);
				ctx.clearRect(0, 0, 480, 228);
				ctx.fillStyle = "#101c2a";
				ctx.fillRect(0, 0, 480, 228);
				world?.drawBack(ctx);
				ctx.fillStyle = "#223f36";
				ctx.fillRect(0, 190, 480, 38);
				ctx.fillStyle = "#94ac77";
				ctx.fillRect(0, 190, 480, 2);
				ctx.save();
				ctx.translate(240, 190);
				ctx.scale(0.6, 0.6);
				ctx.translate(-240, -190);
				for (const e of room.events) {
					if (e.id <= eventId) continue;
					eventId = e.id;
					if (room.time - e.at > 0.7) continue;
					const target = {
						x: e.centerX ?? e.targetX,
						lift: e.targetHeight,
						hits: 0,
						hitAge: 0,
						direction: 1,
						burning: 0,
						frozen: 0,
						charred: 0,
					};
					if (e.type === "hit") {
						const projectile =
							e.projectileId === undefined
								? undefined
								: projectiles.get(e.projectileId);
						projectile?.place({
							x: e.x,
							y: e.y,
							vx: e.direction,
							vy: 0,
						});
						projectile?.finish(e.skill !== "homing");
						if (
							["missile", "volley"].includes(e.skill) &&
							!projectile
						) {
							const impact = createCombatProjectile({
								id: e.projectileId ?? e.id,
								owner: e.owner,
								x: e.x,
								y: e.y,
								vx: e.direction,
								vy: 0,
								age: 0,
								damage: 0,
								kind: e.skill,
							});
							impact.finish(true);
							effects.push(impact.effect);
						}
						if (e.skill === "homing")
							effects.push(createHomingImpact(e.x));
						else if (!["missile", "volley"].includes(e.skill))
							effects.push(
								e.skill === "pulse"
									? createEngineerImpact(e.x, e.y, e.id)
									: createArrowImpact(
											e.x,
											e.y,
											e.direction,
											e.id,
											["launcher", "explosive"].includes(
												e.skill
											)
												? "explosive"
												: "normal"
										)
							);
					} else if (e.type === "block" && e.skill === "field")
						effects.push(
							wrapFx(
								shieldBlock,
								e.x,
								e.y,
								1,
								{ height: 0, seed: e.id },
								0.6,
								0,
								1
							)
						);
					else if (e.type === "block" || e.type === "parry")
						effects.push(
							createSwordEffect(
								e.x,
								e.y + 48,
								e.direction,
								e.id,
								e.type
							)
						);
					else if (e.type === "cast" && e.role === "gunner") {
						if (e.skill === "homing")
							mortars.push(
								createMortarDeployment(e.x, e.direction)
							);
						else if (e.skill === "gatling")
							muzzles.push({
								owner: e.owner,
								effect: createGatlingMuzzle(
									e.x + e.direction * 38,
									e.y - 46,
									e.direction,
									e.id
								),
							});
						else
							effects.push(
								createGunEffect(
									e.x + e.direction * 30,
									e.y - 48,
									e.direction,
									e.id,
									false,
									e.skill as GunWeapon
								)
							);
					} else if (e.role === "swordsman" && e.skill !== "rage")
						effects.push(
							createSwordEffect(
								e.x,
								e.y,
								e.direction,
								e.id,
								e.skill as SwordAction,
								e.rate ?? 1
							)
						);
					else if (
						e.type === "cast" &&
						e.role === "mage" &&
						e.skill === "missile"
					)
						effects.push(
							createCombatCharge(e.x, e.y, e.direction, e.id)
						);
					else if (
						e.role === "mage" &&
						!["missile", "volley"].includes(e.skill)
					) {
						const targetPlayer = room.players.find(
							(p) => p.id !== e.owner
						);
						// The beam follows the current opponent; fixed areas keep their server-selected center.
						const beamTarget = target;
						const cast = createMageCast(
							e.skill as MageAction,
							e.x,
							e.y,
							e.direction,
							[beamTarget],
							() => {},
							e.id,
							ARENA_BOUNDS,
							VIEW,
							true,
							{ centerX: e.centerX ?? e.targetX }
						);
						effects.push(...cast);
						if (e.skill === "beam")
							for (const effect of cast)
								followers.push({
									owner: e.owner,
									effect: Object.assign(effect, {
										networkTarget: beamTarget,
										targetId: targetPlayer?.id,
									}),
								});
					} else if (e.role === "engineer" && e.skill !== "pulse") {
						const actor = rigStatusActor(
							characterPose("engineer", "idle", 0, 0)
						);
						effects.push(
							...createEngineerCast(
								e.skill as EngineerAction,
								e.x,
								e.y,
								e.direction,
								[target],
								() => {},
								actor,
								e.id,
								ARENA_BOUNDS,
								VIEW,
								{ centerX: e.centerX ?? e.targetX }
							).effects
						);
					}
				}
				for (const shot of room.shots)
					if (
						["missile", "volley", "homing", "pulse"].includes(
							shot.kind
						)
					) {
						let projectile = projectiles.get(shot.id);
						if (!projectile) {
							projectile = createCombatProjectile(shot);
							projectiles.set(shot.id, projectile);
							effects.push(projectile.effect);
						}
						projectile.place(shot);
					}
				for (const [id, projectile] of projectiles) {
					if (!room.shots.some((s) => s.id === id))
						projectile.finish();
					if (projectile.effect.done()) projectiles.delete(id);
				}
				followers = followers.filter((f) => !f.effect.done());
				muzzles = muzzles.filter((m) => !m.effect.done());
				mortars = mortars.filter((m) => m.age < 1.6);
				for (const follower of followers) {
					const owner = room.players.find(
						(p) => p.id === follower.owner
					);
					if (owner) {
						const fx = follower.effect as ArrowImpact & {
							networkTarget: { x: number; lift: number };
							targetId?: string;
						};
						const target = room.players.find(
							(p) => p.id === fx.targetId
						);
						if (target) {
							fx.networkTarget.x = target.x;
							fx.networkTarget.lift = target.height + target.lift;
						}
						fx.followCaster?.(
							owner.x,
							190 - owner.height - owner.lift,
							owner.facing
						);
					}
				}
				for (const muzzle of muzzles) {
					const owner = room.players.find(
						(p) => p.id === muzzle.owner
					);
					if (owner) {
						muzzle.effect.place(
							owner.x + owner.facing * 38,
							190 - owner.height - owner.lift - 46,
							owner.facing
						);
						if (owner.attackTime < 0 || owner.skill !== "gatling")
							muzzle.effect.stop();
					}
					muzzle.effect.update(dt);
				}
				for (const mortar of mortars) {
					mortar.age += dt;
					if (mortar.age < 1.6) drawGroundMortar(ctx, mortar);
				}

				for (const p of room.players) {
					let pos = positions.get(p.id);
					const targetY = 190 - p.height - p.lift;
					if (!pos) {
						pos = { x: p.x, y: targetY };
						positions.set(p.id, pos);
					}
					const blend = 1 - Math.exp(-dt * 28);
					pos.x += (p.x - pos.x) * blend;
					pos.y += (targetY - pos.y) * blend;
					const attacking = p.attackTime >= 0,
						action =
							p.frozen > 0 || p.stunned > 0
								? "idle"
								: p.height > 0
									? "jump"
									: p.moving
										? p.running
											? "run"
											: "walk"
										: attacking
											? "attack"
											: "idle";
					const attack = attacking
						? (p.attackTime * 2.4) /
							(DUEL_SKILLS[p.role][p.skill]?.duration ?? 0.5)
						: undefined;
					ctx.save();
					ctx.translate(pos.x, pos.y);
					ctx.scale(p.facing, 1);
					if (
						attacking &&
						((p.role === "mage" &&
							p.skill === "blink" &&
							p.attackTime >= 0.32 &&
							p.attackTime < 1) ||
							(p.role === "engineer" &&
								p.skill === "warp" &&
								p.attackTime >= 0.14 &&
								p.attackTime < 1.02))
					)
						ctx.globalAlpha = 0;
					const opponent = room.players.find((t) => t.id !== p.id);
					const tilt =
						attacking &&
						opponent &&
						[
							"shot",
							"pistol",
							"launcher",
							"gatling",
							"missile",
							"beam",
							"volley",
							"pulse",
						].includes(p.skill)
							? Math.atan2(
									190 -
										opponent.height -
										opponent.lift -
										44 -
										(pos.y - 48),
									Math.abs(opponent.x - pos.x)
								)
							: undefined;
					const rig = drawCharacter(
						ctx,
						p.role,
						action,
						attacking && action === "attack" ? attack! : time,
						0,
						0,
						2,
						0,
						false,
						false,
						p.velocity,
						p.guarding
							? 0.5
							: attacking && action !== "attack"
								? attack
								: undefined,
						p.arrow,
						(p.role === "gunner" && attacking
							? p.skill
							: "pistol") as GunWeapon,
						false,
						(p.guarding ? "guard" : p.skill) as SwordAction,
						p.skill as MageAction,
						p.skill as EngineerAction,
						tilt
					);
					ctx.restore();
					const actor = rigStatusActor(rig.pose);
					for (const [kind, remaining] of [
						["fire", p.burning],
						["ice", p.frozen],
						["rage", p.rage],
					] as const) {
						const key = p.id + kind;
						if (
							remaining >
							(statusRemaining.get(key) ?? remaining) + 0.2
						)
							statuses.delete(key);
						statusRemaining.set(key, remaining);
						let fx = statuses.get(key);
						if (remaining > 0) {
							if (!fx) {
								if (kind === "rage")
									effects.push(
										createBodyStatus(
											"rage-ground",
											pos.x,
											pos.y,
											p.facing,
											0.7,
											actor,
											room.seed,
											2
										)
									);
								fx = createBodyStatus(
									kind,
									pos.x,
									pos.y,
									p.facing,
									remaining,
									actor,
									room.seed,
									2
								);
								statuses.set(key, fx);
							}
							fx.follow(
								pos.x,
								pos.y,
								p.facing,
								actor,
								p.height === 0
							);
							if (room.phase === "playing") fx.update(dt);
						} else statuses.delete(key);
					}
					ctx.fillStyle = "#08151d";
					ctx.fillRect(pos.x - 25, pos.y - 91, 50, 4);
					ctx.fillStyle = HEROES[p.role].color;
					ctx.fillRect(
						pos.x - 25,
						pos.y - 91,
						(50 * p.hp) / p.maxHp,
						3
					);
				}
				for (const s of room.shots) {
					if (
						["normal", "fire", "ice", "explosive"].includes(s.kind)
					) {
						drawFlyingArrow(ctx, {
							...s,
							direction: Math.sign(s.vx),
							angle: Math.atan2(s.vy, s.vx),
							kind: s.kind as
								"normal" | "fire" | "ice" | "explosive",
						});
						continue;
					}
					if (["pistol", "gatling"].includes(s.kind)) {
						drawFlyingBullet(ctx, {
							...s,
							direction: Math.sign(s.vx),
							angle: Math.atan2(s.vy, s.vx),
							index: 0,
							weapon: s.kind as GunWeapon,
						});
						continue;
					}
					if (s.kind === "launcher")
						drawFlyingRocket(ctx, {
							...s,
							direction: Math.sign(s.vx),
							angle: Math.atan2(s.vy, s.vx),
							index: 0,
							weapon: "launcher",
						});
				}
				const active =
					room.phase === "playing" || room.phase === "finished";
				if (active) for (const fx of effects) fx.update(dt);
				effects = effects.filter((fx) => !fx.done());
				drawArrowImpacts(
					ctx,
					[
						...effects,
						...statuses.values(),
						...muzzles
							.filter((m) => !m.effect.done())
							.map((m) => m.effect),
					],
					{
						w: 800,
						h: 382,
						ox: -160,
						oy: -128,
					}
				);
				ctx.restore();
				world?.drawFront(ctx);
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(raf);
		};
	}, [snapshot, world]);
	return (
		<canvas
			ref={canvas}
			width={480}
			height={228}
			className="absolute inset-0 h-full w-full [image-rendering:pixelated]"
			aria-label="双人对战场景"
		/>
	);
}

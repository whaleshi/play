"use client";
import { screenRange, screenEdge, inScreen } from "./screen-range";
import { FieldOverlay } from "./field-overlay";
import { combatCamera, combatViewBounds, movementBounds } from "./game-camera";
import type { SkillDefinition } from "./skill-catalog";
import { aimAtTarget, findRangedHit } from "./ranged-aim";
import type { GameWorld } from "../game/weather-renderer";
import {
	ENGINEER_MOVES,
	ENGINEER_ACTIONS,
	warpDestination,
	type EngineerAction,
} from "./engineer-moves";
import {
	createEngineerCast,
	createEngineerImpact,
	barrierContact,
	type EngineerBarrier,
} from "./engineer-attack";

import {
	createBodyStatus,
	rigStatusActor,
	RAGE_DURATION,
	RAGE_COOLDOWN,
	RAGE_ATTACK_SPEED,
} from "./body-status";
import {
	resolveSwordGuard,
	reflectGuardThreat,
	crossesGuard,
	makeGuardThreat,
	THREAT_SPEED,
	type GuardThreat,
	type ThreatKind,
} from "./sword-guard";
import { drawGuardThreat } from "./guard-training";
import {
	MAGE_MOVES,
	MAGE_ACTIONS,
	blinkDestination,
	type MageAction,
} from "./mage-moves";
import { createMageCast } from "./mage-attack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawCharacter } from "./draw";
import {
	FIELD_FLOOR,
	FIELD_WIDTH,
	moveOnField,
	jumpOnField,
	beginJump,
	MOVE_ANIMATION_RATE,
	ARCHER_ATTACK_RATE,
	gunnerAttackRate,
	GUNNER_ATTACK_SECONDS,
	gunnerShotsBetween,
	LAND_DURATION,
} from "./movement";
import {
	createMortarDeployment,
	drawGroundMortar,
	mortarMuzzle,
	type MortarDeployment,
} from "./ground-mortar";
import { createSwordEffect, swordTargetsInReach } from "./sword-attack";
import {
	SWORD_MOVES,
	SWORD_ACTIONS,
	swordEventsBetween,
	swordDashStep,
	type SwordAction,
} from "./sword-moves";
import type { GunWeapon } from "./pose";
import * as rocketLauncher from "./pixelfx/fx/moves/rocket-launcher.js";
import { HEROES, type HeroClass } from "./catalog";
import {
	ARROW_RELEASE,
	ARROW_ATTACK_DURATION,
	drawFlyingArrow,
	type FlyingArrow,
} from "./archer-attack";

import {
	createTrainingTargets,
	type TrainingTarget,
	findArrowHit,
	drawTrainingTarget,
	updateTrainingTarget,
	applyArrowHit,
} from "./training-targets";
import {
	createArrowImpact,
	drawArrowImpacts,
	type ArrowImpact,
} from "./hit-effects";

import {
	BULLET_SPEED,
	createGunEffect,
	drawFlyingBullet,
	drawFlyingRocket,
	rocketDistance,
	gunHitFeedback,
	startGunnerAttack,
	finishGunnerAttack,
	createGatlingMuzzle,
	createHomingAttack,
	type FlyingBullet,
} from "./gunner-attack";

import { ARROW_ORDER, ARROW_TYPES, type ArrowKind } from "./arrow-types";

export function MovementField({
	role,
	presentation = "studio",
	world,
	interactive = true,
	engineerAction,
	onEngineerActionChange,
	mageAction,
	onMageActionChange,
	onCycleRole,
	swordAction,
	onSwordActionChange,
	gunWeapon,
	onGunWeaponChange,
}: {
	role: HeroClass;
	presentation?: "studio" | "game";
	world?: GameWorld;
	interactive?: boolean;
	engineerAction: EngineerAction;
	onEngineerActionChange: (action: EngineerAction) => void;
	mageAction: MageAction;
	onMageActionChange: (action: MageAction) => void;
	onCycleRole: () => void;
	swordAction: SwordAction;
	onSwordActionChange: (action: SwordAction) => void;
	gunWeapon: GunWeapon;
	onGunWeaponChange: (weapon: GunWeapon) => void;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const bounds = useMemo(
		() => movementBounds(presentation === "game"),
		[presentation]
	);
	const view = useMemo(
		() => screenRange(presentation === "game"),
		[presentation]
	);
	const player = useRef({
		x: FIELD_WIDTH / 2,
		facing: 1,
		time: 0,
		height: 0,
		velocity: 0,
		landing: 0,
		jumpsUsed: 0,
		attackTime: -1,
		attackKind: "normal" as ArrowKind,
		attackWeapon: "pistol" as GunWeapon,
		swordAction: "slash" as SwordAction,
		attackFacing: 1,
		mageAction: "missile" as MageAction,
		spellPending: false,
		blinkFrom: 0,
		guarding: false,
		guardAge: 0,
		rageRemaining: 0,
		rageCooldown: 0,
		ragePending: false,
		engineerAction: "pulse" as EngineerAction,
		techPending: false,
		techCooldowns: {} as Partial<Record<EngineerAction, number>>,
		warpFrom: 0,
	});
	const startSword = useCallback(
		(action: SwordAction) => {
			if (
				role !== "swordsman" ||
				player.current.attackTime >= 0 ||
				player.current.guarding
			)
				return;
			if (action === "rage") {
				const p = player.current;
				if (p.rageCooldown > 0) return;
				p.rageRemaining = RAGE_DURATION;
				p.rageCooldown = RAGE_COOLDOWN;
				p.ragePending = true;
			}
			Object.assign(player.current, {
				attackTime: 0,
				swordAction: action,
				attackFacing: player.current.facing,
			});
			onSwordActionChange(action);
		},
		[role, onSwordActionChange]
	);
	const startGuard = useCallback(() => {
		const p = player.current;
		if (role !== "swordsman" || p.attackTime >= 0 || p.guarding) return;
		p.guarding = true;
		p.guardAge = 0;
		onSwordActionChange("guard");
	}, [role, onSwordActionChange]);
	const stopGuard = useCallback(() => {
		if (!player.current.guarding) return;
		player.current.guarding = false;
		onSwordActionChange("slash");
	}, [onSwordActionChange]);
	const guardTest = useRef({ enabled: false, kind: "arrow" as ThreatKind });
	const [guardTesting, setGuardTesting] = useState(false);
	const [threatKind, setThreatKind] = useState<ThreatKind>("arrow");
	const guardCounts = useRef({
		block: 0,
		parry: 0,
		mitigate: 0,
		hit: 0,
		damage: 0,
	});
	const [guardStats, setGuardStats] = useState({
		block: 0,
		parry: 0,
		mitigate: 0,
		hit: 0,
		damage: 0,
	});
	const [rageHud, setRageHud] = useState({ remaining: 0, cooldown: 0 });
	const [techHud, setTechHud] = useState<
		Partial<Record<EngineerAction, number>>
	>({});
	const startEngineer = useCallback(
		(action: EngineerAction) => {
			const p = player.current;
			if (
				role !== "engineer" ||
				p.attackTime >= 0 ||
				(p.techCooldowns[action] ?? 0) > 0
			)
				return;
			Object.assign(p, {
				attackTime: 0,
				engineerAction: action,
				techPending: true,
				attackFacing: p.facing,
				warpFrom: p.x,
			});
			p.techCooldowns[action] = ENGINEER_MOVES[action].cooldown;
			onEngineerActionChange(action);
		},
		[role, onEngineerActionChange]
	);
	const startMage = useCallback(
		(action: MageAction) => {
			if (role !== "mage" || player.current.attackTime >= 0) return;
			const p = player.current;
			Object.assign(p, {
				attackTime: 0,
				mageAction: action,
				attackFacing: p.facing,
				spellPending: true,
				blinkFrom: p.x,
			});
			onMageActionChange(action);
		},
		[role, onMageActionChange]
	);
	const mortars = useRef<MortarDeployment[]>([]);
	const fireGun = useCallback(
		(weapon: GunWeapon) => {
			if (role !== "gunner" || !startGunnerAttack(player.current, weapon))
				return;
			player.current.attackKind = "normal";
			if (weapon === "homing")
				mortars.current.push(
					createMortarDeployment(
						player.current.x,
						player.current.facing
					)
				);
			onGunWeaponChange(weapon);
		},
		[role, onGunWeaponChange]
	);
	const selectedArrow = useRef<ArrowKind>("normal");
	const [arrowKind, setArrowKind] = useState<ArrowKind>("normal");
	const chooseArrow = useCallback((kind: ArrowKind) => {
		selectedArrow.current = kind;
		setArrowKind(kind);
	}, []);
	const activateSkill = useCallback(
		(skill: SkillDefinition) => {
			canvas.current?.focus({ preventScroll: true });
			if (role === "archer") {
				if (skill.mode === "switch") chooseArrow(skill.id as ArrowKind);
				else if (player.current.attackTime < 0)
					Object.assign(player.current, {
						attackTime: 0,
						attackKind: selectedArrow.current,
						attackFacing: player.current.facing,
					});
			} else if (role === "gunner") fireGun(skill.id as GunWeapon);
			else if (role === "mage") startMage(skill.id as MageAction);
			else if (role === "engineer")
				startEngineer(skill.id as EngineerAction);
			else if (skill.mode === "hold") startGuard();
			else startSword(skill.id as SwordAction);
		},
		[
			role,
			chooseArrow,
			fireGun,
			startMage,
			startEngineer,
			startSword,
			startGuard,
		]
	);
	const arrows = useRef<FlyingArrow[]>([]);
	const bullets = useRef<FlyingBullet[]>([]);
	const targets = useRef(createTrainingTargets());
	const impacts = useRef<ArrowImpact[]>([]);
	const keys = useRef(new Set<string>());
	const [status, setStatus] = useState("朝右 · 待机");
	useEffect(() => {
		const held = keys.current;
		player.current.attackTime = -1;
		player.current.engineerAction = "pulse";
		player.current.techPending = false;
		player.current.techCooldowns = {};
		onEngineerActionChange("pulse");
		player.current.guarding = false;
		player.current.guardAge = 0;
		player.current.rageRemaining = 0;
		player.current.rageCooldown = 0;
		player.current.ragePending = false;
		player.current.spellPending = false;
		player.current.mageAction = "missile";
		onMageActionChange("missile");
		player.current.attackWeapon = "pistol";
		onGunWeaponChange("pistol");
		player.current.swordAction = "slash";
		onSwordActionChange("slash");
		arrows.current = [];
		mortars.current = [];
		bullets.current = [];
		impacts.current = [];
		targets.current =
			presentation === "game" ? [] : createTrainingTargets();
		const reset = () => {
			held.clear();
			stopGuard();
		};
		const typing = (target: EventTarget | null) =>
			target instanceof HTMLElement &&
			(target.isContentEditable ||
				!!target.closest("input, textarea, select"));
		const down = (event: KeyboardEvent) => {
			if (!interactive) return;
			if (
				typing(event.target) ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey
			)
				return;
			if (event.code === "Tab" && !event.shiftKey) {
				event.preventDefault();
				if (!event.repeat) {
					held.clear();
					onCycleRole();
					canvas.current?.focus({ preventScroll: true });
				}
				return;
			}
			if (role === "engineer") {
				const action = ENGINEER_ACTIONS.find(
					(a) => `Key${ENGINEER_MOVES[a].key}` === event.code
				);
				if (action) {
					event.preventDefault();
					if (!event.repeat) startEngineer(action);
					return;
				}
			}
			if (role === "swordsman" && event.code === "KeyR") {
				event.preventDefault();
				if (!event.repeat) startSword("rage");
				return;
			}
			if (role === "swordsman" && event.code === "KeyH") {
				event.preventDefault();
				if (!event.repeat) startGuard();
				return;
			}
			if (role === "archer" && /^(Digit|Numpad)[1-4]$/.test(event.code)) {
				event.preventDefault();
				chooseArrow(ARROW_ORDER[Number(event.code.slice(-1)) - 1]);
				return;
			}
			if (
				event.code === "KeyA" ||
				event.code === "KeyD" ||
				event.code === "ShiftLeft" ||
				event.code === "ShiftRight" ||
				event.code === "Space" ||
				event.code === "KeyJ" ||
				((event.code === "KeyI" || event.code === "KeyO") &&
					(role === "swordsman" || role === "mage")) ||
				((event.code === "KeyK" ||
					event.code === "KeyL" ||
					event.code === "KeyU") &&
					(role === "gunner" ||
						role === "swordsman" ||
						role === "mage"))
			) {
				event.preventDefault();
				if (
					event.code === "Space" &&
					!event.repeat &&
					!held.has("Space")
				) {
					const p = player.current;
					const jump = beginJump(p.jumpsUsed);
					if (jump) {
						Object.assign(p, jump);
						p.landing = 0;
						p.time = 0;
					}
				}
				if (role === "mage" && !event.repeat && !held.has(event.code)) {
					const chosen = MAGE_ACTIONS.find(
						(a) => `Key${MAGE_MOVES[a].key}` === event.code
					);
					if (chosen) startMage(chosen);
				}
				if (
					role === "swordsman" &&
					["KeyJ", "KeyK", "KeyL", "KeyU", "KeyI", "KeyO"].includes(
						event.code
					) &&
					!event.repeat &&
					!held.has(event.code)
				) {
					startSword(
						event.code === "KeyI"
							? "thrust"
							: event.code === "KeyO"
								? "spin"
								: event.code === "KeyK"
									? "dash"
									: event.code === "KeyL"
										? "cross"
										: event.code === "KeyU"
											? "cleave"
											: "slash"
					);
				} else if (
					role === "gunner" &&
					(event.code === "KeyJ" ||
						event.code === "KeyK" ||
						event.code === "KeyL" ||
						event.code === "KeyU") &&
					!event.repeat &&
					!held.has(event.code)
				) {
					fireGun(
						event.code === "KeyU"
							? "homing"
							: event.code === "KeyL"
								? "gatling"
								: event.code === "KeyK"
									? "launcher"
									: "pistol"
					);
				} else if (
					event.code === "KeyJ" &&
					role === "archer" &&
					!event.repeat &&
					!held.has("KeyJ") &&
					player.current.attackTime < 0
				) {
					player.current.attackTime = 0;
					player.current.attackKind =
						role === "archer" ? selectedArrow.current : "normal";
				}

				held.add(event.code);
			}
		};
		const up = (event: KeyboardEvent) => {
			held.delete(event.code);
			if (event.code === "KeyH") stopGuard();
		};
		const hidden = () => {
			if (document.hidden) reset();
		};
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		window.addEventListener("blur", reset);
		document.addEventListener("visibilitychange", hidden);
		if (presentation === "game" && interactive)
			canvas.current?.focus({ preventScroll: true });
		let frame = 0,
			last = 0,
			previousAction = "idle";
		const feedback = { freeze: 0, shake: 0, amp: 0 };
		let swordGhosts: {
			x: number;
			height: number;
			facing: number;
			age: number;
			time: number;
		}[] = [];
		let rangedSwords: {
			effect: ReturnType<typeof createSwordEffect>;
			hit: Set<TrainingTarget>;
			direction: number;
		}[] = [];
		let gatlingMuzzle: ReturnType<typeof createGatlingMuzzle> | null = null;
		let guardThreats: GuardThreat[] = [];
		let threatClock = 1.3;
		let rageEffect: ReturnType<typeof createBodyStatus> | null = null;
		let engineerBarriers: EngineerBarrier[] = [];
		let lastTechHud = "";
		const tick = (now: number) => {
			const elapsed = last ? Math.min(0.05, (now - last) / 1000) : 0;
			const dt = feedback.freeze > 0 ? 0 : elapsed;
			feedback.freeze = Math.max(0, feedback.freeze - elapsed);
			feedback.shake = Math.max(0, feedback.shake - elapsed);
			last = now;
			const p = player.current;
			if (p.guarding) p.guardAge += dt;
			const cooldowns: Partial<Record<EngineerAction, number>> = {};
			for (const action of ENGINEER_ACTIONS) {
				p.techCooldowns[action] = Math.max(
					0,
					(p.techCooldowns[action] ?? 0) - dt
				);
				cooldowns[action] = Math.ceil(p.techCooldowns[action] ?? 0);
			}
			const hudKey = JSON.stringify(cooldowns);
			if (hudKey !== lastTechHud) {
				lastTechHud = hudKey;
				setTechHud(cooldowns);
			}
			engineerBarriers = engineerBarriers.filter((b) => {
				b.remaining -= dt;
				return b.remaining > 0;
			});
			p.rageRemaining = Math.max(0, p.rageRemaining - dt);
			p.rageCooldown = Math.max(0, p.rageCooldown - dt);
			const rageRemaining = Math.ceil(p.rageRemaining),
				rageCooldown = Math.ceil(p.rageCooldown);
			setRageHud((prev) =>
				prev.remaining === rageRemaining &&
				prev.cooldown === rageCooldown
					? prev
					: { remaining: rageRemaining, cooldown: rageCooldown }
			);
			const swordTimeScale =
				role === "swordsman" &&
				p.rageRemaining > 0 &&
				p.swordAction !== "rage"
					? RAGE_ATTACK_SPEED
					: 1;
			const activeGun = p.attackTime >= 0 ? p.attackWeapon : "pistol";
			const previousAttackTime = p.attackTime;
			if (p.attackTime >= 0) p.attackTime += dt * swordTimeScale;
			const firedShots =
				role === "gunner"
					? gunnerShotsBetween(
							previousAttackTime,
							p.attackTime,
							p.attackWeapon
						)
					: [];
			const move = SWORD_MOVES[p.swordAction];
			const swordEffectStart =
				role === "swordsman" &&
				swordEventsBetween(previousAttackTime, p.attackTime, [
					move.effect,
				]).length > 0;
			const swordHits =
				role === "swordsman" && p.swordAction !== "spin"
					? swordEventsBetween(
							previousAttackTime,
							p.attackTime,
							move.hits
						)
					: [];
			const dashStep =
				role === "swordsman"
					? swordDashStep(
							previousAttackTime,
							p.attackTime,
							p.swordAction
						)
					: 0;
			const release = ARROW_RELEASE;
			const attackRate =
				role === "swordsman"
					? 2.4 / move.duration
					: role === "engineer"
						? 2.4 / ENGINEER_MOVES[p.engineerAction].duration
						: role === "mage"
							? 2.4 / MAGE_MOVES[p.mageAction].duration
							: role === "gunner"
								? gunnerAttackRate(activeGun)
								: ARCHER_ATTACK_RATE;
			const attackDuration =
				role === "swordsman"
					? move.duration
					: role === "engineer"
						? ENGINEER_MOVES[p.engineerAction].duration
						: role === "mage"
							? MAGE_MOVES[p.mageAction].duration
							: role === "gunner"
								? GUNNER_ATTACK_SECONDS
								: ARROW_ATTACK_DURATION;
			const fire =
				previousAttackTime >= 0 &&
				previousAttackTime < release &&
				p.attackTime >= release;
			if (role === "gunner") {
				if (finishGunnerAttack(p)) onGunWeaponChange("pistol");
			} else if (p.attackTime >= attackDuration) {
				p.attackTime = -1;
				if (role === "swordsman") onSwordActionChange("slash");
				if (role === "mage") onMageActionChange("missile");
				if (role === "engineer") onEngineerActionChange("pulse");
			}
			mortars.current = mortars.current.filter((mortar) => {
				mortar.age += dt;
				return mortar.age < 1.6;
			});
			for (const target of targets.current)
				updateTrainingTarget(target, dt);
			impacts.current = impacts.current.filter((effect) => {
				effect.update(dt);
				return !effect.done();
			});
			if (
				role === "mage" &&
				p.spellPending &&
				p.attackTime >= MAGE_MOVES[p.mageAction].release
			) {
				p.spellPending = false;
				const spellFacing =
					p.height > 0
						? aimAtTarget(
								p.x,
								FIELD_FLOOR - p.height - 48,
								p.facing,
								targets.current
							).direction
						: p.attackFacing;
				impacts.current.push(
					...createMageCast(
						p.mageAction,
						p.x,
						FIELD_FLOOR - p.height,
						p.attackFacing,
						targets.current,
						(target) => {
							applyArrowHit(
								targets.current,
								target,
								"normal",
								spellFacing
							);
							Object.assign(feedback, { shake: 0.055, amp: 1 });
						},
						Math.floor(now),
						presentation === "game" ? bounds : undefined,
						view
					)
				);
			}
			if (
				role === "mage" &&
				p.mageAction === "blink" &&
				previousAttackTime < 0.52 &&
				p.attackTime >= 0.52
			)
				p.x = blinkDestination(p.blinkFrom, p.attackFacing, bounds);
			if (
				role === "engineer" &&
				p.engineerAction === "warp" &&
				previousAttackTime < 0.4 &&
				p.attackTime >= 0.4
			)
				p.x = warpDestination(p.warpFrom, p.attackFacing, bounds);
			const hit = (
				collision: NonNullable<ReturnType<typeof findArrowHit>>,
				kind: ArrowKind
			) => {
				applyArrowHit(
					targets.current,
					collision.target,
					kind,
					collision.direction
				);
				const originX =
					kind === "normal" ? collision.x : collision.target.x;
				if (kind !== "normal")
					impacts.current = impacts.current.filter(
						(effect) =>
							(effect.kind !== kind &&
								!(kind === "fire" && effect.kind === "ice") &&
								!(kind === "ice" && effect.kind === "fire")) ||
							Math.abs(effect.x - originX) > 1
					);
				impacts.current.push(
					createArrowImpact(
						originX,
						collision.y,
						collision.direction,
						collision.target.hits,
						kind
					)
				);
			};
			arrows.current = arrows.current.filter((shot) => {
				const from = shot.x,
					fromY = shot.y;
				shot.age += dt;
				const angle = shot.angle ?? (shot.direction < 0 ? Math.PI : 0);
				shot.x += Math.cos(angle) * 390 * dt;
				shot.y += Math.sin(angle) * 390 * dt;
				const collision = findRangedHit(
					from,
					fromY,
					shot.x,
					shot.y,
					targets.current
				);
				if (collision) {
					hit(collision, shot.kind);
					return false;
				}
				return inScreen(shot.x, shot.y, view, 40);
			});
			bullets.current = bullets.current.filter((shot) => {
				const from = shot.x,
					fromY = shot.y;
				const oldAge = shot.age;
				shot.age += dt;
				const distance =
					shot.weapon === "launcher"
						? rocketDistance(shot.age) - rocketDistance(oldAge)
						: BULLET_SPEED * dt;
				const angle = shot.angle ?? (shot.direction < 0 ? Math.PI : 0);
				shot.x += Math.cos(angle) * distance;
				shot.y += Math.sin(angle) * distance;
				const collision = findRangedHit(
					from,
					fromY,
					shot.x,
					shot.y,
					targets.current
				);
				if (collision) {
					Object.assign(
						feedback,
						gunHitFeedback(shot.weapon, shot.index)
					);
					applyArrowHit(
						targets.current,
						collision.target,
						shot.weapon === "launcher" ? "explosive" : "normal",
						shot.direction
					);
					impacts.current.push(
						createGunEffect(
							collision.x,
							collision.y,
							shot.direction,
							collision.target.hits,
							true,
							shot.weapon
						)
					);
					return false;
				}
				return inScreen(shot.x, shot.y, view, 40);
			});
			const sprint =
				!p.guarding &&
				(held.has("ShiftLeft") || held.has("ShiftRight"));
			const channeling =
				(role === "engineer" &&
					p.attackTime >= 0 &&
					p.engineerAction === "warp") ||
				(role === "mage" &&
					p.attackTime >= 0 &&
					(p.mageAction === "beam" || p.mageAction === "blink"));
			const next = moveOnField(
				p.x,
				!channeling && held.has("KeyA"),
				!channeling && held.has("KeyD"),
				dt * (p.guarding ? 0.35 : 1),
				sprint && !p.guarding,
				bounds
			);
			p.x = Math.max(
				bounds.minX,
				Math.min(
					bounds.maxX,
					(role === "mage" &&
					p.attackTime >= 0 &&
					(p.mageAction === "beam" || p.mageAction === "blink")
						? p.x
						: next.x) +
						p.attackFacing * dashStep
				)
			);
			swordGhosts = swordGhosts.filter((ghost) => {
				ghost.age += dt;
				return ghost.age < 0.18;
			});
			if (
				role === "swordsman" &&
				p.swordAction === "dash" &&
				p.attackTime >= 0.08 &&
				p.attackTime < 0.29 &&
				(!swordGhosts.length ||
					swordGhosts[swordGhosts.length - 1].age > 0.035)
			)
				swordGhosts.push({
					x: p.x,
					height: p.height,
					facing: p.attackFacing,
					time: p.attackTime,
					age: 0,
				});
			const wasAirborne = p.height > 0;
			Object.assign(
				p,
				jumpOnField(
					p.height,
					p.velocity,
					role === "engineer" &&
						p.attackTime >= 0 &&
						p.engineerAction === "warp"
						? 0
						: dt
				)
			);
			if (wasAirborne && p.height === 0) p.jumpsUsed = 0;
			p.landing =
				wasAirborne && p.height === 0
					? LAND_DURATION
					: Math.max(0, p.landing - dt);
			if (
				(role === "swordsman" ||
					role === "mage" ||
					role === "engineer") &&
				p.attackTime >= 0
			)
				p.facing = p.attackFacing;
			else if (next.direction) p.facing = next.direction;
			const aimsWithArms =
				role === "archer" ||
				(role === "gunner" && p.attackWeapon !== "homing") ||
				(role === "mage" &&
					["missile", "beam", "volley"].includes(p.mageAction)) ||
				(role === "engineer" && p.engineerAction === "pulse");
			const airAim =
				p.height > 0 && p.attackTime >= 0 && aimsWithArms
					? aimAtTarget(
							p.x,
							FIELD_FLOOR - p.height - 48,
							p.facing,
							targets.current
						)
					: undefined;
			if (airAim?.target) {
				p.facing = airAim.direction;
				p.attackFacing = airAim.direction;
			}
			const aimTilt =
				airAim?.target && aimsWithArms ? airAim.tilt : undefined;
			if (role === "mage")
				for (const effect of impacts.current)
					effect.followCaster?.(
						p.x,
						FIELD_FLOOR - p.height,
						p.facing
					);
			const movementAction =
				p.height > 0
					? "jump"
					: p.landing > 0
						? "land"
						: next.moving
							? sprint
								? "run"
								: "walk"
							: "idle";
			const action =
				(p.attackTime >= 0 || p.guarding) &&
				p.height === 0 &&
				!next.moving
					? "attack"
					: movementAction;
			if (action !== previousAction) p.time = 0;
			p.time +=
				dt *
				(action === "walk" || action === "run"
					? MOVE_ANIMATION_RATE
					: 1);
			previousAction = action;
			if (
				(role === "swordsman" || role === "engineer") &&
				guardTest.current.enabled
			) {
				threatClock += dt;
				if (threatClock >= 1.8) {
					threatClock = 0;
					guardThreats.push(
						makeGuardThreat(p.x, p.facing, guardTest.current.kind)
					);
				}
			} else {
				guardThreats = [];
				threatClock = 1.3;
			}
			guardThreats = guardThreats.filter((shot) => {
				const from = shot.x,
					oldAge = shot.age;
				shot.age += dt;
				shot.x += shot.direction * THREAT_SPEED[shot.kind] * dt;
				if (shot.reflected) {
					const target = targets.current.find((t) =>
						crossesGuard(from, shot.x, shot.y, t.x, FIELD_FLOOR)
					);
					if (target) {
						applyArrowHit(
							targets.current,
							target,
							"normal",
							shot.direction
						);
						impacts.current.push(
							createArrowImpact(
								target.x,
								shot.y,
								shot.direction,
								target.hits
							)
						);
						return false;
					}
					return shot.age < 5 && shot.x > 0 && shot.x < 480;
				}
				const shieldContact =
					role === "engineer"
						? barrierContact(
								from,
								shot.kind === "beam" ? p.x : shot.x,
								shot.y,
								engineerBarriers
							)
						: undefined;
				if (shieldContact !== undefined && shot.kind !== "beam") {
					guardCounts.current.block++;
					setGuardStats({ ...guardCounts.current });
					impacts.current.push(
						createEngineerImpact(
							shieldContact,
							shot.y,
							Math.floor(now)
						)
					);
					if (shot.kind === "rocket")
						impacts.current.push(
							createArrowImpact(
								shieldContact,
								shot.y,
								shot.direction,
								Math.floor(now),
								"explosive"
							)
						);
					return false;
				}
				const decision =
					shieldContact !== undefined
						? { result: "mitigate" as const, damage: 0.5 }
						: resolveSwordGuard(
								{
									active: p.guarding,
									age: p.guardAge,
									facing: p.facing,
								},
								shot.direction,
								shot.kind
							);
				const front = decision.result === "hit" ? 0 : p.facing * 28;
				const beamTick =
					shot.kind === "beam" &&
					Math.floor(Math.max(0, shot.age - 0.6) / 0.2) >
						Math.floor(Math.max(0, oldAge - 0.6) / 0.2);
				const beamFirst =
					shot.kind === "beam" && oldAge < 0.6 && shot.age >= 0.6;
				const collision =
					shot.kind === "beam"
						? (beamFirst || beamTick) &&
							Math.abs(shot.y - (FIELD_FLOOR - p.height - 48)) <
								38
						: crossesGuard(
								from,
								shot.x,
								shot.y,
								p.x,
								FIELD_FLOOR - p.height,
								front
							);
				if (collision) {
					const counts = guardCounts.current;
					counts[decision.result]++;
					counts.damage +=
						(shot.kind === "rocket"
							? 30
							: shot.kind === "beam"
								? 8
								: 10) * decision.damage;
					counts.damage = Math.round(counts.damage * 10) / 10;
					setGuardStats({ ...counts });
					if (role === "engineer" && decision.result !== "hit")
						impacts.current.push(
							createEngineerImpact(
								shieldContact ?? p.x,
								shot.y,
								Math.floor(now)
							)
						);
					else if (decision.result !== "hit")
						impacts.current.push(
							createSwordEffect(
								p.x + front,
								FIELD_FLOOR - p.height,
								p.facing,
								Math.floor(now),
								decision.result === "parry" ? "parry" : "block"
							)
						);
					else
						impacts.current.push(
							createArrowImpact(
								p.x,
								shot.y,
								shot.direction,
								Math.floor(now)
							)
						);
					if (shot.kind === "rocket")
						impacts.current.push(
							createArrowImpact(
								shot.x,
								shot.y,
								shot.direction,
								Math.floor(now),
								"explosive"
							)
						);
					if (decision.result === "parry") {
						reflectGuardThreat(shot, p.x + front);
						return true;
					}
					if (shot.kind !== "beam") return false;
				}
				return (
					shot.age < (shot.kind === "beam" ? 1.2 : 5) &&
					shot.x > 0 &&
					shot.x < 480
				);
			});
			setStatus(
				`${p.facing < 0 ? "朝左" : "朝右"} · ${p.guarding ? "剑御 · 格挡" : p.attackTime >= 0 ? (role === "swordsman" ? SWORD_MOVES[p.swordAction].label : role === "engineer" ? ENGINEER_MOVES[p.engineerAction].label : role === "mage" ? MAGE_MOVES[p.mageAction].label : role === "gunner" ? "射击" : "射箭") : action === "land" ? "落地" : action === "jump" ? (p.jumpsUsed === 2 ? "二段跳" : "跳跃") : action === "run" ? "跑步" : action === "walk" ? "行走" : "待机"}`
			);
			const ctx = canvas.current?.getContext("2d");
			if (ctx) {
				ctx.imageSmoothingEnabled = false;
				ctx.fillStyle = "#15262c";
				ctx.fillRect(0, 0, FIELD_WIDTH, 228);
				ctx.save();
				if (feedback.shake > 0)
					ctx.translate(
						Math.round(Math.sin(now * 0.1) * feedback.amp),
						0
					);
				if (world) {
					world.update(dt);
					world.drawBack(ctx);
				} else {
					// Distant stone wall, then a solid grass-topped platform.
					for (let row = 0; row < 6; row++)
						for (let col = -1; col < 11; col++) {
							ctx.fillStyle = row % 2 ? "#1b3035" : "#1a2d33";
							ctx.fillRect(
								col * 48 + (row % 2) * 24,
								row * 30,
								46,
								28
							);
						}
				}
				ctx.fillStyle = "#263e36";
				ctx.fillRect(0, FIELD_FLOOR, FIELD_WIDTH, 38);
				ctx.fillStyle = "#90a779";
				ctx.fillRect(0, FIELD_FLOOR, FIELD_WIDTH, 2);
				ctx.fillStyle = "#536b48";
				ctx.fillRect(0, FIELD_FLOOR + 2, FIELD_WIDTH, 4);
				for (let x = 0; x < FIELD_WIDTH; x += 12) {
					ctx.fillStyle = x % 24 ? "#77915d" : "#a4b981";
					ctx.fillRect(x, FIELD_FLOOR - 2, 3, 3);
					ctx.fillStyle = "#405346";
					ctx.fillRect(x + 3, FIELD_FLOOR + 14 + (x % 3) * 4, 5, 2);
				}
				const camera = combatCamera(presentation === "game");
				ctx.save();
				ctx.translate(camera.x, camera.y);
				ctx.scale(camera.scale, camera.scale);
				for (const target of targets.current)
					drawTrainingTarget(ctx, target);
				for (const ghost of swordGhosts) {
					ctx.save();
					ctx.globalAlpha = 0.18 * (1 - ghost.age / 0.18);
					ctx.translate(ghost.x, FIELD_FLOOR - ghost.height);
					ctx.scale(ghost.facing, 1);
					drawCharacter(
						ctx,
						"swordsman",
						"attack",
						(ghost.time * 2.4) / SWORD_MOVES.dash.duration,
						0,
						0,
						2,
						0,
						false,
						false,
						undefined,
						undefined,
						"normal",
						"pistol",
						false,
						"dash"
					);
					ctx.restore();
				}

				for (const mortar of mortars.current)
					drawGroundMortar(ctx, mortar);
				ctx.fillStyle = "#0d1b22";
				ctx.fillRect(Math.round(p.x) - 20, FIELD_FLOOR - 2, 40, 3);
				ctx.save();
				ctx.translate(
					Math.round(p.x),
					FIELD_FLOOR - Math.round(p.height)
				);
				ctx.scale(p.facing, 1);
				if (
					role === "mage" &&
					p.mageAction === "blink" &&
					p.attackTime >= 0.32 &&
					p.attackTime < 1
				)
					ctx.globalAlpha = 0;
				if (
					role === "engineer" &&
					p.engineerAction === "warp" &&
					p.attackTime >= 0.14 &&
					p.attackTime < 1.02
				)
					ctx.globalAlpha = 0;
				const actor = drawCharacter(
					ctx,
					role,
					action,
					action === "attack"
						? p.guarding
							? 0.5
							: p.attackTime * attackRate
						: p.time,
					0,
					0,
					2,
					0,
					false,
					action !== "jump",
					action === "jump" ? p.velocity : undefined,
					(p.attackTime >= 0 || p.guarding) && action !== "attack"
						? p.guarding
							? 0.5
							: p.attackTime * attackRate
						: undefined,
					p.attackTime >= 0 ? p.attackKind : selectedArrow.current,
					activeGun,
					false,
					p.guarding ? "guard" : p.swordAction,
					p.mageAction,
					p.engineerAction,
					aimTilt
				);
				ctx.restore();
				if (
					role === "engineer" &&
					p.techPending &&
					p.attackTime >= ENGINEER_MOVES[p.engineerAction].release
				) {
					p.techPending = false;
					const techFacing = p.attackFacing;
					const cast = createEngineerCast(
						p.engineerAction,
						p.x,
						FIELD_FLOOR - p.height,
						p.attackFacing,
						targets.current,
						(target, hx, hy) => {
							applyArrowHit(
								targets.current,
								target,
								"normal",
								techFacing
							);
							impacts.current.push(
								createEngineerImpact(hx, hy, Math.floor(now))
							);
							Object.assign(feedback, { shake: 0.04, amp: 1 });
						},
						rigStatusActor(actor.pose),
						Math.floor(now),
						presentation === "game" ? bounds : undefined,
						view
					);
					impacts.current.push(...cast.effects);
					if (cast.barrier) engineerBarriers.push(cast.barrier);
				}
				if (role === "swordsman" && (p.ragePending || rageEffect)) {
					const body = rigStatusActor(actor.pose);
					if (p.ragePending) {
						p.ragePending = false;
						rageEffect = createBodyStatus(
							"rage",
							p.x,
							FIELD_FLOOR - p.height,
							p.facing,
							RAGE_DURATION,
							body,
							Math.floor(now),
							2
						);
						impacts.current.push(rageEffect);
						if (p.height === 0)
							impacts.current.push(
								createBodyStatus(
									"rage-ground",
									p.x,
									FIELD_FLOOR,
									p.facing,
									0.7,
									body,
									Math.floor(now),
									2
								)
							);
					}
					if (rageEffect) {
						rageEffect.follow(
							p.x + p.facing * actor.rootOffset[0],
							FIELD_FLOOR - p.height + actor.rootOffset[1],
							p.facing,
							body,
							p.height === 0
						);
						if (rageEffect.done()) rageEffect = null;
					}
				}
				if (swordEffectStart) {
					const effect = createSwordEffect(
						p.x,
						FIELD_FLOOR - p.height,
						p.attackFacing,
						Math.floor(now),
						p.swordAction,
						swordTimeScale
					);
					impacts.current.push(effect);
					if (p.swordAction === "spin")
						rangedSwords.push({
							effect,
							hit: new Set(),
							direction: p.attackFacing,
						});
				}
				rangedSwords = rangedSwords.filter(
					(shot) => !shot.effect.done()
				);
				for (const shot of rangedSwords) {
					for (const target of shot.effect.targetsTouched(
						targets.current
					)) {
						if (shot.hit.has(target)) continue;
						shot.hit.add(target);
						applyArrowHit(
							targets.current,
							target,
							"normal",
							shot.direction
						);
						impacts.current.push(
							createArrowImpact(
								target.x - shot.direction * 10,
								FIELD_FLOOR - 44,
								shot.direction,
								target.hits
							)
						);
						Object.assign(feedback, { shake: 0.1, amp: 1 });
					}
				}

				for (const hitIndex of swordHits) {
					for (const target of swordTargetsInReach(
						p.x,
						p.attackFacing,
						p.height,
						targets.current,
						p.swordAction
					)) {
						applyArrowHit(
							targets.current,
							target,
							"normal",
							p.attackFacing
						);
						impacts.current.push(
							createArrowImpact(
								target.x - p.attackFacing * 10,
								FIELD_FLOOR - 44,
								p.attackFacing,
								target.hits + hitIndex
							)
						);
						Object.assign(feedback, {
							shake: p.swordAction === "cleave" ? 0.16 : 0.07,
							amp: p.swordAction === "cleave" ? 2 : 1,
						});
					}
				}

				if (fire && role === "archer") {
					const hand = actor.joints.handN;
					const shot: FlyingArrow = {
						x: p.x + p.facing * (hand[0] * 2 + 20),
						y: FIELD_FLOOR - p.height + hand[1] * 2,
						direction: p.facing,
						age: 0,
						kind: p.attackKind,
					};
					if (p.height > 0) {
						const aim = aimAtTarget(
							shot.x,
							shot.y,
							p.facing,
							airAim?.target ? [airAim.target] : targets.current,
							Infinity
						);
						if (aim.target) {
							shot.angle = aim.angle;
							shot.direction = aim.direction;
						}
					}

					const collision = findRangedHit(
						shot.x,
						shot.y,
						shot.x,
						shot.y,
						targets.current
					);
					if (collision) hit(collision, shot.kind);
					else arrows.current.push(shot);
				}
				for (const index of firedShots) {
					if (p.attackWeapon === "launcher") {
						feedback.shake = rocketLauncher.act.hits[0].shake ?? 0;
						feedback.amp = rocketLauncher.act.hits[0].amp ?? 0;
					}
					const muzzle = actor.joints.gunMuzzle;
					const shot: FlyingBullet = {
						x:
							p.x +
							p.facing * (muzzle[0] * 2 + actor.rootOffset[0]),
						y:
							FIELD_FLOOR -
							p.height +
							muzzle[1] * 2 +
							actor.rootOffset[1],
						direction: p.facing,
						age: 0,
						index,
						weapon: p.attackWeapon,
					};
					if (p.height > 0 && shot.weapon !== "homing") {
						const aim = aimAtTarget(
							shot.x,
							shot.y,
							p.facing,
							airAim?.target ? [airAim.target] : targets.current,
							Infinity
						);
						if (aim.target) {
							shot.angle = aim.angle;
							shot.direction = aim.direction;
						}
					}

					if (shot.weapon === "homing") {
						const deployment =
							mortars.current[mortars.current.length - 1];
						if (!deployment) continue;
						const launch = mortarMuzzle(deployment);
						shot.x = launch.x;
						shot.y = launch.y;
						shot.direction = deployment.facing;
						const target = targets.current
							.filter(
								(target) =>
									(target.x - p.x) * shot.direction > 0
							)
							.sort(
								(a, b) =>
									Math.abs(a.x - p.x) - Math.abs(b.x - p.x)
							)[0];
						impacts.current.push(
							createHomingAttack(
								shot.x,
								shot.y,
								target?.x ??
									screenEdge(shot.x, shot.direction, view),
								shot.direction,
								Math.floor(now),
								() => {
									if (!target) return;
									applyArrowHit(
										targets.current,
										target,
										"explosive",
										shot.direction
									);
									Object.assign(feedback, {
										freeze: 0,
										shake: 0.25,
										amp: 2,
									});
								},
								!!target
							)
						);
						continue;
					}

					if (shot.weapon === "gatling") {
						if (!gatlingMuzzle || gatlingMuzzle.done()) {
							gatlingMuzzle = createGatlingMuzzle(
								shot.x,
								shot.y,
								shot.direction,
								Math.floor(now)
							);
							impacts.current.push(gatlingMuzzle);
						}
					} else
						impacts.current.push(
							createGunEffect(
								shot.x,
								shot.y,
								shot.direction,
								Math.floor(now),
								false,
								shot.weapon,
								shot.angle
							)
						);
					const collision = findRangedHit(
						shot.x,
						shot.y,
						shot.x,
						shot.y,
						targets.current
					);
					if (collision) {
						Object.assign(
							feedback,
							gunHitFeedback(shot.weapon, index)
						);
						applyArrowHit(
							targets.current,
							collision.target,
							shot.weapon === "launcher" ? "explosive" : "normal",
							shot.direction
						);
						impacts.current.push(
							createGunEffect(
								collision.x,
								collision.y,
								shot.direction,
								collision.target.hits,
								true,
								shot.weapon
							)
						);
					} else bullets.current.push(shot);
				}
				if (gatlingMuzzle) {
					if (
						p.attackWeapon === "gatling" &&
						p.attackTime >= 0.2 &&
						p.attackTime < 1.2
					) {
						const muzzle = actor.joints.gunMuzzle;
						gatlingMuzzle.place(
							p.x +
								p.facing *
									(muzzle[0] * 2 + actor.rootOffset[0]),
							FIELD_FLOOR -
								p.height +
								muzzle[1] * 2 +
								actor.rootOffset[1],
							p.facing,
							aimTilt ?? 0
						);
					} else gatlingMuzzle.stop();
					if (gatlingMuzzle.done()) gatlingMuzzle = null;
				}

				for (const shot of bullets.current) {
					if (shot.weapon === "launcher") drawFlyingRocket(ctx, shot);
					else drawFlyingBullet(ctx, shot);
				}
				for (const shot of arrows.current) drawFlyingArrow(ctx, shot);
				for (const shot of guardThreats)
					drawGuardThreat(
						ctx,
						shot,
						p.guarding && shot.direction * p.facing < 0
							? p.x + p.facing * 28
							: role === "engineer"
								? barrierContact(
										shot.sourceX,
										p.x,
										shot.y,
										engineerBarriers
									)
								: undefined
					);
				drawArrowImpacts(
					ctx,
					impacts.current,
					combatViewBounds(camera)
				);
				ctx.restore();
				world?.drawFront(ctx);
				ctx.restore();
			}
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(frame);
			reset();
			window.removeEventListener("keydown", down);
			window.removeEventListener("keyup", up);
			window.removeEventListener("blur", reset);
			document.removeEventListener("visibilitychange", hidden);
		};
	}, [
		role,
		presentation,
		bounds,
		view,
		world,
		interactive,
		chooseArrow,
		fireGun,
		startSword,
		startEngineer,
		onEngineerActionChange,
		startGuard,
		stopGuard,
		startMage,
		onMageActionChange,
		onGunWeaponChange,
		onSwordActionChange,
		onCycleRole,
	]);
	return (
		<section
			className={
				presentation === "game"
					? "h-full w-full bg-[#071218]"
					: "mb-6 overflow-hidden rounded-lg border border-[#52684e] bg-[#14232b]"
			}
		>
			{presentation === "studio" && (
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#354c42] px-5 py-3">
					<h2 className="text-sm text-[#d0ddbe]">
						活动场地 · {HEROES[role].title}
					</h2>
					<span className="text-xs text-[#9db494]">
						{status}
						{role === "archer"
							? ` · ${ARROW_TYPES[arrowKind].label}`
							: ""}
					</span>
				</div>
			)}
			{presentation === "studio" && role === "engineer" && (
				<div
					className="flex flex-wrap gap-2 border-b border-[#315f68] bg-[#142f39] px-5 py-3"
					aria-label="工程师科技技能"
				>
					{ENGINEER_ACTIONS.map((action) => (
						<button
							type="button"
							key={action}
							disabled={(techHud[action] ?? 0) > 0}
							onClick={() => startEngineer(action)}
							className={`rounded border px-3 py-1.5 text-sm disabled:opacity-50 ${engineerAction === action ? "border-[#8aebf0] bg-[#25505c] text-[#d4ffff]" : "border-[#3b6c7b] text-[#9fcbd3]"}`}
						>
							{ENGINEER_MOVES[action].key} ·{" "}
							{ENGINEER_MOVES[action].label}
							{(techHud[action] ?? 0) > 0
								? `（${techHud[action]}s）`
								: ""}
						</button>
					))}
					<button
						type="button"
						aria-pressed={guardTesting}
						onClick={() => {
							const enabled = !guardTest.current.enabled;
							guardTest.current.enabled = enabled;
							setGuardTesting(enabled);
							canvas.current?.focus({ preventScroll: true });
						}}
						className="rounded border border-[#5c8b95] px-3 py-1.5 text-sm"
					>
						来袭测试：{guardTesting ? "开" : "关"}
					</button>
					<select
						aria-label="工程师来袭攻击类型"
						value={threatKind}
						onChange={(event) => {
							guardTest.current.kind = event.target
								.value as ThreatKind;
							setThreatKind(event.target.value as ThreatKind);
						}}
						className="rounded border border-[#5c8b95] bg-[#14232b] px-2 text-sm"
					>
						<option value="arrow">箭矢</option>
						<option value="bullet">子弹</option>
						<option value="rocket">火箭</option>
						<option value="beam">光束</option>
					</select>
					<span className="text-xs text-[#95c1c6]">
						拦截 {guardStats.block} · 减伤 {guardStats.mitigate} ·
						受击 {guardStats.hit} · 伤害 {guardStats.damage}
					</span>
				</div>
			)}
			{presentation === "studio" && role === "mage" && (
				<div
					className="flex flex-wrap gap-2 border-b border-[#493954] bg-[#211d30] px-5 py-3"
					aria-label="法师奥术技能"
				>
					{MAGE_ACTIONS.map((action) => (
						<button
							type="button"
							key={action}
							onClick={() => startMage(action)}
							className={`rounded border px-3 py-1.5 text-sm ${mageAction === action ? "border-[#c7a5fa] bg-[#49345f] text-[#efddff]" : "border-[#605071] text-[#c1aed4] hover:bg-[#352840]"}`}
						>
							{MAGE_MOVES[action].key} ·{" "}
							{MAGE_MOVES[action].label}
						</button>
					))}
				</div>
			)}
			{presentation === "studio" && role === "swordsman" && (
				<div
					className="flex flex-wrap gap-2 border-b border-[#354c42] bg-[#16282c] px-5 py-3"
					aria-label="武器大师技能"
				>
					{SWORD_ACTIONS.map((action) => (
						<button
							type="button"
							key={action}
							onClick={() => startSword(action)}
							className={`rounded border px-3 py-1.5 text-sm ${swordAction === action ? "border-[#9fc7dc] bg-[#2d4554] text-[#d2e8f0]" : "border-[#405564] text-[#a5bbc7] hover:bg-[#263c49]"}`}
						>
							{SWORD_MOVES[action].key} ·{" "}
							{SWORD_MOVES[action].label}
						</button>
					))}
				</div>
			)}
			{presentation === "studio" && role === "swordsman" && (
				<div
					className="flex flex-wrap items-center gap-2 border-b border-[#354c42] px-5 py-3"
					aria-label="剑御格挡训练"
				>
					<button
						type="button"
						onClick={() => startSword("rage")}
						disabled={rageHud.cooldown > 0}
						className="rounded border border-[#b96567] bg-[#4e282e] px-3 py-1.5 text-sm text-[#ffd5cc] disabled:opacity-60"
					>
						R · 狂怒
						{rageHud.remaining > 0
							? `（${rageHud.remaining}s · 攻速 +25%）`
							: rageHud.cooldown > 0
								? `（冷却 ${rageHud.cooldown}s）`
								: "（6s）"}
					</button>
					<button
						type="button"
						onPointerDown={(event) => {
							event.currentTarget.setPointerCapture(
								event.pointerId
							);
							startGuard();
						}}
						onPointerUp={stopGuard}
						onPointerCancel={stopGuard}
						onBlur={stopGuard}
						className="touch-none rounded border border-[#8eafc4] bg-[#263e4e] px-3 py-1.5 text-sm"
					>
						按住 H · 剑御（也可按住此按钮）
					</button>
					<button
						type="button"
						aria-pressed={guardTesting}
						onClick={() => {
							const enabled = !guardTest.current.enabled;
							guardTest.current.enabled = enabled;
							setGuardTesting(enabled);
							canvas.current?.focus({ preventScroll: true });
						}}
						className="rounded border border-[#657b77] px-3 py-1.5 text-sm"
					>
						来袭测试：{guardTesting ? "开" : "关"}
					</button>
					<select
						aria-label="来袭攻击类型"
						value={threatKind}
						onChange={(event) => {
							guardTest.current.kind = event.target
								.value as ThreatKind;
							setThreatKind(event.target.value as ThreatKind);
						}}
						className="rounded border border-[#657b77] bg-[#14232b] px-2 py-1.5 text-sm"
					>
						<option value="arrow">箭矢</option>
						<option value="bullet">子弹</option>
						<option value="rocket">火箭</option>
						<option value="beam">光束</option>
					</select>
					<span className="text-xs text-[#abc0ca]" role="status">
						格挡 {guardStats.block} · 招架 {guardStats.parry} · 减伤{" "}
						{guardStats.mitigate} · 受击 {guardStats.hit} · 累计伤害{" "}
						{guardStats.damage}
					</span>
					<span className="text-xs text-[#829ba9]">
						起手 0.2 秒完美招架 · 正面防御 · 火箭/光束减伤 60%
					</span>
				</div>
			)}
			{presentation === "studio" && role === "gunner" && (
				<div
					className="flex flex-wrap items-center gap-2 border-b border-[#354c42] bg-[#16282c] px-5 py-3"
					aria-label="枪手攻击与技能"
				>
					<button
						type="button"
						onClick={() => fireGun("pistol")}
						className="rounded border border-[#3d5048] px-3 py-1.5 text-sm hover:bg-[#263b34]"
					>
						J · 手枪射击
					</button>
					<button
						type="button"
						onClick={() => fireGun("launcher")}
						disabled={gunWeapon !== "pistol"}
						className="rounded border border-[#d7b78b] bg-[#4b3d2d] px-3 py-1.5 text-sm text-[#ffe3b4] disabled:opacity-60"
					>
						K · 火箭炮技能
						{gunWeapon === "launcher" ? "（发射中）" : ""}
					</button>
					<button
						type="button"
						onClick={() => fireGun("gatling")}
						disabled={gunWeapon !== "pistol"}
						className="rounded border border-[#c3b077] bg-[#3b4038] px-3 py-1.5 text-sm text-[#f2e2b8] disabled:opacity-60"
					>
						L · 加特林扫射
						{gunWeapon === "gatling" ? "（扫射中）" : ""}
					</button>
					<button
						type="button"
						onClick={() => fireGun("homing")}
						disabled={gunWeapon !== "pistol"}
						className="rounded border border-[#82b4a2] bg-[#2c403b] px-3 py-1.5 text-sm text-[#c6f1df] disabled:opacity-60"
					>
						U · 追踪导弹（三发）
						{gunWeapon === "homing" ? "（锁定发射）" : ""}
					</button>
					<span className="text-xs text-[#a8b6a8]">
						技能结束后自动收起，换回手枪
					</span>
				</div>
			)}
			{presentation === "studio" && role === "archer" && (
				<div
					className="flex flex-wrap gap-2 border-b border-[#354c42] bg-[#16282c] px-5 py-3"
					aria-label="箭矢类型"
				>
					{ARROW_ORDER.map((kind) => (
						<button
							key={kind}
							type="button"
							aria-pressed={arrowKind === kind}
							onClick={() => chooseArrow(kind)}
							title={ARROW_TYPES[kind].description}
							className={`rounded border px-3 py-1.5 text-sm ${arrowKind === kind ? "border-[#a6b79c] bg-[#33463b]" : "border-[#3d5048] hover:bg-[#263b34]"}`}
							style={{ color: ARROW_TYPES[kind].color }}
						>
							{ARROW_TYPES[kind].key} · {ARROW_TYPES[kind].label}
						</button>
					))}
				</div>
			)}
			<div
				className={
					presentation === "game"
						? "relative h-full w-full"
						: "relative"
				}
			>
				<canvas
					ref={canvas}
					width={480}
					height={228}
					tabIndex={0}
					aria-label={`角色移动场地，A 向左，D 向右，按住 Shift 跑步，空格二段跳，Tab 切换角色${role === "gunner" ? "，J 手枪射击，K 火箭炮技能，L 加特林扫射，U 追踪导弹" : role === "archer" ? "，J 射箭，数字键 1 到 4 切换箭矢" : role === "swordsman" ? "，J 斜斩，K 冲刺斩，L 十字双斩，U 重劈，I 突刺，O 回旋斩，按住 H 格挡，R 狂怒" : role === "engineer" ? "，J 腕炮，K EMP，L 激光栅栏，U 力场，I 牵引，O 跃迁" : role === "mage" ? "，J 魔法飞弹，K 奥术光束，L 飞弹群，U 闪现，I 法力爆发，O 落星" : ""}`}
					className={
						presentation === "game"
							? "block h-full w-full object-contain outline-none [image-rendering:pixelated]"
							: "block w-full outline-none [image-rendering:pixelated] focus-visible:ring-2 focus-visible:ring-[#a4b981] focus-visible:ring-inset"
					}
				/>
				<FieldOverlay
					role={role}
					arrow={arrowKind}
					runtime={player}
					interactive={interactive}
					onSkill={activateSkill}
					onGuardEnd={stopGuard}
				/>
			</div>
			{presentation === "studio" && (
				<p className="border-t border-[#354c42] px-5 py-3 text-sm text-[#afbfaf]">
					<kbd className="rounded border border-[#526451] px-2 py-0.5">
						A
					</kbd>{" "}
					向左　
					<kbd className="rounded border border-[#526451] px-2 py-0.5">
						D
					</kbd>{" "}
					向右　
					<span className="text-xs text-[#8c9e95]">
						Shift 跑步 · 空格二段跳 · Tab 换角色 ·{" "}
						{role === "archer"
							? "J 射箭 · 1–4 换箭 · "
							: role === "gunner"
								? "J 手枪 · K 火箭炮 · L 加特林 · U 追踪导弹 · "
								: role === "swordsman"
									? "J 斜斩 · K 冲刺 · L 双斩 · U 重劈 · I 突刺 · O 回旋 · 按住 H 格挡 · R 狂怒 · "
									: role === "mage"
										? "J 飞弹 · K 光束 · L 飞弹群 · U 闪现 · I 爆发 · O 落星 · "
										: role === "engineer"
											? "J 腕炮 · K EMP · L 栅栏 · U 力场 · I 牵引 · O 跃迁 · "
											: ""}
						下方可切换角色
					</span>
				</p>
			)}
		</section>
	);
}

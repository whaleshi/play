"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { accountApi, createArenaSocket, sendArena } from "../../lib/api";
import { ownsSkill, type Account } from "../../lib/duel/account";
import {
	EMPTY_INPUT,
	ROLES,
	type ClientMessage,
	type RoomSnapshot,
	type ServerMessage,
} from "../../lib/duel/protocol";
import { HEROES } from "../character-studio/catalog";
import { HERO_SKILLS } from "../character-studio/skill-catalog";
import { SkillIcon } from "../character-studio/skill-icons";
import { mergeSnapshot } from "../../lib/duel/snapshot";
import { BattleScene } from "./battle-scene";
import { WEATHER } from "../game/scene-selection";
const button =
	"border border-[#476575] bg-[#15303d] px-5 py-3 text-sm text-[#e6f0e7] transition hover:bg-[#254656] disabled:cursor-not-allowed disabled:opacity-40";
const inputStyle =
	"w-full border border-[#3a5665] bg-[#081520] px-4 py-3 text-[#e5efe7] outline-none focus:border-[#91cfbd]";
type Resume = { code: string; self: string; token: string };
export function PlayPage() {
	const [account, setAccount] = useState<Account | null>(null),
		[checking, setChecking] = useState(true),
		[register, setRegister] = useState(false),
		[busy, setBusy] = useState(false),
		[error, setError] = useState("");
	const role = "archer";
	const [code, setCode] = useState(""),
		[join, setJoin] = useState(false),
		[room, setRoom] = useState<RoomSnapshot | null>(null),
		[self, setSelf] = useState(""),
		[connected, setConnected] = useState(false),
		[latency, setLatency] = useState(0);
	const snapshot = useRef<RoomSnapshot | null>(null),
		socket = useRef<WebSocket | null>(null),
		resume = useRef<Resume | null>(null),
		pending = useRef<ClientMessage | null>(null),
		seq = useRef(0),
		pointerGuard = useRef(false);
	const send = useCallback((m: ClientMessage) => {
		if (socket.current) sendArena(socket.current, m);
	}, []);
	useEffect(() => {
		let active = true;
		accountApi
			.current()
			.then((a) => {
				if (active) setAccount(a);
			})
			.catch((e) => {
				if (active) setError(e.message);
			})
			.finally(() => {
				if (active) setChecking(false);
			});
		return () => {
			active = false;
		};
	}, []);
	useEffect(() => {
		if (!account) return;
		let stopped = false,
			timer: ReturnType<typeof setTimeout>,
			attempt = 0,
			lastHudAt = 0;
		try {
			resume.current = JSON.parse(
				sessionStorage.getItem("pixel-room") ?? "null"
			);
		} catch {
			resume.current = null;
		}
		const connect = () => {
			const ws = createArenaSocket();
			socket.current = ws;
			ws.onopen = () => {
				attempt = 0;
				seq.current = 0;
				setConnected(true);
				setError("");
				if (resume.current)
					sendArena(ws, {
						type: "resume",
						code: resume.current.code,
						token: resume.current.token,
					});
				else if (pending.current) {
					sendArena(ws, pending.current);
					pending.current = null;
				}
			};
			ws.onmessage = (e) => {
				let m: ServerMessage;
				try {
					m = JSON.parse(e.data);
				} catch {
					return;
				}
				if (m.type === "welcome") {
					const value = {
						code: m.code,
						self: m.self,
						token: m.token,
					};
					resume.current = value;
					sessionStorage.setItem("pixel-room", JSON.stringify(value));
					setSelf(m.self);
					setBusy(false);
				}
				if (m.type === "snapshot") {
					const previous = snapshot.current;
					const next = mergeSnapshot(previous, m.room);
					snapshot.current = next;
					const now = performance.now();
					if (
						now - lastHudAt >= 100 ||
						!previous ||
						previous.code !== next.code ||
						previous.round !== next.round ||
						previous.phase !== next.phase ||
						previous.players.length !== next.players.length ||
						previous.players.some(
							(p, i) => p.role !== next.players[i]?.role
						)
					) {
						lastHudAt = now;
						setRoom(next);
					}
					setBusy(false);
				}
				if (m.type === "pong")
					setLatency(Math.round(performance.now() - m.at));
				if (m.type === "error") {
					setError(m.message);
					setBusy(false);
					if (
						m.message.includes("会话已过期") ||
						m.message.includes("房间已关闭")
					) {
						resume.current = null;
						sessionStorage.removeItem("pixel-room");
						snapshot.current = null;
						setRoom(null);
					}
				}
			};
			ws.onerror = () => {
				if (!stopped)
					setError("无法连接对战服务器，请确认服务正在运行");
			};
			ws.onclose = (e) => {
				if (stopped) return;
				setConnected(false);
				if (e.code === 4003) {
					setAccount(null);
					setError("登录已过期，请重新登录");
					resume.current = null;
					sessionStorage.removeItem("pixel-room");
					snapshot.current = null;
					setRoom(null);
					return;
				}
				if (!stopped && e.code !== 4001) {
					timer = setTimeout(
						connect,
						Math.min(500 * 2 ** attempt++, 5000)
					);
				} else if (e.code === 4001)
					setError("此房间已在另一个窗口恢复");
			};
		};
		connect();
		const heartbeat = setInterval(
			() => send({ type: "ping", at: performance.now() }),
			5000
		);
		return () => {
			stopped = true;
			clearTimeout(timer);
			clearInterval(heartbeat);
			socket.current?.close();
			socket.current = null;
		};
	}, [account, send]);
	const me = room?.players.find((p) => p.id === self),
		enemy = room?.players.find((p) => p.id !== self),
		active = room && !["waiting", "finished"].includes(room.phase);
	useEffect(() => {
		if (!account || !snapshot.current) return;
		const held = new Set<string>();
		const update = () =>
			send({
				type: "input",
				seq: seq.current++,
				input: {
					left: held.has("a"),
					right: held.has("d"),
					run: held.has("shift"),
					guard: held.has("h") || pointerGuard.current,
				},
			});
		const down = (e: KeyboardEvent) => {
			if (
				(e.target as HTMLElement)?.closest(
					"input,textarea,select,[contenteditable=true]"
				)
			)
				return;
			const k = e.key.toLowerCase();
			if (
				[
					"a",
					"d",
					"shift",
					" ",
					"h",
					"j",
					"k",
					"l",
					"u",
					"i",
					"o",
					"r",
					"tab",
					"1",
					"2",
					"3",
					"4",
				].includes(k)
			)
				e.preventDefault();
			if (e.repeat) return;
			held.add(k);
			update();
			if (k === " ") send({ type: "jump" });
			const p = snapshot.current?.players.find(
				(p) => p.id === resume.current?.self
			);
			if (!p) return;
			if (k === "tab") {
				const owned = ROLES.filter((r) => account?.roles.includes(r));
				const current = p.pendingRole ?? p.role;
				const next = owned[(owned.indexOf(current) + 1) % owned.length];
				if (next) send({ type: "role", role: next });
				return;
			}
			const skill = HERO_SKILLS[p.role].find(
				(s) => s.key.toLowerCase() === k
			);
			if (skill && ownsSkill(account, p.role, skill.id))
				send({ type: "cast", skill: skill.id });
		};
		const up = (e: KeyboardEvent) => {
			held.delete(e.key.toLowerCase());
			update();
		};
		const blur = () => {
			pointerGuard.current = false;
			held.clear();
			send({
				type: "input",
				seq: seq.current++,
				input: { ...EMPTY_INPUT },
			});
		};
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		window.addEventListener("blur", blur);
		return () => {
			blur();
			window.removeEventListener("keydown", down);
			window.removeEventListener("keyup", up);
			window.removeEventListener("blur", blur);
		};
	}, [account, room?.code, send]);
	const sceneReady = useCallback(
		(round: number) => send({ type: "scene-ready", round }),
		[send]
	);
	const leave = () => {
		send({ type: "leave" });
		resume.current = null;
		sessionStorage.removeItem("pixel-room");
		snapshot.current = null;
		setRoom(null);
		setSelf("");
		setError("");
		setBusy(false);
		void accountApi.current().then(setAccount);
	};
	const enter = () => {
		setError("");
		setBusy(true);
		const m: ClientMessage = join
			? {
					type: "join",
					code: code.trim().toUpperCase(),
					name: account!.name,
					role,
				}
			: { type: "create", name: account!.name, role };
		if (socket.current?.readyState === WebSocket.OPEN) send(m);
		else pending.current = m;
	};
	return (
		<main
			className={`${room ? "flex h-dvh flex-col overflow-hidden" : "min-h-dvh"} bg-[#08121f] text-[#c7d9df]`}
		>
			<header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#294250] px-5 py-4">
				<Link
					href="/"
					className="text-lg font-semibold tracking-widest text-[#e7ebd8]"
				>
					像素远征
				</Link>
				<div className="flex items-center gap-4 text-sm">
					{account && (
						<>
							<span>
								{account.name} · {account.wins} 胜 /{" "}
								{account.losses} 负
							</span>
							<span
								className={
									connected
										? "text-emerald-300"
										: "text-amber-200"
								}
							>
								{connected ? `已连接 ${latency} ms` : "连接中…"}
							</span>
							<button
								onClick={async () => {
									leave();
									await accountApi.logout();
									setAccount(null);
									setError("");
								}}
								className="text-[#8aa5b4]"
							>
								退出账号
							</button>
						</>
					)}
				</div>
			</header>
			{error && (
				<div
					role="alert"
					className="border-b border-[#714b43] bg-[#3c2426] px-5 py-3 text-sm text-[#ffd5bd]"
				>
					{error}
				</div>
			)}
			{checking ? (
				<div className="p-12 text-center">正在读取存档…</div>
			) : !account ? (
				<section className="mx-auto mt-16 max-w-sm border border-[#355263] bg-[#0b1c2b] p-7 shadow-[0_0_80px_#20425344]">
					<p className="text-xs tracking-[.3em] text-[#82cbb8]">
						PIXEL EXPEDITION
					</p>
					<h1 className="mt-3 text-2xl font-semibold text-[#edf0de]">
						{register ? "创建冒险者账号" : "欢迎归来"}
					</h1>
					<p className="mt-3 text-sm leading-6 text-[#8ca7b5]">
						跨设备保存角色与技能。初始获得长弓游侠和普通箭。
					</p>
					<form
						className="mt-6 grid gap-4"
						onSubmit={async (e) => {
							e.preventDefault();
							setBusy(true);
							setError("");
							const data = new FormData(e.currentTarget);
							try {
								setAccount(
									await accountApi[
										register ? "register" : "login"
									](
										String(data.get("username")),
										String(data.get("password"))
									)
								);
							} catch (err) {
								setError((err as Error).message);
							} finally {
								setBusy(false);
							}
						}}
					>
						<label className="grid gap-2 text-sm">
							账号
							<input
								className={inputStyle}
								name="username"
								autoComplete="username"
								minLength={3}
								maxLength={20}
								required
								placeholder="3–20 位字母、数字或下划线"
							/>
						</label>
						<label className="grid gap-2 text-sm">
							密码
							<input
								className={inputStyle}
								name="password"
								type="password"
								autoComplete={
									register
										? "new-password"
										: "current-password"
								}
								minLength={8}
								maxLength={128}
								required
								placeholder="至少 8 位"
							/>
						</label>
						<button className={button} disabled={busy}>
							{busy
								? "正在处理…"
								: register
									? "注册并进入"
									: "登录"}
						</button>
					</form>
					<button
						className="mt-5 text-sm text-[#86c6c9]"
						onClick={() => {
							setRegister(!register);
							setError("");
						}}
					>
						{register ? "已有账号，去登录" : "没有账号，创建一个"}
					</button>
				</section>
			) : !room ? (
				<section className="mx-auto max-w-4xl px-6 py-12">
					<p className="text-xs tracking-[.3em] text-[#78c7c4]">
						DUEL / 双人对战
					</p>
					<h1 className="mt-3 text-3xl font-semibold text-[#edf0de]">
						准备好迎战了吗
					</h1>
					<p className="mt-3 text-[#8ba7b5]">
						创建房间，把房间码发给朋友；双方准备后开始对战。
					</p>
					<p className="mt-6 text-sm text-[#aec7c5]">
						默认使用弓箭手进入。对战中按 Tab
						或点击角色按钮，切换已拥有的角色。
					</p>
					<div className="mt-9 flex gap-3">
						<button
							className={button}
							onClick={() => setJoin(false)}
							aria-pressed={!join}
						>
							创建房间
						</button>
						<button
							className={button}
							onClick={() => setJoin(true)}
							aria-pressed={join}
						>
							加入房间
						</button>
					</div>
					<div className="mt-5 flex max-w-lg gap-3">
						{join && (
							<input
								aria-label="房间码"
								className={inputStyle}
								value={code}
								onChange={(e) =>
									setCode(
										e.target.value
											.toUpperCase()
											.replace(/[^A-Z0-9]/g, "")
											.slice(0, 6)
									)
								}
								placeholder="输入 6 位房间码"
							/>
						)}
						<button
							className={`${button} shrink-0`}
							disabled={
								busy ||
								!connected ||
								(join && code.length !== 6)
							}
							onClick={enter}
						>
							{busy
								? "正在连接…"
								: join
									? "加入对战"
									: "创建双人房间"}
						</button>
					</div>
				</section>
			) : (
				<>
					<div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
						<div>
							房间{" "}
							<strong className="ml-2 tracking-[.2em] text-[#e6e6be]">
								{room.code}
							</strong>
							<button
								className="ml-4 text-[#8fcbcb]"
								onClick={async () => {
									try {
										if (!navigator.clipboard?.writeText)
											throw Error();
										await navigator.clipboard.writeText(
											room.code
										);
									} catch {
										setError(
											`请选中房间码 ${room.code} 后手动复制`
										);
									}
								}}
							>
								复制房间码
							</button>
						</div>
						<span>
							{WEATHER[room.weather]} ·{" "}
							{room.phase === "waiting"
								? "等待双方准备"
								: room.phase === "finished"
									? "本局结束"
									: `第 ${room.round} 局`}
						</span>
						<button onClick={leave} className="text-[#e8ad98]">
							离开房间
						</button>
					</div>
					<div className="relative mx-auto min-h-0 w-full flex-1 overflow-hidden border-y border-[#294250] bg-[#0d1c2a]">
						<BattleScene
							key={`${room.code}:${room.round}:${room.seed}`}
							room={room}
							snapshot={snapshot}
							onReady={sceneReady}
						/>
						<div className="pointer-events-none absolute inset-x-5 top-5 flex justify-between gap-10">
							{[me, enemy].map((p, i) => (
								<div
									key={i}
									className="w-[min(35%,320px)] bg-[#08141ddc] p-3"
								>
									<div className="mb-2 flex justify-between text-sm">
										<span>
											{p
												? `${p.name} · ${HEROES[p.role].name}`
												: "等待另一位玩家"}
										</span>
										<span>
											{p ? `${p.hp} / ${p.maxHp}` : ""}
										</span>
									</div>
									<div className="h-2 bg-[#243746]">
										<div
											className="h-full transition-[width]"
											style={{
												width: `${p ? (p.hp / p.maxHp) * 100 : 0}%`,
												background: i
													? "#d17c76"
													: "#85c8b4",
											}}
										/>
									</div>
								</div>
							))}
						</div>
						{(!active ||
							room.phase === "paused" ||
							room.phase === "countdown") && (
							<div className="absolute inset-0 flex items-center justify-center bg-[#06121b8c]">
								<div className="max-w-md border border-[#476274] bg-[#0a1c2bee] p-7 text-center">
									<h2 className="text-2xl text-[#ecebd5]">
										{room.phase === "countdown"
											? Math.ceil(room.countdown)
											: room.phase === "paused"
												? "等待重连"
												: room.phase === "finished"
													? room.winner === self
														? "胜利"
														: "本局结束"
													: "双人对战"}
									</h2>
									<p className="mt-3 text-sm text-[#9db5c1]">
										{room.reason ||
											(enemy
												? "双方准备后即将开战"
												: "把房间码分享给朋友，等待对方加入")}
									</p>
									{!active && (
										<>
											<div className="my-5 grid gap-3 text-left">
												{room.players.map((p) => (
													<div
														key={p.id}
														className="flex justify-between gap-5"
													>
														<span>
															{p.name} ·{" "}
															{
																HEROES[p.role]
																	.title
															}
														</span>
														<span>
															{!p.online
																? "已断线"
																: p.ready
																	? "已准备"
																	: "未准备"}
														</span>
													</div>
												))}
											</div>
											<button
												className={button}
												disabled={!connected}
												onClick={() =>
													send({
														type: "ready",
														ready: !me?.ready,
													})
												}
											>
												{me?.ready
													? "取消准备"
													: room.phase === "finished"
														? "准备下一局"
														: "准备战斗"}
											</button>
										</>
									)}
								</div>
							</div>
						)}
						{me && (
							<div className="absolute bottom-4 left-4 max-w-[36%] rounded border border-[#466677] bg-[#081923ed] p-2">
								<p className="mb-2 text-xs text-[#a8c9c9]">
									Tab 切换角色
									{me.pendingRole
										? ` · 动作结束后切换为${HEROES[me.pendingRole].name}`
										: ""}
								</p>
								<div className="flex flex-wrap gap-1">
									{ROLES.filter((r) =>
										account.roles.includes(r)
									).map((r) => (
										<button
											key={r}
											aria-pressed={me.role === r}
											onClick={() =>
												send({ type: "role", role: r })
											}
											className={`border px-2 py-2 text-xs ${me.role === r ? "border-[#a5dbcf] bg-[#28535b] text-white" : "border-[#36505e] bg-[#102633] text-[#aec2cb]"}`}
										>
											{HEROES[r].name}
										</button>
									))}
								</div>
							</div>
						)}
						<div className="absolute right-4 bottom-4 flex max-w-[58%] flex-wrap justify-end gap-2">
							{me &&
								HERO_SKILLS[me.role]
									.filter((s) =>
										ownsSkill(account, me.role, s.id)
									)
									.map((s) => {
										const cooldown =
											me.cooldowns[s.id] ?? 0;
										const remaining =
											cooldown > 0
												? cooldown
												: me.skill === s.id &&
													  me.attackTime >= 0
													? Math.max(
															0,
															s.duration -
																me.attackTime
														)
													: 0;
										return (
											<button
												key={s.id}
												disabled={
													room.phase !== "playing" ||
													remaining > 0
												}
												onPointerDown={(e) => {
													if (s.mode !== "hold")
														return;
													e.currentTarget.setPointerCapture(
														e.pointerId
													);
													pointerGuard.current = true;
													send({
														type: "input",
														seq: seq.current++,
														input: {
															...EMPTY_INPUT,
															guard: true,
														},
													});
												}}
												onPointerUp={() => {
													if (s.mode !== "hold")
														return;
													pointerGuard.current = false;
													send({
														type: "input",
														seq: seq.current++,
														input: {
															...EMPTY_INPUT,
														},
													});
												}}
												onPointerCancel={() => {
													if (s.mode !== "hold")
														return;
													pointerGuard.current = false;
													send({
														type: "input",
														seq: seq.current++,
														input: {
															...EMPTY_INPUT,
														},
													});
												}}
												onClick={() => {
													if (s.mode !== "hold")
														send({
															type: "cast",
															skill: s.id,
														});
												}}
												title={`${s.label}：${s.description} 冷却 ${s.cooldown} 秒`}
												className="relative w-20 border border-[#618697] bg-[#0c2130] p-1 text-xs text-[#e2ebdf] disabled:cursor-default"
											>
												<span className="absolute top-1 left-1 bg-[#07121dcc] px-1">
													{s.key}
												</span>
												<SkillIcon
													skill={s}
													className="h-16 w-full"
												/>
												{remaining > 0 && (
													<span className="absolute inset-x-0 top-0 flex h-[70px] items-center justify-center bg-[#08121bb3] text-xl font-semibold">
														{remaining.toFixed(1)}
													</span>
												)}
												<span className="block py-1">
													{s.short}
												</span>
											</button>
										);
									})}
						</div>
					</div>
					<footer className="shrink-0 px-5 py-4 text-sm text-[#8aa6b5]">
						A / D 移动 · Shift 奔跑 · 空格二段跳 · J 攻击 ·
						生命值归零结束本局
					</footer>
				</>
			)}
		</main>
	);
}

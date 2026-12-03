import type { Account } from "../duel/account";
import { ownsSkill } from "../duel/account";
import { sessionAccount, saveMatch } from "./accounts";
import { randomUUID, randomInt } from "node:crypto";
import type { Server } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { DuelRoom, type Seat } from "./duel-engine";
import {
	ROLES,
	type ClientMessage,
	type ServerMessage,
	type Role,
} from "../duel/protocol";
export function parseClientMessage(value: unknown): ClientMessage | null {
	if (!value || typeof value !== "object") return null;
	const v = value as Record<string, unknown>;
	const text = (key: string, max: number) =>
		typeof v[key] === "string" && (v[key] as string).length <= max;
	const role = ROLES.includes(v.role as Role);
	switch (v.type) {
		case "create":
			return text("name", 24) && role
				? {
						type: "create",
						name:
							(v.name as string).trim().slice(0, 16) || "冒险者",
						role: v.role as Role,
					}
				: null;
		case "join":
			return text("code", 6) && text("name", 24) && role
				? {
						type: "join",
						code: (v.code as string).trim().toUpperCase(),
						name:
							(v.name as string).trim().slice(0, 16) || "冒险者",
						role: v.role as Role,
					}
				: null;
		case "resume":
			return text("code", 6) && text("token", 80)
				? {
						type: "resume",
						code: v.code as string,
						token: v.token as string,
					}
				: null;
		case "scene-ready":
			return typeof v.round === "number" &&
				Number.isSafeInteger(v.round) &&
				v.round >= 1
				? { type: "scene-ready", round: v.round }
				: null;
		case "ready":
			return typeof v.ready === "boolean"
				? { type: "ready", ready: v.ready }
				: null;
		case "role":
			return role ? { type: "role", role: v.role as Role } : null;
		case "cast":
			return text("skill", 24)
				? { type: "cast", skill: v.skill as string }
				: null;
		case "input": {
			const i = v.input as Record<string, unknown> | undefined;
			return typeof v.seq === "number" &&
				Number.isSafeInteger(v.seq) &&
				v.seq >= 0 &&
				i &&
				["left", "right", "run", "guard"].every(
					(k) => typeof i[k] === "boolean"
				)
				? {
						type: "input",
						seq: v.seq,
						input: {
							left: i.left as boolean,
							right: i.right as boolean,
							run: i.run as boolean,
							guard: i.guard as boolean,
						},
					}
				: null;
		}
		case "jump":
		case "leave":
			return { type: v.type };
		case "ping":
			return typeof v.at === "number" && Number.isFinite(v.at)
				? { type: "ping", at: v.at }
				: null;
		default:
			return null;
	}
}
type Member = { room: DuelRoom; seat: Seat; socket: WebSocket };
export function attachDuelServer(
	server: Server,
	authenticate = sessionAccount
) {
	const accounts = new WeakMap<WebSocket, Account>();
	const sessionCookies = new WeakMap<WebSocket, string | undefined>();
	const matchIds = new WeakMap<
		DuelRoom,
		{ round: number; id: string; saved: boolean }
	>();
	const persist = (room: DuelRoom) => {
		let match = matchIds.get(room);
		if (!match || match.round !== room.state.round) {
			match = { round: room.state.round, id: randomUUID(), saved: false };
			matchIds.set(room, match);
		}
		if (
			room.state.phase !== "finished" ||
			!room.state.winner ||
			match.saved
		)
			return;
		const winner = room.seats.find(
				(s) => s.fighter.id === room.state.winner
			),
			loser = room.seats.find((s) => s.fighter.id !== room.state.winner);
		if (!winner?.userId || !loser?.userId) return;
		match.saved = true;
		void saveMatch(
			room.state.code,
			winner.userId,
			loser.userId,
			JSON.stringify({
				round: room.state.round,
				reason: room.state.reason,
			}),
			match.id
		).catch((e) => {
			match.saved = false;
			console.error("战绩保存失败", e.message);
		});
	};
	const wss = new WebSocketServer({
		noServer: true,
		maxPayload: 4096,
		perMessageDeflate: {
			threshold: 256,
			// Reuse the small dictionary across similar state frames.
			serverNoContextTakeover: false,
			serverMaxWindowBits: 12,
			clientNoContextTakeover: true,
			concurrencyLimit: 4,
			zlibDeflateOptions: { level: 3, memLevel: 4 },
		},
	});
	const rooms = new Map<string, { room: DuelRoom; activeAt: number }>(),
		members = new Map<WebSocket, Member>(),
		alive = new Set<WebSocket>();
	const eventCursors = new WeakMap<WebSocket, number>();
	const send = (ws: WebSocket, message: ServerMessage) => {
		if (ws.readyState !== WebSocket.OPEN || ws.bufferedAmount >= 16384)
			return false;
		// Keep the newest state for the next tick instead of queuing stale frames.
		if (message.type === "snapshot" && ws.bufferedAmount > 0) return false;
		ws.send(JSON.stringify(message));
		return true;
	};
	const broadcast = (room: DuelRoom) => {
		persist(room);
		for (const m of members.values()) {
			if (m.room !== room) continue;
			const cursor = eventCursors.get(m.socket) ?? 0;
			const events = room.state.events.filter((e) => e.id > cursor);
			if (
				send(m.socket, {
					type: "snapshot",
					room: { ...room.state, events },
				})
			)
				eventCursors.set(
					m.socket,
					room.state.events.at(-1)?.id ?? cursor
				);
		}
	};
	const detach = (ws: WebSocket, leave = false) => {
		const m = members.get(ws);
		if (!m) return;
		members.delete(ws);
		if (leave) {
			m.room.forfeit(m.seat.fighter.id);
			persist(m.room);
			m.room.seats = m.room.seats.filter((s) => s !== m.seat);
			m.room.state.players = m.room.seats.map((s) => s.fighter);
		} else m.room.disconnect(m.seat, Date.now());
		broadcast(m.room);
	};
	const bind = (ws: WebSocket, room: DuelRoom, seat: Seat) => {
		for (const old of members.values())
			if (old.seat === seat) {
				members.delete(old.socket);
				old.socket.close(4001, "新连接已恢复会话");
			}
		eventCursors.delete(ws);
		seat.userId = accounts.get(ws)!.id;
		members.set(ws, { room, seat, socket: ws });
		room.resume(seat);
		seat.seq = -1;
		send(ws, {
			type: "welcome",
			code: room.state.code,
			self: seat.fighter.id,
			token: seat.token,
		});
		broadcast(room);
	};
	wss.on("connection", (ws) => {
		alive.add(ws);
		ws.on("pong", () => alive.add(ws));
		ws.on("error", () => {});
		let windowAt = Date.now(),
			count = 0;
		ws.on("message", (raw) => {
			const now = Date.now();
			if (now - windowAt > 1000) {
				windowAt = now;
				count = 0;
			}
			if (++count > 100) {
				ws.close(1008, "指令过于频繁");
				return;
			}
			let message: ClientMessage | null = null;
			try {
				message = parseClientMessage(JSON.parse(raw.toString()));
			} catch {}
			if (!message) {
				send(ws, { type: "error", message: "无效的房间指令" });
				return;
			}
			if (message.type === "ping") {
				send(ws, { type: "pong", at: message.at });
				return;
			}
			try {
				const account = accounts.get(ws)!;
				if (
					(message.type === "create" ||
						message.type === "join" ||
						message.type === "role") &&
					!account.roles.includes(message.role)
				)
					throw Error("尚未解锁这个角色");
				if (message.type === "leave") {
					detach(ws, true);
					return;
				}
				if (
					["create", "join", "resume"].includes(message.type) &&
					members.has(ws)
				)
					throw Error("请先离开当前房间");
				if (message.type === "create") {
					if (rooms.size >= 200)
						throw Error("服务器房间已满，请稍后重试");
					let code = "";
					const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
					do {
						code = Array.from(
							{ length: 6 },
							() => chars[randomInt(chars.length)]
						).join("");
					} while (rooms.has(code));
					const room = new DuelRoom(code);
					rooms.set(code, { room, activeAt: now });
					bind(ws, room, room.add(account.name, message.role));
					return;
				}
				if (message.type === "join") {
					const stored = rooms.get(message.code);
					if (!stored) throw Error("房间不存在或已关闭");
					if (
						!["waiting", "finished"].includes(
							stored.room.state.phase
						)
					)
						throw Error("该房间正在对战");
					if (stored.room.seats.some((s) => s.userId === account.id))
						throw Error("同一账号不能占用双方席位，请恢复原房间");
					stored.activeAt = now;
					bind(
						ws,
						stored.room,
						stored.room.add(account.name, message.role)
					);
					return;
				}
				if (message.type === "resume") {
					const room = rooms.get(message.code)?.room,
						seat = room?.seats.find(
							(s) =>
								s.token === message.token &&
								s.userId === account.id
						);
					if (!room || !seat)
						throw Error("房间会话已过期，请重新加入");
					bind(ws, room, seat);
					return;
				}
				const m = members.get(ws);
				if (!m) throw Error("请先创建或加入房间");
				const { room, seat } = m;
				rooms.get(room.state.code)!.activeAt = now;
				if (message.type === "scene-ready")
					room.sceneReady(seat, message.round);
				if (message.type === "ready")
					room.setReady(seat, message.ready);
				if (message.type === "role")
					room.switchRole(seat, message.role);
				if (message.type === "input")
					room.input(seat, message.seq, {
						...message.input,
						guard:
							message.input.guard &&
							ownsSkill(account, seat.fighter.role, "guard"),
					});
				if (message.type === "jump") room.jump(seat);
				if (message.type === "cast") {
					if (!ownsSkill(account, seat.fighter.role, message.skill))
						throw Error("尚未解锁这个技能");
					room.cast(seat, message.skill);
				}
				if (message.type !== "input" && message.type !== "scene-ready")
					broadcast(room);
			} catch (error) {
				send(ws, {
					type: "error",
					message:
						error instanceof Error ? error.message : "房间操作失败",
				});
			}
		});
		ws.on("close", () => {
			alive.delete(ws);
			detach(ws);
		});
	});
	let frames = 0;
	const tick = setInterval(() => {
		frames++;
		for (const { room } of rooms.values()) {
			room.tick(1 / 60);
			if (frames % 3 === 0) broadcast(room);
		}
	}, 1000 / 60);
	tick.unref();
	const cleanup = setInterval(() => {
		const now = Date.now();
		for (const [code, { room, activeAt }] of rooms) {
			for (const seat of [...room.seats])
				if (!seat.fighter.online && now - seat.offlineAt > 30000) {
					room.forfeit(seat.fighter.id);
					persist(room);
					room.seats = room.seats.filter((s) => s !== seat);
					room.state.players = room.seats.map((s) => s.fighter);
				}
			if (!room.seats.length || now - activeAt > 15 * 60_000) {
				for (const m of members.values())
					if (m.room === room) {
						send(m.socket, {
							type: "error",
							message: "房间已关闭",
						});
						members.delete(m.socket);
						m.socket.close(4000, "房间关闭");
					}
				rooms.delete(code);
			} else broadcast(room);
		}
	}, 1000);
	cleanup.unref();
	const heartbeat = setInterval(() => {
		for (const ws of wss.clients) {
			if (!alive.has(ws)) {
				ws.terminate();
				continue;
			}
			alive.delete(ws);
			ws.ping();
			void authenticate(sessionCookies.get(ws))
				.then((account) => {
					if (!account) ws.close(4003, "登录已过期，请重新登录");
					else accounts.set(ws, account);
				})
				.catch(() => ws.close(1013, "账号服务暂不可用"));
		}
	}, 15000);
	heartbeat.unref();
	server.on("upgrade", (request, socket, head) => {
		if (
			new URL(request.url ?? "/", "http://localhost").pathname !==
			"/arena"
		)
			return;
		let allowed = true;
		const origin = request.headers.origin;
		if (origin) {
			try {
				const url = new URL(origin);
				allowed = process.env.ALLOWED_ORIGIN
					? process.env.ALLOWED_ORIGIN.split(",").includes(url.origin)
					: url.host === request.headers.host;
			} catch {
				allowed = false;
			}
		}
		if (!allowed || wss.clients.size >= 400) {
			socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
			socket.destroy();
			return;
		}
		void authenticate(request.headers.cookie)
			.then((account) => {
				if (!account) {
					socket.end(
						"HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n"
					);
					return;
				}
				if (socket.destroyed) return;
				wss.handleUpgrade(request, socket, head, (ws) => {
					accounts.set(ws, account);
					sessionCookies.set(ws, request.headers.cookie);
					wss.emit("connection", ws, request);
				});
			})
			.catch(() =>
				socket.end(
					"HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n"
				)
			);
	});
	return {
		rooms,
		close() {
			clearInterval(tick);
			clearInterval(cleanup);
			clearInterval(heartbeat);
			for (const ws of wss.clients) ws.terminate();
			wss.close();
		},
	};
}

// @vitest-environment node
import { it, expect, vi } from "vitest";
import { createServer } from "node:http";
import { WebSocket } from "ws";
import type { AddressInfo, Socket } from "node:net";
import type { Account } from "../lib/duel/account";
import type { ServerMessage } from "../lib/duel/protocol";
vi.mock("../lib/server/accounts", () => ({
	sessionAccount: vi.fn(),
	saveMatch: vi.fn().mockResolvedValue(undefined),
}));
import {
	attachDuelServer,
	parseClientMessage,
} from "../lib/server/duel-socket";
const account = (id: string): Account => ({
	id,
	name: id,
	roles: ["archer"],
	skills: [
		{ role: "archer", skill: "shot" },
		{ role: "archer", skill: "normal" },
	],
	wins: 0,
	losses: 0,
});
it("accepts only input intentions, never client positions or damage", () => {
	expect(parseClientMessage({ type: "damage", hp: 0 })).toBeNull();
	expect(
		parseClientMessage({
			type: "input",
			seq: 1,
			input: { left: true, right: false, run: false, guard: false },
			x: 999,
		})
	).not.toHaveProperty("x");
});
it("authenticates rooms, enforces inventory and restores a seat", async () => {
	const server = createServer();
	const transports: Socket[] = [];
	server.on("connection", (socket) => transports.push(socket));
	const arena = attachDuelServer(server, async (cookie) =>
		cookie
			? {
					...account(cookie),
					roles: cookie === "alice" ? ["archer", "mage"] : ["archer"],
				}
			: null
	);
	await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
	const url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/arena`;
	const clients: WebSocket[] = [];
	const queues = new Map<WebSocket, ServerMessage[]>();
	const connect = async (id: string) => {
		const ws = new WebSocket(url, { headers: { cookie: id } });
		clients.push(ws);
		queues.set(ws, []);
		ws.on("message", (b) => queues.get(ws)!.push(JSON.parse(b.toString())));
		await new Promise<void>((resolve, reject) => {
			ws.once("open", resolve);
			ws.once("error", reject);
		});
		return ws;
	};
	const next = async (ws: WebSocket, type: string) => {
		await vi.waitFor(() =>
			expect(queues.get(ws)!.some((m) => m.type === type)).toBe(true)
		);
		const at = queues.get(ws)!.findIndex((m) => m.type === type);
		return queues.get(ws)!.splice(at, 1)[0];
	};
	const send = (ws: WebSocket, m: unknown) => ws.send(JSON.stringify(m));
	try {
		const a = await connect("alice"),
			b = await connect("bob"),
			c = await connect("charlie");
		send(a, { type: "create", name: "spoof", role: "engineer" });
		expect(
			((await next(a, "error")) as { message: string }).message
		).toContain("未解锁");
		send(a, { type: "create", name: "spoof", role: "archer" });
		const welcome = await next(a, "welcome");
		if (welcome.type !== "welcome") throw Error();
		send(b, {
			type: "join",
			name: "bob",
			role: "archer",
			code: welcome.code,
		});
		await next(b, "welcome");
		send(c, {
			type: "join",
			name: "charlie",
			role: "archer",
			code: welcome.code,
		});
		expect(
			((await next(c, "error")) as { message: string }).message
		).toContain("已满");
		send(a, { type: "cast", skill: "fire" });
		expect(
			((await next(a, "error")) as { message: string }).message
		).toContain("未解锁");
		send(a, { type: "ready", ready: true });
		send(b, { type: "ready", ready: true });
		await vi.waitFor(() =>
			expect(arena.rooms.get(welcome.code)?.room.state.phase).toBe(
				"countdown"
			)
		);
		expect(arena.rooms.get(welcome.code)!.room.seats[0].fighter.name).toBe(
			"alice"
		);
		expect(a.extensions).toContain("permessage-deflate");
		const liveRoom = arena.rooms.get(welcome.code)!.room;
		liveRoom.state.phase = "playing";
		send(a, { type: "role", role: "mage" });
		await vi.waitFor(() =>
			expect(liveRoom.seats[0].fighter.role).toBe("mage")
		);
		send(b, { type: "role", role: "mage" });
		expect(
			((await next(b, "error")) as { message: string }).message
		).toContain("未解锁");
		expect(liveRoom.seats[1].fighter.role).toBe("archer");
		// A cast is delivered once per recipient, rather than replayed in every state frame.
		send(b, { type: "cast", skill: "shot" });
		await vi.waitFor(() =>
			expect(
				queues
					.get(a)!
					.some(
						(m) =>
							m.type === "snapshot" &&
							m.room.events.some((e) => e.type === "cast")
					)
			).toBe(true)
		);
		await vi.waitFor(() => {
			const snapshots = queues
				.get(a)!
				.filter((m) => m.type === "snapshot");
			expect(snapshots.at(-1)?.room.events).toEqual([]);
		});
		const casts = queues
			.get(a)!
			.flatMap((m) =>
				m.type === "snapshot"
					? m.room.events.filter((e) => e.type === "cast")
					: []
			);
		expect(casts).toHaveLength(1);
		const firstPacket = queues.get(a)!.length;
		const wireStart = transports[0].bytesWritten;
		await vi.waitFor(() =>
			expect(queues.get(a)!.length - firstPacket).toBeGreaterThanOrEqual(
				8
			)
		);
		const rawBytes = queues
			.get(a)!
			.slice(firstPacket)
			.reduce((sum, m) => sum + Buffer.byteLength(JSON.stringify(m)), 0);
		expect(
			(transports[0].bytesWritten - wireStart) / rawBytes
		).toBeLessThan(0.35);

		a.close();
		await vi.waitFor(() =>
			expect(arena.rooms.get(welcome.code)?.room.state.phase).toBe(
				"paused"
			)
		);
		const resumed = await connect("alice");
		send(resumed, {
			type: "resume",
			code: welcome.code,
			token: welcome.token,
		});
		const restored = await next(resumed, "welcome");
		expect(restored.type === "welcome" && restored.self).toBe(welcome.self);
		const intruder = await connect("intruder");
		send(intruder, {
			type: "resume",
			code: welcome.code,
			token: welcome.token,
		});
		expect(
			((await next(intruder, "error")) as { message: string }).message
		).toContain("过期");
	} finally {
		clients.forEach((c) => c.terminate());
		arena.close();
		await new Promise<void>((r) => server.close(() => r()));
	}
});

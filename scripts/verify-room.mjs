// Live HTTP + WS smoke test. Creates local test accounts; does not grant extra assets.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { WebSocket } from "ws";
const base = process.env.TEST_BASE_URL ?? "http://localhost:3018",
	code = process.argv[2];
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function signup(name) {
	const r = await fetch(base + "/api/auth/register", {
		method: "POST",
		headers: { "content-type": "application/json", origin: base },
		body: JSON.stringify({
			username: name,
			password: randomBytes(20).toString("hex"),
		}),
	});
	const data = await r.json();
	assert.equal(r.status, 200, data.error);
	assert.deepEqual(data.account.roles, ["archer"]);
	return {
		account: data.account,
		cookie: r.headers.get("set-cookie").split(";")[0],
	};
}
function client(cookie) {
	const ws = new WebSocket(base.replace("http", "ws") + "/arena", {
			headers: { cookie, origin: base },
		}),
		messages = [];
	let room,
		self,
		loadedRound = -1;
	ws.on("message", (raw) => {
		const m = JSON.parse(raw);
		messages.push(m);
		if (m.type === "snapshot") {
			room = m.room;
			if (room.phase === "countdown" && loadedRound !== room.round) {
				loadedRound = room.round;
				ws.send(
					JSON.stringify({ type: "scene-ready", round: room.round })
				);
			}
		}
		if (m.type === "welcome") self = m.self;
	});
	return {
		ws,
		messages,
		get room() {
			return room;
		},
		get self() {
			return self;
		},
		send: (m) => ws.send(JSON.stringify(m)),
		open: () =>
			new Promise((r, j) => {
				ws.once("open", r);
				ws.once("error", j);
			}),
	};
}
async function until(fn) {
	for (let i = 0; i < 160; i++) {
		if (fn()) return;
		await delay(50);
	}
	throw Error("对战等待超时");
}
async function main() {
	const suffix = Date.now().toString(36) + randomBytes(2).toString("hex"),
		b = await signup("Bot_" + suffix),
		bob = client(b.cookie);
	await bob.open();
	if (code) {
		bob.send({ type: "join", code, name: b.account.name, role: "archer" });
		await until(() => bob.room?.players.length === 2);
		bob.send({ type: "ready", ready: true });
		console.log("验证对手已加入并准备。等待浏览器玩家准备。");
		await until(() => bob.room?.phase === "playing");
		bob.send({ type: "cast", skill: "shot" });
		await delay(2000);
		console.log("对手射箭完成，保持连接 35 秒供画面验证。");
		await delay(Number(process.env.TEST_HOLD_MS ?? 35000));
		bob.send({ type: "leave" });
		bob.ws.close();
		return;
	}
	const a = await signup("Test_" + suffix),
		alice = client(a.cookie);
	await alice.open();
	try {
		alice.send({ type: "create", name: a.account.name, role: "archer" });
		await until(() => alice.room);
		bob.send({
			type: "join",
			code: alice.room.code,
			name: b.account.name,
			role: "archer",
		});
		await until(() => bob.room?.players.length === 2);
		alice.send({ type: "ready", ready: true });
		bob.send({ type: "ready", ready: true });
		await until(() => alice.room?.phase === "playing");
		alice.send({
			type: "input",
			seq: 1,
			input: { left: false, right: true, run: true, guard: false },
		});
		await delay(500);
		alice.send({
			type: "input",
			seq: 2,
			input: { left: false, right: false, run: false, guard: false },
		});
		await until(
			() => bob.room.players.find((p) => p.id === alice.self).x > 90
		);
		alice.send({ type: "cast", skill: "fire" });
		await until(() =>
			alice.messages.some(
				(m) => m.type === "error" && m.message.includes("未解锁")
			)
		);
		alice.send({ type: "cast", skill: "shot" });
		await until(
			() => bob.room.players.find((p) => p.id === bob.self).hp < 240
		);
		assert.equal(
			alice.room.players.find((p) => p.id === bob.self).hp,
			bob.room.players.find((p) => p.id === bob.self).hp
		);
		alice.send({ type: "leave" });
		await until(() => bob.room.phase === "finished");
		await delay(200);
		const stats = await fetch(base + "/api/account", {
			headers: { cookie: b.cookie },
		}).then((r) => r.json());
		assert.equal(stats.account.wins, 1);
		console.log(
			"真实双端验证通过：账号注册、创建/加入、准备倒计时、移动同步、未解锁技能拦截、射箭命中、退出判负、数据库战绩。"
		);
	} finally {
		alice.ws.close();
		bob.ws.close();
	}
}
main().catch((e) => {
	console.error(e.message);
	process.exit(1);
});

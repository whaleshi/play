// Uses an isolated schema; never mutates existing player tables.
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { Pool } from "pg";
async function main() {
	const url =
		process.env.DATABASE_URL ??
		JSON.parse(readFileSync(".data/local-postgres.json", "utf8")).url;
	const schema = "verify_" + randomBytes(8).toString("hex"),
		admin = new Pool({ connectionString: url });
	await admin.query(`CREATE SCHEMA ${schema}`);
	const scoped = new URL(url);
	scoped.searchParams.set("options", `-c search_path=${schema}`);
	process.env.DATABASE_URL = scoped.toString();
	const {
		registerAccount,
		loginAccount,
		sessionAccount,
		logoutAccount,
		accountById,
		saveMatch,
	} = await import("../lib/server/accounts");
	const { database } = await import("../lib/server/database");
	try {
		const a = await registerAccount("TestArcher", "local-test-password"),
			b = await registerAccount("TestOpponent", "local-test-password");
		assert.deepEqual(a.account.roles, ["archer"]);
		assert.deepEqual(a.account.skills.map((s) => s.skill).sort(), [
			"normal",
			"shot",
		]);
		const user = await database().query(
			"SELECT password_hash,password_salt FROM users WHERE id=$1",
			[a.account.id]
		);
		assert.notEqual(user.rows[0].password_hash, "local-test-password");
		assert.equal(user.rows[0].password_hash.length, 128);
		await assert.rejects(loginAccount("TestArcher", "incorrect-password"));
		await assert.rejects(
			registerAccount("testarcher", "different-password")
		);
		const logged = await loginAccount("testarcher", "local-test-password");
		assert.equal(logged.account.id, a.account.id);
		assert.equal(
			(await sessionAccount(`pixel_session=${logged.token}`))?.id,
			a.account.id
		);
		await saveMatch(
			"ABC123",
			a.account.id,
			b.account.id,
			{ round: 1 },
			"unique-match"
		);
		await saveMatch(
			"ABC123",
			a.account.id,
			b.account.id,
			{ round: 1 },
			"unique-match"
		);
		assert.equal((await accountById(a.account.id))?.wins, 1);
		assert.equal((await accountById(b.account.id))?.losses, 1);
		await logoutAccount(`pixel_session=${logged.token}`);
		assert.equal(
			await sessionAccount(`pixel_session=${logged.token}`),
			null
		);
		console.log(
			"账号数据库验证通过：注册、初始资产、密码哈希、跨会话登录、重复注册、战绩幂等、退出。"
		);
	} finally {
		await database().end();
		await admin.query(`DROP SCHEMA ${schema} CASCADE`);
		await admin.end();
	}
}
main().catch((e) => {
	console.error(e.message);
	process.exitCode = 1;
});

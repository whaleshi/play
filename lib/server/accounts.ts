import {
	randomBytes,
	randomUUID,
	scrypt,
	timingSafeEqual,
	createHash,
} from "node:crypto";
import { promisify } from "node:util";
import type { Account } from "../duel/account";
import type { Role } from "../duel/protocol";
import { database, ensureDatabase } from "./database";
const derive = promisify(scrypt),
	hash = (text: string) => createHash("sha256").update(text).digest("hex");
export const SESSION_COOKIE = "pixel_session";
export async function accountById(id: string): Promise<Account | null> {
	await ensureDatabase();
	const db = database(),
		user = await db.query("SELECT id,display_name FROM users WHERE id=$1", [
			id,
		]);
	if (!user.rowCount) return null;
	const [roles, skills, stats] = await Promise.all([
		db.query(
			"SELECT role FROM user_roles WHERE user_id=$1 ORDER BY acquired_at,role",
			[id]
		),
		db.query(
			"SELECT role,skill FROM user_skills WHERE user_id=$1 ORDER BY role,skill",
			[id]
		),
		db.query(
			"SELECT COUNT(*) FILTER (WHERE winner_id=$1) AS wins, COUNT(*) FILTER (WHERE loser_id=$1) AS losses FROM matches WHERE winner_id=$1 OR loser_id=$1",
			[id]
		),
	]);
	return {
		id,
		name: user.rows[0].display_name,
		roles: roles.rows.map((r) => r.role as Role),
		skills: skills.rows,
		wins: Number(stats.rows[0].wins),
		losses: Number(stats.rows[0].losses),
	};
}
export async function sessionAccount(cookie: string | undefined) {
	const token = cookie
		?.split(";")
		.map((c) => c.trim())
		.find((c) => c.startsWith(SESSION_COOKIE + "="))
		?.slice(SESSION_COOKIE.length + 1);
	if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
	await ensureDatabase();
	const row = await database().query(
		"SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>$2",
		[hash(token), Date.now()]
	);
	return row.rowCount ? accountById(row.rows[0].user_id) : null;
}
async function makeSession(id: string) {
	const token = randomBytes(32).toString("hex");
	await database().query(
		"INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)",
		[hash(token), id, Date.now() + 30 * 86400_000]
	);
	await database().query("DELETE FROM sessions WHERE expires_at<$1", [
		Date.now(),
	]);
	return { token, account: (await accountById(id))! };
}
export async function registerAccount(username: string, password: string) {
	if (!/^[\p{L}\p{N}_]{3,20}$/u.test(username))
		throw Error("账号需为 3–20 位文字、数字或下划线");
	if (password.length < 8 || password.length > 128)
		throw Error("密码需为 8–128 位");
	await ensureDatabase();
	const id = randomUUID(),
		salt = randomBytes(16).toString("hex"),
		passwordHash = ((await derive(password, salt, 64)) as Buffer).toString(
			"hex"
		),
		client = await database().connect();
	try {
		await client.query("BEGIN");
		await client.query(
			"INSERT INTO users(id,username,display_name,password_hash,password_salt,created_at) VALUES($1,$2,$3,$4,$5,$6)",
			[
				id,
				username.toLowerCase(),
				username,
				passwordHash,
				salt,
				Date.now(),
			]
		);
		await client.query(
			"INSERT INTO user_roles(user_id,role,acquired_at) VALUES($1,'archer',$2)",
			[id, Date.now()]
		);
		for (const skill of ["shot", "normal"])
			await client.query(
				"INSERT INTO user_skills(user_id,role,skill,acquired_at) VALUES($1,'archer',$2,$3)",
				[id, skill, Date.now()]
			);
		await client.query("COMMIT");
	} catch (error) {
		await client.query("ROLLBACK");
		if ((error as { code?: string }).code === "23505")
			throw Error("这个账号已被注册");
		throw error;
	} finally {
		client.release();
	}
	return makeSession(id);
}
export async function loginAccount(username: string, password: string) {
	if (username.length > 20 || password.length > 128)
		throw Error("账号或密码不正确");
	await ensureDatabase();
	const row = await database().query(
		"SELECT id,password_hash,password_salt FROM users WHERE username=$1",
		[username.toLowerCase()]
	);
	const salt =
		row.rows[0]?.password_salt ?? "00000000000000000000000000000000";
	const candidate = (await derive(password, salt, 64)) as Buffer;
	const stored = row.rowCount
		? Buffer.from(row.rows[0].password_hash, "hex")
		: Buffer.alloc(64);
	if (!timingSafeEqual(candidate, stored) || !row.rowCount)
		throw Error("账号或密码不正确");
	return makeSession(row.rows[0].id);
}
export async function logoutAccount(cookie: string | undefined) {
	const token = cookie
		?.split(";")
		.map((c) => c.trim())
		.find((c) => c.startsWith(SESSION_COOKIE + "="))
		?.slice(SESSION_COOKIE.length + 1);
	if (token)
		await database().query("DELETE FROM sessions WHERE token_hash=$1", [
			hash(token),
		]);
}
export async function saveMatch(
	code: string,
	winner: string,
	loser: string,
	summary: unknown,
	id: string
) {
	await database().query(
		"INSERT INTO matches(id,room_code,winner_id,loser_id,summary,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING",
		[id, code, winner, loser, JSON.stringify(summary), Date.now()]
	);
}

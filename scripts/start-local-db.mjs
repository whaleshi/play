import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
for (const file of [".env.local", ".env"])
	if (existsSync(file)) process.loadEnvFile(file);
if (process.env.DATABASE_URL) {
	console.log("使用已配置的 PostgreSQL");
	process.exit(0);
}
const base = resolve(".data");
mkdirSync(base, { recursive: true, mode: 0o700 });
const configFile = resolve(base, "local-postgres.json"),
	data = resolve(base, "postgres");
let config = existsSync(configFile)
	? JSON.parse(readFileSync(configFile, "utf8"))
	: null;
if (!config) {
	const password = randomBytes(24).toString("hex");
	config = {
		url: `postgresql://pixel_dev:${password}@127.0.0.1:55439/pixel_odyssey`,
		password,
	};
	writeFileSync(configFile, JSON.stringify(config), { mode: 0o600 });
}
const run = (cmd, args, quiet = false) => {
	const r = spawnSync(cmd, args, { stdio: quiet ? "ignore" : "inherit" });
	if (r.error)
		throw Error(
			"未找到 PostgreSQL 工具，请安装 PostgreSQL 16+ 或设置 DATABASE_URL"
		);
	if (r.status !== 0) throw Error(cmd + " 执行失败");
};
if (!existsSync(resolve(data, "PG_VERSION"))) {
	const pw = resolve(base, "pg-password");
	writeFileSync(pw, config.password, { mode: 0o600 });
	run(
		"initdb",
		["-D", data, "-U", "pixel_dev", "-A", "scram-sha-256", "--pwfile", pw],
		true
	);
}
if (
	spawnSync("pg_ctl", ["-D", data, "status"], { stdio: "ignore" }).status !==
	0
)
	run(
		"pg_ctl",
		[
			"-D",
			data,
			"-l",
			resolve(base, "postgres.log"),
			"-o",
			`-h 127.0.0.1 -p ${new URL(config.url).port}`,
			"-w",
			"start",
		],
		true
	);
const admin = new pg.Pool({
	connectionString: config.url.replace("/pixel_odyssey", "/postgres"),
});
try {
	if (
		!(
			await admin.query(
				"SELECT datname FROM pg_database WHERE datname='pixel_odyssey'"
			)
		).rowCount
	)
		await admin.query("CREATE DATABASE pixel_odyssey");
} finally {
	await admin.end();
}
console.log(
	`本地 PostgreSQL 已就绪（仅监听 127.0.0.1:${new URL(config.url).port}）`
);

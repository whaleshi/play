import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { join } from "node:path";
let pool: Pool | undefined, initialized: Promise<void> | undefined;
export function database() {
	if (!pool) {
		let url = process.env.DATABASE_URL;
		if (!url && process.env.NODE_ENV !== "production") {
			try {
				url = JSON.parse(
					readFileSync(
						join(process.cwd(), ".data/local-postgres.json"),
						"utf8"
					)
				).url;
			} catch {}
		}
		if (!url)
			throw Error(
				"请配置 DATABASE_URL，或先运行 pnpm db:dev 启动本地 PostgreSQL"
			);
		pool = new Pool({
			connectionString: url,
			max: 10,
			connectionTimeoutMillis: 5000,
			idleTimeoutMillis: 30000,
			ssl:
				process.env.DATABASE_SSL === "true"
					? { rejectUnauthorized: true }
					: undefined,
		});
		pool.on("error", (error) =>
			console.error("数据库连接错误:", error.message)
		);
	}
	return pool;
}
export function ensureDatabase() {
	return (initialized ??= (async () => {
		const client = await database().connect();
		try {
			await client.query("BEGIN");
			await client.query("SELECT pg_advisory_xact_lock(1833219)");
			await client.query(
				"CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at BIGINT NOT NULL)"
			);
			const existing = await client.query(
				"SELECT version FROM schema_migrations WHERE version=$1",
				["001_initial"]
			);
			if (!existing.rowCount) {
				await client.query(
					readFileSync(
						join(process.cwd(), "db/migrations/001_initial.sql"),
						"utf8"
					)
				);
				await client.query(
					"INSERT INTO schema_migrations(version,applied_at) VALUES($1,$2)",
					["001_initial", Date.now()]
				);
			}
			await client.query("COMMIT");
		} catch (error) {
			await client.query("ROLLBACK");
			initialized = undefined;
			throw error;
		} finally {
			client.release();
		}
	})());
}

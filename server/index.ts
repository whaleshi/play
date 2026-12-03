import { createServer } from "node:http";
import next from "next";
import { ensureDatabase } from "../lib/server/database";
import { attachDuelServer } from "../lib/server/duel-socket";
const dev = process.argv.includes("--dev"),
	port = Number(process.env.PORT ?? 3018),
	hostname = process.env.HOSTNAME_BIND ?? "0.0.0.0";
Object.assign(process.env, {
	NODE_ENV: process.env.NODE_ENV ?? (dev ? "development" : "production"),
});
const app = next({ dev, hostname, port, webpack: dev });
async function main() {
	await app.prepare();
	await ensureDatabase();
	const handler = app.getRequestHandler();
	const server = createServer((req, res) => {
		if (req.url === "/healthz") {
			res.writeHead(200, { "content-type": "application/json" });
			res.end('{"ok":true}');
			return;
		}
		handler(req, res);
	});
	const arena = attachDuelServer(server);
	server.listen(port, hostname, () =>
		console.log(
			`像素远征: http://localhost:${port} · 双人对战 WebSocket /arena`
		)
	);
	const stop = () => {
		arena.close();
		server.close(() => {
			void app.close().finally(() => process.exit(0));
		});
		setTimeout(() => process.exit(0), 5000).unref();
	};
	process.once("SIGTERM", stop);
	process.once("SIGINT", stop);
}
main().catch((error) => {
	console.error(error);
	process.exit(1);
});

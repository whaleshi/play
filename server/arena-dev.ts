import { createServer } from "node:http";
import { attachDuelServer } from "../lib/server/duel-socket";
import { ensureDatabase } from "../lib/server/database";
async function main() {
	await ensureDatabase();
	const server = createServer((_req, res) => {
		res.writeHead(404);
		res.end();
	});
	const arena = attachDuelServer(server);
	server.listen(
		Number(process.env.ARENA_DEV_BACKEND_PORT ?? 3019),
		"127.0.0.1",
		() => console.log("开发对战服务已启动")
	);
	const stop = () => {
		arena.close();
		server.close(() => process.exit(0));
	};
	process.once("SIGTERM", stop);
	process.once("SIGINT", stop);
}
main().catch((error) => {
	console.error(error.message);
	process.exit(1);
});

import { spawn } from "node:child_process";
import { devHosts } from "../lib/server/dev-network.mjs";
const port = process.env.PORT ?? "3018",
	backend = process.env.ARENA_DEV_BACKEND_PORT ?? String(Number(port) + 1);
const env = {
	...process.env,
	NODE_ENV: "development",
	ARENA_DEV_BACKEND_PORT: backend,
	ALLOWED_ORIGIN:
		process.env.ALLOWED_ORIGIN ??
		devHosts()
			.map((host) => `http://${host}:${port}`)
			.join(","),
};
const children = [
	spawn(
		process.execPath,
		[
			"--env-file-if-exists=.env",
			"--env-file-if-exists=.env.local",
			"--import",
			"tsx",
			"server/arena-dev.ts",
		],
		{ stdio: "inherit", env }
	),
	spawn(
		process.execPath,
		[
			"node_modules/next/dist/bin/next",
			"dev",
			"--port",
			port,
			"--hostname",
			"0.0.0.0",
		],
		{ stdio: "inherit", env }
	),
];
let stopping = false;
const stop = () => {
	if (stopping) return;
	stopping = true;
	for (const child of children) child.kill("SIGTERM");
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
for (const child of children)
	child.once("exit", (code) => {
		stop();
		process.exitCode = code ?? 0;
	});

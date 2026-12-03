import type { NextConfig } from "next";
import path from "node:path";
import { devHosts } from "./lib/server/dev-network.mjs";
const nextConfig: NextConfig = {
	allowedDevOrigins: devHosts(),
	async rewrites() {
		return process.env.ARENA_DEV_BACKEND_PORT
			? [
					{
						source: "/arena",
						destination: `http://127.0.0.1:${process.env.ARENA_DEV_BACKEND_PORT}/arena`,
					},
				]
			: [];
	},
	turbopack: { root: path.resolve(__dirname) },
	outputFileTracingRoot: path.resolve(__dirname),
};
export default nextConfig;

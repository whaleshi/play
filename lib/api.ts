import type { ClientMessage } from "./duel/protocol";
/** Same-origin ws/wss works behind a TLS reverse proxy without a hard-coded server address. */
export function createArenaSocket() {
	const configured = process.env.NEXT_PUBLIC_ARENA_URL;
	const url =
		configured ??
		`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/arena`;
	return new WebSocket(url);
}
export function sendArena(socket: WebSocket | null, message: ClientMessage) {
	if (socket?.readyState === WebSocket.OPEN) {
		socket.send(JSON.stringify(message));
		return true;
	}
	return false;
}

import type { Account } from "./duel/account";
async function accountRequest(path: string, body?: Record<string, string>) {
	const response = await fetch(path, {
		method: body ? "POST" : "GET",
		credentials: "same-origin",
		cache: "no-store",
		headers: body ? { "Content-Type": "application/json" } : undefined,
		body: body ? JSON.stringify(body) : undefined,
	});
	const data = (await response.json()) as {
		account?: Account | null;
		error?: string;
	};
	if (!response.ok) throw Error(data.error ?? "请求失败");
	return data.account ?? null;
}
export const accountApi = {
	current: () => accountRequest("/api/account"),
	login: (username: string, password: string) =>
		accountRequest("/api/auth/login", { username, password }),
	register: (username: string, password: string) =>
		accountRequest("/api/auth/register", { username, password }),
	logout: () => accountRequest("/api/auth/logout", {}),
};

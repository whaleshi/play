// @vitest-environment node
import { expect, it, afterEach } from "vitest";
import { sameOrigin } from "../lib/server/auth-http";
afterEach(() => delete process.env.ALLOWED_ORIGIN);
it("accepts browser Host with a custom server internal bind address", () => {
	expect(
		sameOrigin(
			new Request("http://0.0.0.0:3018/api/auth/login", {
				headers: {
					origin: "http://localhost:3018",
					host: "localhost:3018",
				},
			})
		)
	).toBe(true);
});
it("rejects foreign Origin and respects configured production origin", () => {
	expect(
		sameOrigin(
			new Request("http://0.0.0.0:3018/api/auth/login", {
				headers: {
					origin: "https://attacker.invalid",
					host: "localhost:3018",
				},
			})
		)
	).toBe(false);
	process.env.ALLOWED_ORIGIN = "https://game.example.com";
	expect(
		sameOrigin(
			new Request("http://app:3018/api/auth/login", {
				headers: {
					origin: "https://game.example.com",
					host: "game.example.com",
				},
			})
		)
	).toBe(true);
});

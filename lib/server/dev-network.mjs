import { networkInterfaces } from "node:os";
/** Exact local interfaces only: never allow arbitrary origins in development. */
export function devHosts() {
	return [
		...new Set([
			"localhost",
			"127.0.0.1",
			...Object.values(networkInterfaces()).flatMap((entries) =>
				(entries ?? [])
					.filter(
						(entry) =>
							entry.family === "IPv4" &&
							!entry.internal &&
							/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
								entry.address
							)
					)
					.map((entry) => entry.address)
			),
		]),
	];
}

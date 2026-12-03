import type { RoomSnapshot } from "./protocol";
/** Keep unread effects across multiple network packets received before a paint. */
export function mergeSnapshot(
	previous: RoomSnapshot | null,
	next: RoomSnapshot
): RoomSnapshot {
	if (
		!previous ||
		previous.code !== next.code ||
		previous.round !== next.round
	)
		return next;
	const events = new Map(
		previous.events
			.filter((e) => e.at >= next.time - 1)
			.map((e) => [e.id, e])
	);
	for (const event of next.events) events.set(event.id, event);
	return {
		...next,
		events: [...events.values()].sort((a, b) => a.id - b.id).slice(-192),
	};
}

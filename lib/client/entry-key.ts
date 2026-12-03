let visit = 0;
/** A navigation key, not an authentication token; works on LAN HTTP too. */
export function createEntryKey() {
	return `${Date.now().toString(36)}-${(++visit).toString(36)}`;
}

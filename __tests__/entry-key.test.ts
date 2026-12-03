import { expect, it, vi } from "vitest";
import { createEntryKey } from "../lib/client/entry-key";
it("navigates on LAN HTTP without crypto.randomUUID, including same-millisecond visits", () => {
	vi.stubGlobal("crypto", {});
	vi.spyOn(Date, "now").mockReturnValue(1234567890);
	try {
		const first = createEntryKey(),
			second = createEntryKey();
		expect(first).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
		expect(second).not.toBe(first);
	} finally {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	}
});

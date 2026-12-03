// RGBA-in-memory colors, compatible with the upstream pixel renderer.
export function hex(s) {
	const h = s.replace("#", "");
	const v = parseInt(
		h.length === 3 ? [...h].map((c) => c + c).join("") : h,
		16
	);
	return (
		((255 << 24) |
			((v & 255) << 16) |
			(v & 0xff00) |
			((v >>> 16) & 255)) >>>
		0
	);
}
export function mix(a, b, t) {
	const channel = (shift) =>
		Math.round(((a >>> shift) & 255) * (1 - t) + ((b >>> shift) & 255) * t);
	return (
		((255 << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)) >>>
		0
	);
}

import { NextResponse } from "next/server";
import { loginAccount, registerAccount, SESSION_COOKIE } from "./accounts";
const buckets = new Map<string, { at: number; count: number }>();
export function sameOrigin(request: Request) {
	const origin = request.headers.get("origin");
	if (!origin) return true;
	try {
		const url = new URL(origin);
		const configured = process.env.ALLOWED_ORIGIN;
		return configured
			? configured.split(",").includes(url.origin)
			: ["http:", "https:"].includes(url.protocol) &&
					url.host === request.headers.get("host");
	} catch {
		return false;
	}
}
export async function authRequest(request: Request, register: boolean) {
	if (!sameOrigin(request))
		return NextResponse.json({ error: "请求来源不正确" }, { status: 403 });
	const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local",
		key = (register ? "register:" : "login:") + ip,
		now = Date.now();
	let bucket = buckets.get(key);
	if (!bucket || now - bucket.at > 60_000) {
		bucket = { at: now, count: 0 };
		buckets.set(key, bucket);
	}
	if (++bucket.count > 15)
		return NextResponse.json(
			{ error: "操作过于频繁，请稍后再试" },
			{ status: 429 }
		);
	if (buckets.size > 10000)
		for (const [k, v] of buckets)
			if (now - v.at > 60_000) buckets.delete(k);
	try {
		const text = await request.text();
		if (text.length > 1024) throw Error("请求内容过长");
		const body = JSON.parse(text);
		if (
			typeof body.username !== "string" ||
			typeof body.password !== "string"
		)
			throw Error("请输入账号和密码");
		const result = await (register ? registerAccount : loginAccount)(
			body.username.trim(),
			body.password
		);
		const response = NextResponse.json({ account: result.account });
		response.cookies.set(SESSION_COOKIE, result.token, {
			httpOnly: true,
			sameSite: "lax",
			secure:
				process.env.COOKIE_SECURE === "true" ||
				new URL(request.url).protocol === "https:",
			path: "/",
			maxAge: 30 * 86400,
		});
		return response;
	} catch (error) {
		const message = error instanceof Error ? error.message : "登录失败";
		const expected = /账号|密码|注册|请输入|过长/.test(message);
		if (!expected) console.error("账号服务错误:", message);
		return NextResponse.json(
			{ error: expected ? message : "账号服务暂不可用，请稍后重试" },
			{ status: expected ? 400 : 503 }
		);
	}
}

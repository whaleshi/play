import { NextResponse } from "next/server";
import { logoutAccount, SESSION_COOKIE } from "@/lib/server/accounts";
import { sameOrigin } from "@/lib/server/auth-http";
export const runtime = "nodejs";
export async function POST(request: Request) {
	if (!sameOrigin(request))
		return NextResponse.json({ error: "请求来源不正确" }, { status: 403 });
	await logoutAccount(request.headers.get("cookie") ?? undefined);
	const response = NextResponse.json({ ok: true });
	response.cookies.set(SESSION_COOKIE, "", {
		httpOnly: true,
		path: "/",
		sameSite: "lax",
		maxAge: 0,
	});
	return response;
}

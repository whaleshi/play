import { sessionAccount } from "@/lib/server/accounts";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
	try {
		return Response.json(
			{
				account: await sessionAccount(
					request.headers.get("cookie") ?? undefined
				),
			},
			{ headers: { "Cache-Control": "no-store" } }
		);
	} catch {
		return Response.json(
			{ error: "账号服务暂不可用，请检查数据库连接" },
			{ status: 503 }
		);
	}
}

import { NextRequest, NextResponse } from "next/server"
import { cookieName, createDashboardSession, isDashboard } from "../../../lib/dashboard-session"
const headers = { "Cache-Control": "no-store" }
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return NextResponse.json({ message: "Invalid origin" }, { status: 403, headers })
  try {
    const { dashboard, token } = await request.json()
    if (!isDashboard(dashboard) || typeof token !== "string" || token.length > 2048) return NextResponse.json({ message: "Invalid handoff" }, { status: 400, headers })
    const backend = (process.env.MEDUSA_BACKEND_URL || process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")
    const verified = await fetch(`${backend}/dashboard-access/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dashboard, token }), cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10_000) })
    if (!verified.ok || (await verified.json()).dashboard !== dashboard) return NextResponse.json({ message: "Medusa access expired. Open this dashboard from Medusa again." }, { status: 401, headers })
    const response = NextResponse.json({ dashboard }, { headers })
    response.cookies.set(cookieName(dashboard), createDashboardSession(dashboard), { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: `/api/${dashboard}`, maxAge: 8 * 60 * 60 })
    return response
  } catch (error) {
    const failure = error as Error
    console.error("Dashboard handoff verification failed", { name: failure.name, message: failure.message })
    return NextResponse.json({ message: "Could not verify Medusa access. Please open the dashboard from Medusa again." }, { status: 502, headers })
  }
}

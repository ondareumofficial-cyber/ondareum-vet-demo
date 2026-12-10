import { authPayload, clearSessionCookie, cookieSecure, loginAttempt, readRequestSession, sessionCookie, signSession } from "@/lib/admin-session";

export async function GET(request: Request) {
  const session = readRequestSession(request);
  return Response.json(authPayload(session?.role ?? null), { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return Response.json({ ...authPayload(null), error: "비밀번호를 입력해 주세요." }, { status: 400 });
  }
  const attempt = loginAttempt(request, password.trim());
  if (!attempt.ok) {
    return Response.json({ ...authPayload(null), error: attempt.error }, { status: attempt.status, headers: { "cache-control": "no-store" } });
  }
  const token = signSession(attempt.role);
  return Response.json(authPayload(attempt.role), {
    headers: {
      "cache-control": "no-store",
      "set-cookie": sessionCookie(token, cookieSecure(request)),
    },
  });
}

export async function DELETE(request: Request) {
  return Response.json(authPayload(null), {
    headers: {
      "cache-control": "no-store",
      "set-cookie": clearSessionCookie(cookieSecure(request)),
    },
  });
}

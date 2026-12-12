import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  constantTimeEqual,
  createAdminSessionToken,
  getConfiguredAdminPassword,
  getSessionSecret,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  const configuredPassword = getConfiguredAdminPassword();
  const sessionSecret = getSessionSecret();

  if (!configuredPassword || !sessionSecret) {
    return NextResponse.json(
      {
        error:
          "Variabel environment ADMIN_PASSWORD belum dikonfigurasi di server.",
      },
      { status: 503 }
    );
  }

  let body: { password?: unknown } | null = null;
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const submittedPassword =
    typeof body?.password === "string" ? body.password : "";

  if (submittedPassword.length === 0) {
    return NextResponse.json(
      { error: "Kata sandi admin wajib diisi." },
      { status: 400 }
    );
  }

  if (!constantTimeEqual(submittedPassword, configuredPassword)) {
    return NextResponse.json(
      { error: "Kata sandi admin tidak sesuai." },
      { status: 401 }
    );
  }

  const token = await createAdminSessionToken(
    sessionSecret,
    ADMIN_SESSION_MAX_AGE_SECONDS
  );

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });

  return response;
}

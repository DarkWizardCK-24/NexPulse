import { createHash } from "node:crypto";
import { SignJWT } from "jose";

/**
 * Local-only sign-in, for trying NexPulse before Supabase is connected.
 *
 * Signs a Supabase-style token with the same HS256 secret the local API is
 * configured with. It refuses to run in production builds and unless
 * DEV_LOGIN_JWT_SECRET is set, so it can never mint tokens on a real server.
 */
export async function POST(request: Request) {
  const secret = process.env.DEV_LOGIN_JWT_SECRET;
  const supabaseUrl = (process.env.DEV_LOGIN_SUPABASE_URL ?? "").replace(/\/$/, "");
  if (process.env.NODE_ENV !== "development" || !secret || !supabaseUrl) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const { email } = (await request.json().catch(() => ({}))) as { email?: string };
  const address = (email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
    return Response.json({ error: "Enter an email address." }, { status: 422 });
  }

  // The same email always gets the same user id, so its workspace persists.
  const hex = createHash("sha256").update(`nexpulse-dev:${address}`).digest("hex");
  const userId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  const expiresAt = Date.now() + 8 * 3600 * 1000;

  const token = await new SignJWT({ email: address, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setAudience("authenticated")
    .setIssuer(`${supabaseUrl}/auth/v1`)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt / 1000))
    .sign(new TextEncoder().encode(secret));

  return Response.json({ token, email: address, expiresAt });
}

import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { resolveUser } from "./session.mjs";
import { db } from "./db";
const key = () => { if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set"); return new TextEncoder().encode(process.env.JWT_SECRET); };
export const hash = (p) => bcrypt.hash(p, 12);
export const verify = (p, h) => bcrypt.compare(p, h);
export async function setSession(id) {
  const t = await new SignJWT({ id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("30d").sign(key());
  cookies().set("sc", t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 2592000 });
}
export const clearSession = () => cookies().delete("sc");
// يُنفَّذ مرة واحدة لكل طلب (React cache) بدل 3-4 استعلامات متوازية
export const getUser = cache(async () => resolveUser({
  token: cookies().get("sc")?.value,
  verifyToken: async (t) => (await jwtVerify(t, key())).payload.id,
  findUser: (id) => db.user.findUnique({ where: { id } }),
}));
export const isAdmin = (u) => !!u && u.role === "ADMIN";
export const tierOf = (u) => (u && u.tier > 0 && (!u.premiumUntil || u.premiumUntil > new Date()) ? u.tier : 0);
export async function needAdmin() {
  const u = await getUser();
  if (!isAdmin(u)) throw new Response(JSON.stringify({ error: "forbidden" }), { status: 403 });
  return u;
}
export async function needUser() {
  const u = await getUser();
  if (!u) throw new Response(JSON.stringify({ error: "login" }), { status: 401 });
  return u;
}
export const guard = (fn) => async (...a) => {
  try { return await fn(...a); }
  catch (e) { return e instanceof Response ? e : Response.json({ error: "server" }, { status: 500 }); }
};

const add = (s, k, v) => (s.includes(k + "=") ? s : s + (s.includes("?") ? "&" : "?") + k + "=" + v);
const isPg = (u) => typeof u === "string" && /^postgres(ql)?:\/\//i.test(u.trim());

// Picks the best runtime PostgreSQL URL (supports Vercel Neon prefix SCARFF1_ as well as DATABASE_URL)
export function pickDbUrl(env = {}) {
  for (const k of ["SCARFF1_DATABASE_URL", "DATABASE_URL", "POSTGRES_URL", "SCARFF1_DATABASE_URL_UNPOOLED", "DATABASE_URL_UNPOOLED"]) {
    if (isPg(env[k])) return env[k].trim();
  }
  return env.DATABASE_URL || "";
}

// Picks a direct (unpooled) PostgreSQL URL for `prisma db push`
export function pickMigrationUrl(env = {}) {
  for (const k of ["SCARFF1_DATABASE_URL_UNPOOLED", "SCARFF1_POSTGRES_URL_NON_POOLING", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "SCARFF1_DATABASE_URL", "DATABASE_URL"]) {
    if (isPg(env[k])) return env[k].trim();
  }
  return "";
}

// Neon & Supabase: الروابط التي تمر عبر PgBouncer (مثل -pooler. أو pooler.supabase.com أو المنفذ 6543) تحتاج pgbouncer=true
export function fixDbUrl(u) {
  if (!u || u.startsWith("file:")) return u;
  let s = u;
  if (/(?:-pooler\.|pooler\.supabase\.com|:6543(?:\/|\?|$))/i.test(s)) {
    s = add(s, "pgbouncer", "true");
    s = add(s, "connection_limit", "1");
  }
  return add(s, "connect_timeout", "20");
}
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
export function validVideo({ name = "", type = "", size = 0 }) {
  if (!(size > 0)) return "الملف فارغ";
  const ext = /\.(mp4|webm)$/i.test(name), mime = VIDEO_TYPES.includes(type);
  if (!ext && !mime) return "الصيغ المدعومة: MP4 و WebM فقط";
  return "";
}

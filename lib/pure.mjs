const add = (s, k, v) => (s.includes(k + "=") ? s : s + (s.includes("?") ? "&" : "?") + k + "=" + v);
// Neon: الرابط ذو -pooler يمرّ عبر PgBouncer، وPrisma يحتاج pgbouncer=true وإلا تظهر أخطاء متقطعة
export function fixDbUrl(u) {
  if (!u || u.startsWith("file:")) return u;
  let s = u;
  if (/-pooler\./.test(s)) { s = add(s, "pgbouncer", "true"); s = add(s, "connection_limit", "1"); }
  return add(s, "connect_timeout", "20");
}
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
export function validVideo({ name = "", type = "", size = 0 }) {
  if (!(size > 0)) return "الملف فارغ";
  const ext = /\.(mp4|webm)$/i.test(name), mime = VIDEO_TYPES.includes(type);
  if (!ext && !mime) return "الصيغ المدعومة: MP4 و WebM فقط";
  return "";
}

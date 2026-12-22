// منطق الجلسة (بدون اعتماديات حتى يمكن اختباره): 
// - توكن غير صالح/منتهي  => null (المستخدم غير مسجّل)
// - خطأ مؤقت في قاعدة البيانات => إعادة المحاولة، ثم رفع الخطأ (ولا نعتبر المستخدم "خرج")
export async function resolveUser({ token, verifyToken, findUser, retries = 2, wait = 150 }) {
  if (!token) return null;
  let id;
  try { id = await verifyToken(token); } catch { return null; }
  if (!id) return null;
  let last;
  for (let i = 0; i <= retries; i++) {
    try {
      const u = await findUser(id);
      if (!u || u.banned) return null;
      return u;
    } catch (e) {
      last = e;
      if (i < retries) await new Promise((r) => setTimeout(r, wait * (i + 1)));
    }
  }
  throw last;
}

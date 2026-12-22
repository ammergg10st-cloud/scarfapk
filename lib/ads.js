import { db } from "./db";
import { tierOf } from "./auth";
// إعلان واحد فقط للمستخدم غير المشترك، يتبدّل كل دقيقة
export async function pickAd(slot, u) {
  if (tierOf(u)) return null;
  const L = await db.ad.findMany({ where: { active: true, slot } });
  return L.length ? L[Math.floor(Date.now() / 6e4) % L.length] : null;
}

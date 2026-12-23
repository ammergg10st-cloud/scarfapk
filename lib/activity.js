import { db } from "@/lib/db";
import { effectiveRole, ROLE_LABELS } from "@/lib/roles.mjs";

export async function logActivity({ user, action, entityType, entityId = "", title = "", details = "" }) {
  try {
    if (!db?.activityLog?.create) return;
    const role = user ? effectiveRole(user) : "";
    await db.activityLog.create({
      data: {
        actorId: user?.id || null,
        actorName: String(user?.name || "غير معروف").slice(0, 80),
        actorEmail: String(user?.email || "").slice(0, 120),
        actorRole: String(role || "").slice(0, 40),
        action: String(action || "update").slice(0, 30),
        entityType: String(entityType || "other").slice(0, 40),
        entityId: String(entityId || "").slice(0, 80),
        title: String(title || "").slice(0, 180),
        details: String(details || "").slice(0, 400),
      },
    });
  } catch (err) {
    console.error("activity log failed:", err?.message || err);
  }
}

export const ACTION_LABELS = {
  create: "أضاف",
  update: "عدّل",
  hide: "أخفى",
  show: "أظهر",
  delete: "حذف",
};

export const ENTITY_LABELS = {
  anime: "أنمي",
  episode: "حلقة",
  manga: "مانجا",
  chapter: "فصل مانجا",
  music: "صوت/موسيقى",
  news: "خبر",
  event: "حدث/مسابقة",
  ad: "إعلان",
  work: "عمل عضو",
  discord: "إعدادات ديسكورد",
};

export function roleBadgeLabel(role) {
  return ROLE_LABELS[role] || role || "عضو";
}

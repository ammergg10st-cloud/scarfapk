import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
// إنشاء بيانات الحلقة في Neon (الفيديو نفسه يُرفع مباشرة إلى Cloudflare Stream عبر /api/stream/init)
export const POST = guard(async (req) => {
  const me = await needPerm("episodes:upload");
  const b = await req.json();
  const season = +b.season || 1, num = +b.num;
  if (!b.animeId || !(num > 0)) return Response.json({ error: "اختر الأنمي وأدخل رقم الحلقة" }, { status: 400 });
  if (await db.episode.findFirst({ where: { animeId: b.animeId, season, num } })) return Response.json({ error: `الحلقة ${num} من الموسم ${season} موجودة بالفعل` }, { status: 409 });
  const videoUrl = typeof b.videoUrl === "string" && /^https?:\/\//i.test(b.videoUrl.trim()) ? b.videoUrl.trim() : "";
  const hqUrl = typeof b.hqUrl === "string" && /^https?:\/\//i.test(b.hqUrl.trim()) ? b.hqUrl.trim() : "";
  const thumbnailUrl = typeof b.thumbnailUrl === "string" && /^https?:\/\//i.test(b.thumbnailUrl.trim()) ? b.thumbnailUrl.trim() : "";
  if (b.videoUrl && !videoUrl) return Response.json({ error: "رابط الفيديو يجب أن يبدأ بـ https:// أو http://" }, { status: 400 });
  const e = await db.episode.create({ data: { animeId: b.animeId, season, num, title: String(b.title || "").slice(0, 120), description: String(b.description || "").slice(0, 1000), publishAt: b.publishAt ? new Date(b.publishAt) : new Date(), uploadStatus: videoUrl ? "ready" : "pending", videoUrl, hqUrl, thumbnailUrl } });
  const an = db.anime?.findUnique ? await db.anime.findUnique({ where: { id: b.animeId }, select: { title: true } }).catch(() => null) : null;
  if (videoUrl) {
    await notifyNewContent({ title: `${an?.title || "أنمي"} — الموسم ${season} الحلقة ${num}`, body: e.title || "تمت إضافة حلقة جديدة للمشاهدة!", link: `/watch/${e.id}`, kind: "episode" });
  }
  await logActivity({ user: me, action: "create", entityType: "episode", entityId: e.id, title: `${an?.title || "أنمي"} — م${season} ح${num}`, details: e.title || "" });
  return Response.json({ id: e.id });
});

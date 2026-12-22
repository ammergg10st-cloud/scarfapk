import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
// إنشاء بيانات الحلقة في Neon (الفيديو نفسه يُرفع مباشرة إلى Cloudflare Stream عبر /api/stream/init)
export const POST = guard(async (req) => {
  await needPerm("episodes:upload");
  const b = await req.json();
  const season = +b.season || 1, num = +b.num;
  if (!b.animeId || !(num > 0)) return Response.json({ error: "اختر الأنمي وأدخل رقم الحلقة" }, { status: 400 });
  if (await db.episode.findFirst({ where: { animeId: b.animeId, season, num } })) return Response.json({ error: `الحلقة ${num} من الموسم ${season} موجودة بالفعل` }, { status: 409 });
  const e = await db.episode.create({ data: { animeId: b.animeId, season, num, title: String(b.title || "").slice(0, 120), description: String(b.description || "").slice(0, 1000), publishAt: b.publishAt ? new Date(b.publishAt) : new Date(), uploadStatus: b.videoUrl ? "ready" : "pending", videoUrl: b.videoUrl || "" } });
  return Response.json({ id: e.id });
});

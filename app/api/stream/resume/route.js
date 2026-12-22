import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
// استكمال رفع انقطع: نعيد نفس رابط الرفع المحفوظ (لأصحاب صلاحية الرفع فقط)
export const POST = guard(async (req) => {
  await needPerm("episodes:upload");
  const { episodeId } = await req.json();
  const e = await db.episode.findUnique({ where: { id: episodeId } });
  if (!e || !e.uploadUrl || e.uploadStatus !== "uploading") return Response.json({ error: "لا يوجد رفع قابل للاستكمال، ابدأ رفعًا جديدًا" }, { status: 409 });
  return Response.json({ uploadUrl: e.uploadUrl });
});

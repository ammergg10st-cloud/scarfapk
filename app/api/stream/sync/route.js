import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
import { syncEpisode, publicEp } from "@/lib/stream";
export const POST = guard(async (req) => {
  await needPerm("episodes:edit");
  const { episodeId } = await req.json();
  const e = await db.episode.findUnique({ where: { id: episodeId } });
  if (!e) return Response.json({ error: "غير موجودة" }, { status: 404 });
  try { return Response.json(publicEp(await syncEpisode(e))); }
  catch (err) { console.error("stream sync", err.message); return Response.json({ error: "تعذر قراءة حالة الفيديو" }, { status: 502 }); }
});

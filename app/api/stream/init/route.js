import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
import { createUpload, removeVideo } from "@/lib/stream";
import { validVideo } from "@/lib/pure.mjs";
// يبدأ رفعًا جديدًا (أو إعادة رفع). التوكن لا يغادر السيرفر؛ نُرجع رابط الرفع المؤقت فقط.
export const POST = guard(async (req) => {
  await needPerm("episodes:upload");
  const { episodeId, size, name, type } = await req.json();
  const bad = validVideo({ name, type, size: +size });
  if (bad) return Response.json({ error: bad }, { status: 400 });
  const e = await db.episode.findUnique({ where: { id: episodeId } });
  if (!e) return Response.json({ error: "الحلقة غير موجودة" }, { status: 404 });
  let up;
  try { up = await createUpload({ size: +size, name }); }
  catch (err) { console.error("stream init", err.message); return Response.json({ error: "تعذر الاتصال بـ Cloudflare Stream. راجع CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_STREAM_API_TOKEN." }, { status: 502 }); }
  if (e.streamUid) removeVideo(e.streamUid).catch(() => {});
  await db.episode.update({ where: { id: e.id }, data: { streamUid: up.uid, uploadStatus: "uploading", uploadError: "", uploadUrl: up.uploadUrl, hlsUrl: "", thumbnailUrl: "", duration: null } });
  return Response.json({ uploadUrl: up.uploadUrl });
});

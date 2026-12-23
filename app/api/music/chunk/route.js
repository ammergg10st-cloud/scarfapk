import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
import { AUDIO_CHUNK_BYTES, MAX_CHUNKED_AUDIO_BYTES } from "@/lib/music.mjs";

const MAX_CHUNK_B64 = Math.ceil((AUDIO_CHUNK_BYTES * 1.45) + 4096);
const MAX_CHUNKS = Math.ceil(MAX_CHUNKED_AUDIO_BYTES / AUDIO_CHUNK_BYTES) + 2;

export const POST = guard(async (req) => {
  await needPerm("music:manage");
  const b = await req.json();
  const trackId = String(b.trackId || "").trim();
  const idx = Number(b.idx);
  const data = String(b.data || "").trim();
  const done = Boolean(b.done);
  const totalBytes = Number(b.totalBytes || 0);

  if (!trackId || !Number.isInteger(idx) || idx < 0 || idx > MAX_CHUNKS) {
    return Response.json({ error: "بيانات الجزء غير صالحة" }, { status: 400 });
  }
  if (!data || data.length > MAX_CHUNK_B64) {
    return Response.json({ error: "حجم الجزء غير صالح" }, { status: 400 });
  }
  const track = await db.track.findUnique({ where: { id: trackId }, select: { id: true } });
  if (!track) return Response.json({ error: "المقطع غير موجود" }, { status: 404 });

  await db.trackChunk.upsert({
    where: { trackId_idx: { trackId, idx } },
    create: { trackId, idx, data },
    update: { data },
  });

  if (done) {
    await db.track.update({
      where: { id: trackId },
      data: {
        hasChunks: true,
        url: `/api/music/stream/${trackId}`,
        hidden: Boolean(b.hidden),
        ...(totalBytes > 0 ? { sizeBytes: Math.min(totalBytes, MAX_CHUNKED_AUDIO_BYTES) } : {}),
      },
    });
  }

  return Response.json({ ok: true, idx, done });
});

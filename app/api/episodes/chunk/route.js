import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
import { VIDEO_CHUNK_BYTES, MAX_CHUNKED_VIDEO_BYTES } from "@/lib/related.mjs";
import { notifyNewContent } from "@/lib/notify";

const MAX_CHUNK_B64 = Math.ceil(VIDEO_CHUNK_BYTES * 1.45 + 4096);
const MAX_CHUNKS = Math.ceil(MAX_CHUNKED_VIDEO_BYTES / VIDEO_CHUNK_BYTES) + 2;

export const POST = guard(async (req) => {
  await needPerm("episodes:upload");
  const b = await req.json();
  const episodeId = String(b.episodeId || "").trim();
  const idx = Number(b.idx);
  const data = String(b.data || "").trim();
  const done = Boolean(b.done);
  const totalBytes = Number(b.totalBytes || 0);

  if (!episodeId || !Number.isInteger(idx) || idx < 0 || idx > MAX_CHUNKS) {
    return Response.json({ error: "بيانات الجزء غير صالحة" }, { status: 400 });
  }
  if (!data || data.length > MAX_CHUNK_B64) {
    return Response.json({ error: "حجم الجزء غير صالح" }, { status: 400 });
  }

  const ep = await db.episode.findUnique({
    where: { id: episodeId },
    select: { id: true, animeId: true, season: true, num: true, title: true },
  });
  if (!ep) return Response.json({ error: "الحلقة غير موجودة" }, { status: 404 });

  await db.episodeChunk.upsert({
    where: { episodeId_idx: { episodeId, idx } },
    create: { episodeId, idx, data },
    update: { data },
  });

  if (done) {
    const thumb = typeof b.thumbnailUrl === "string" && (b.thumbnailUrl.startsWith("data:image/") || /^https?:\/\//i.test(b.thumbnailUrl))
      ? b.thumbnailUrl
      : undefined;

    await db.episode.update({
      where: { id: episodeId },
      data: {
        hasChunks: true,
        videoUrl: `/api/episodes/stream/${episodeId}`,
        uploadStatus: "ready",
        uploadError: "",
        ...(totalBytes > 0 ? { sizeBytes: Math.min(totalBytes, MAX_CHUNKED_VIDEO_BYTES) } : {}),
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      },
    });

    const an = await db.anime.findUnique({ where: { id: ep.animeId }, select: { title: true } }).catch(() => null);
    await notifyNewContent({
      title: `${an?.title || "أنمي"} — الموسم ${ep.season} الحلقة ${ep.num}`,
      body: ep.title || "تمت إضافة حلقة جديدة للمشاهدة!",
      link: `/watch/${ep.id}`,
      kind: "episode",
    });
  }

  return Response.json({ ok: true, idx, done, videoUrl: done ? `/api/episodes/stream/${episodeId}` : undefined });
});

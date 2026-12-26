import { db } from "@/lib/db";
import { needUser, can, isAdmin, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";
import { inferWorkMime, MAX_WORK_FILE_BYTES, WORK_CHUNK_BYTES } from "@/lib/works.mjs";

const MAX_CHUNK_B64 = Math.ceil(WORK_CHUNK_BYTES * 1.45 + 4096);
const MAX_CHUNKS = Math.ceil(MAX_WORK_FILE_BYTES / WORK_CHUNK_BYTES) + 2;

export const POST = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const workId = String(b.workId || "").trim();
  const idx = Number(b.idx);
  const data = String(b.data || "").trim();
  const done = Boolean(b.done);
  const totalBytes = Number(b.totalBytes || 0);

  if (!workId || !Number.isInteger(idx) || idx < 0 || idx > MAX_CHUNKS) {
    return Response.json({ error: "بيانات الجزء غير صالحة" }, { status: 400 });
  }
  if (!data || data.length > MAX_CHUNK_B64) {
    return Response.json({ error: "حجم الجزء غير صالح" }, { status: 400 });
  }

  const work = await db.work.findUnique({
    where: { id: workId },
    select: { id: true, userId: true, title: true, kind: true, description: true, hasChunks: true },
  });
  if (!work) return Response.json({ error: "العمل غير موجود" }, { status: 404 });

  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (work.userId !== me.id && !canMod) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  await db.workChunk.upsert({
    where: { workId_idx: { workId, idx } },
    create: { workId, idx, data },
    update: { data },
  });

  if (done) {
    const cleanName = String(b.mediaName || "").trim().slice(0, 140);
    const cleanMime = inferWorkMime(b.mediaMime, cleanName);
    const wasNew = !work.hasChunks && Boolean(b.publish);

    // If replacing a previous larger file, prune leftover chunks beyond current idx
    await db.workChunk.deleteMany({ where: { workId, idx: { gt: idx } } }).catch(() => {});

    await db.work.update({
      where: { id: workId },
      data: {
        hasChunks: true,
        mediaUrl: `/api/works/file/${workId}`,
        mediaMime: cleanMime,
        mediaName: cleanName,
        hidden: Boolean(b.hidden),
        ...(totalBytes > 0 ? { sizeBytes: Math.min(totalBytes, MAX_WORK_FILE_BYTES) } : {}),
      },
    });

    if (wasNew && !b.hidden) {
      await notifyNewContent({
        title: `${me.name} نشر عملًا جديدًا: ${work.title}`,
        body: `${work.kind}${work.description ? " • " + work.description.slice(0, 100) : ""}`,
        link: `/work/${workId}`,
        kind: "work",
      });
    }
  }

  return Response.json({ ok: true, idx, done });
});

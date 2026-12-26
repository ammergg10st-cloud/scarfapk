import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";

const PDF_CHUNK_BYTES = 1024 * 1024; // 1 MB raw per chunk
const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB max chunked PDF
const MAX_CHUNK_B64 = Math.ceil(PDF_CHUNK_BYTES * 1.45 + 4096);
const MAX_CHUNKS = Math.ceil(MAX_PDF_BYTES / PDF_CHUNK_BYTES) + 2;

export const POST = guard(async (req) => {
  await needPerm("manga:manage");
  const b = await req.json();
  const chapterId = String(b.chapterId || "").trim();
  const idx = Number(b.idx);
  const data = String(b.data || "").trim();
  const done = Boolean(b.done);
  const totalBytes = Number(b.totalBytes || 0);

  if (!chapterId || !Number.isInteger(idx) || idx < 0 || idx > MAX_CHUNKS) {
    return Response.json({ error: "بيانات الجزء غير صالحة" }, { status: 400 });
  }
  if (!data || data.length > MAX_CHUNK_B64) {
    return Response.json({ error: "حجم الجزء غير صالح" }, { status: 400 });
  }

  const chapter = await db.mangaChapter.findUnique({ where: { id: chapterId }, select: { id: true } });
  if (!chapter) return Response.json({ error: "الفصل غير موجود" }, { status: 404 });

  await db.mangaChapterChunk.upsert({
    where: { chapterId_idx: { chapterId, idx } },
    create: { chapterId, idx, data },
    update: { data },
  });

  if (done) {
    await db.mangaChapter.update({
      where: { id: chapterId },
      data: {
        hasChunks: true,
        pdfUrl: `/api/manga/chapters/file/${chapterId}`,
        ...(totalBytes > 0 ? { sizeBytes: Math.min(totalBytes, MAX_PDF_BYTES) } : {}),
      },
    });
  }

  return Response.json({ ok: true, idx, done });
});

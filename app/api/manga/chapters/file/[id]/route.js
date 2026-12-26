import { db } from "@/lib/db";
import { parseByteRange } from "@/lib/music.mjs";

export const dynamic = "force-dynamic";

const CHUNK_BYTES = 1024 * 1024;
const MAX_RANGE_BYTES = 2 * 1024 * 1024; // safe under Vercel 4.5 MB limit

async function handlePdf(req, params, headOnly = false) {
  const id = params?.id;
  if (!id) return new Response("Not found", { status: 404 });

  const ch = await db.mangaChapter.findUnique({
    where: { id },
    select: { id: true, num: true, title: true, pdfUrl: true, hasChunks: true, sizeBytes: true, manga: { select: { title: true } } },
  });
  if (!ch) return new Response("Not found", { status: 404 });

  if (!ch.hasChunks && /^https?:\/\//i.test(ch.pdfUrl || "")) {
    return Response.redirect(ch.pdfUrl, 302);
  }
  if (!ch.hasChunks) return new Response("PDF missing", { status: 404 });

  let total = Number(ch.sizeBytes || 0);
  if (!total) {
    const all = await db.mangaChapterChunk.findMany({
      where: { chapterId: id },
      orderBy: { idx: "asc" },
      select: { data: true },
    });
    total = all.reduce((acc, c) => acc + Buffer.from(c.data, "base64").length, 0);
  }
  if (!total) return new Response("PDF empty", { status: 404 });

  const wantDl = new URL(req.url).searchParams.get("download") === "1";
  const fileName = `${ch.manga?.title || "manga"}-ch${ch.num}.pdf`.replace(/[\r\n"\\/:*?<>|]+/g, "_");
  const baseHeaders = {
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": wantDl
      ? `attachment; filename="manga-ch${ch.num}.pdf"; filename*=UTF-8''${encodeURIComponent(fileName)}`
      : `inline; filename="manga-ch${ch.num}.pdf"`,
  };

  const rangeHeader = req.headers.get("range");
  let start = 0;
  let end = total - 1;
  let status = 200;

  if (rangeHeader) {
    const r = parseByteRange(rangeHeader, total);
    if (!r) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    start = r.start;
    end = Math.min(r.end, start + MAX_RANGE_BYTES - 1);
    status = 206;
  } else if (total > MAX_RANGE_BYTES && !wantDl) {
    start = 0;
    end = MAX_RANGE_BYTES - 1;
    status = 206;
  }

  const length = end - start + 1;
  if (headOnly) {
    return new Response(null, {
      status,
      headers: {
        ...baseHeaders,
        "Content-Length": String(length),
        ...(status === 206 ? { "Content-Range": `bytes ${start}-${end}/${total}` } : {}),
      },
    });
  }

  const firstIdx = Math.floor(start / CHUNK_BYTES);
  const lastIdx = Math.floor(end / CHUNK_BYTES);
  const chunks = await db.mangaChapterChunk.findMany({
    where: { chapterId: id, idx: { gte: firstIdx, lte: lastIdx } },
    orderBy: { idx: "asc" },
    select: { idx: true, data: true },
  });
  if (!chunks.length) return new Response("Chunk missing", { status: 404 });

  const parts = [];
  for (const c of chunks) {
    const buf = Buffer.from(c.data, "base64");
    const chunkStart = c.idx * CHUNK_BYTES;
    const chunkEnd = chunkStart + buf.length - 1;
    const sliceStart = Math.max(0, start - chunkStart);
    const sliceEnd = Math.min(buf.length, Math.min(end, chunkEnd) - chunkStart + 1);
    if (sliceEnd > sliceStart) parts.push(buf.subarray(sliceStart, sliceEnd));
  }
  const out = Buffer.concat(parts);

  return new Response(out, {
    status,
    headers: {
      ...baseHeaders,
      "Content-Length": String(out.length),
      ...(status === 206 ? { "Content-Range": `bytes ${start}-${start + out.length - 1}/${total}` } : {}),
    },
  });
}

export async function GET(req, { params }) {
  try {
    return await handlePdf(req, params, false);
  } catch (err) {
    console.error("manga pdf GET error:", err?.message || err);
    return new Response("PDF stream error", { status: 500 });
  }
}

export async function HEAD(req, { params }) {
  try {
    return await handlePdf(req, params, true);
  } catch {
    return new Response(null, { status: 500 });
  }
}

import { db } from "@/lib/db";
import { getUser, can, isAdmin } from "@/lib/auth";
import { parseByteRange } from "@/lib/music.mjs";
import { inferWorkMime, isInlineSafeMime, MAX_WORK_RANGE_BYTES, WORK_CHUNK_BYTES } from "@/lib/works.mjs";

export const dynamic = "force-dynamic";

function safeAsciiName(name = "file") {
  const s = String(name || "file").replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_").trim();
  return s || "file";
}

function contentDisposition(filename, forceDownload) {
  const clean = String(filename || "file").replace(/["\\/\r\n]/g, "_").trim() || "file";
  const type = forceDownload ? "attachment" : "inline";
  return `${type}; filename="${safeAsciiName(clean)}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
}

async function handleFile(req, params, headOnly = false) {
  const id = params?.id;
  if (!id) return new Response("Not found", { status: 404 });

  const work = await db.work.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      hidden: true,
      mediaUrl: true,
      mediaMime: true,
      mediaName: true,
      hasChunks: true,
      sizeBytes: true,
    },
  });
  if (!work) return new Response("Not found", { status: 404 });

  if (work.hidden) {
    const me = await getUser();
    const allowed = me && (me.id === work.userId || can(me, "comments:moderate") || isAdmin(me));
    if (!allowed) return new Response("Forbidden", { status: 403 });
  }

  if (!work.hasChunks && /^https?:\/\//i.test(work.mediaUrl || "")) {
    return Response.redirect(work.mediaUrl, 302);
  }
  if (!work.hasChunks) {
    return new Response("File missing", { status: 404 });
  }

  let total = Number(work.sizeBytes || 0);
  if (!total) {
    const allMeta = await db.workChunk.findMany({
      where: { workId: id },
      orderBy: { idx: "asc" },
      select: { data: true },
    });
    total = allMeta.reduce((acc, c) => acc + Buffer.from(c.data, "base64").length, 0);
  }
  if (!total) return new Response("File empty", { status: 404 });

  const mime = inferWorkMime(work.mediaMime, work.mediaName);
  const url = new URL(req.url);
  const forceDownload = url.searchParams.get("download") === "1" || !isInlineSafeMime(mime);
  const rangeHeader = req.headers.get("range");

  const baseHeaders = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": work.hidden ? "private, no-store" : "public, max-age=86400",
    "Content-Disposition": contentDisposition(work.mediaName || "work-file", forceDownload),
  };

  let start = 0;
  let end = total - 1;
  let status = 200;

  if (rangeHeader && !forceDownload) {
    const r = parseByteRange(rangeHeader, total);
    if (!r) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    start = r.start;
    end = Math.min(r.end, start + MAX_WORK_RANGE_BYTES - 1);
    status = 206;
  } else if (!forceDownload && total > MAX_WORK_RANGE_BYTES) {
    start = 0;
    end = MAX_WORK_RANGE_BYTES - 1;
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

  const firstIdx = Math.floor(start / WORK_CHUNK_BYTES);
  const lastIdx = Math.floor(end / WORK_CHUNK_BYTES);
  const chunks = await db.workChunk.findMany({
    where: { workId: id, idx: { gte: firstIdx, lte: lastIdx } },
    orderBy: { idx: "asc" },
    select: { idx: true, data: true },
  });
  if (!chunks.length) return new Response("Chunk missing", { status: 404 });

  const parts = [];
  for (const c of chunks) {
    const buf = Buffer.from(c.data, "base64");
    const chunkStart = c.idx * WORK_CHUNK_BYTES;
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
    return await handleFile(req, params, false);
  } catch (err) {
    console.error("work file GET error:", err?.message || err);
    return new Response("Stream error", { status: 500 });
  }
}

export async function HEAD(req, { params }) {
  try {
    return await handleFile(req, params, true);
  } catch {
    return new Response(null, { status: 500 });
  }
}

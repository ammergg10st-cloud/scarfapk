import { db } from "@/lib/db";
import { getUser, tierOf } from "@/lib/auth";
import { parseByteRange } from "@/lib/music.mjs";
import { inferVideoMime, MAX_VIDEO_RANGE_BYTES, VIDEO_CHUNK_BYTES } from "@/lib/related.mjs";

export const dynamic = "force-dynamic";

function safeFilename(raw, fallback = "scarf-episode.mp4") {
  const cleaned = String(raw || "")
    .replace(/[\r\n"\\/:*?<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!cleaned) return fallback;
  return /\.(mp4|webm|mov)$/i.test(cleaned) ? cleaned : `${cleaned}.mp4`;
}

async function handleStream(req, params, headOnly = false) {
  const id = params?.id;
  if (!id) return new Response("Not found", { status: 404 });

  const url = new URL(req.url);
  const wantDownload = url.searchParams.get("download") === "1";

  if (wantDownload) {
    const u = await getUser();
    if (!u) {
      return Response.json({ error: "يجب تسجيل الدخول أولًا" }, { status: 401 });
    }
    if (tierOf(u) < 3) {
      return Response.json(
        { error: "التحميل متاح لمشتركي باقة Max أو Annual VIP فقط" },
        { status: 403 }
      );
    }
  }

  const ep = await db.episode.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      season: true,
      num: true,
      videoUrl: true,
      mimeType: true,
      sizeBytes: true,
      hasChunks: true,
      anime: { select: { title: true } },
    },
  });
  if (!ep) return new Response("Not found", { status: 404 });

  if (!ep.hasChunks && /^https?:\/\//i.test(ep.videoUrl || "")) {
    return Response.redirect(ep.videoUrl, 302);
  }
  if (!ep.hasChunks) {
    return new Response("Episode video missing", { status: 404 });
  }

  // Detect actual stored chunk size from chunk #0 so BOTH legacy 1MB episodes and new 2MB episodes stream flawlessly!
  const firstChunk = await db.episodeChunk.findFirst({
    where: { episodeId: id, idx: 0 },
    select: { data: true },
  });
  if (!firstChunk) return new Response("Video chunk missing", { status: 404 });
  const firstChunkBuf = Buffer.from(firstChunk.data, "base64");
  const chunkSize = firstChunkBuf.length || VIDEO_CHUNK_BYTES;

  let total = Number(ep.sizeBytes || 0);
  if (!total) {
    const allMeta = await db.episodeChunk.findMany({
      where: { episodeId: id },
      orderBy: { idx: "asc" },
      select: { data: true },
    });
    total = allMeta.reduce((acc, c) => acc + Buffer.from(c.data, "base64").length, 0);
  }
  if (!total) return new Response("Episode video empty", { status: 404 });

  const mime = inferVideoMime(ep.mimeType, ep.videoUrl);
  const ext = mime === "video/webm" ? "webm" : mime === "video/quicktime" ? "mov" : "mp4";
  const dlName = safeFilename(`${ep.anime?.title || "scarf"}-S${ep.season}E${ep.num}.${ext}`);

  const baseHeaders = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": wantDownload ? "private, no-store" : "private, max-age=3600",
    "Content-Disposition": wantDownload
      ? `attachment; filename="scarf-S${ep.season}E${ep.num}.${ext}"; filename*=UTF-8''${encodeURIComponent(dlName)}`
      : "inline",
  };

  const rangeHeader = req.headers.get("range");
  let start = 0;
  let end = total - 1;
  let status = 200;

  if (rangeHeader) {
    const r = parseByteRange(rangeHeader, total);
    if (!r) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    start = r.start;
    end = Math.min(r.end, start + MAX_VIDEO_RANGE_BYTES - 1);
    status = 206;
  } else if (total > MAX_VIDEO_RANGE_BYTES) {
    start = 0;
    end = MAX_VIDEO_RANGE_BYTES - 1;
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

  const firstIdx = Math.floor(start / chunkSize);
  const lastIdx = Math.floor(end / chunkSize);
  const chunks =
    firstIdx === 0 && lastIdx === 0
      ? [{ idx: 0, buf: firstChunkBuf }]
      : (
          await db.episodeChunk.findMany({
            where: { episodeId: id, idx: { gte: firstIdx, lte: lastIdx } },
            orderBy: { idx: "asc" },
            select: { idx: true, data: true },
          })
        ).map((c) => ({ idx: c.idx, buf: c.idx === 0 ? firstChunkBuf : Buffer.from(c.data, "base64") }));
  if (!chunks.length) return new Response("Video chunk missing", { status: 404 });

  const parts = [];
  for (const c of chunks) {
    const buf = c.buf;
    const chunkStart = c.idx * chunkSize;
    const chunkEnd = chunkStart + buf.length - 1;
    const sliceStart = Math.max(0, start - chunkStart);
    const sliceEnd = Math.min(buf.length, Math.min(end, chunkEnd) - chunkStart + 1);
    if (sliceEnd > sliceStart) {
      parts.push(buf.subarray(sliceStart, sliceEnd));
    }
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
    return await handleStream(req, params, false);
  } catch (err) {
    console.error("episode stream GET error:", err?.message || err);
    return new Response("Stream error", { status: 500 });
  }
}

export async function HEAD(req, { params }) {
  try {
    return await handleStream(req, params, true);
  } catch {
    return new Response(null, { status: 500 });
  }
}

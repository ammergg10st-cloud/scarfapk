import { db } from "@/lib/db";
import { AUDIO_CHUNK_BYTES, inferAudioMime, MAX_STREAM_RANGE_BYTES, parseByteRange } from "@/lib/music.mjs";

export const dynamic = "force-dynamic";

function parseDataUrl(url) {
  const m = String(url || "").match(/^data:([^;,]+);base64,([\s\S]+)$/i);
  if (!m) return null;
  return { mime: m[1].toLowerCase(), buf: Buffer.from(m[2], "base64") };
}

async function handleStream(req, params, headOnly = false) {
  const id = params?.id;
  if (!id) return new Response("Not found", { status: 404 });

  const track = await db.track.findUnique({
    where: { id },
    select: { id: true, url: true, mimeType: true, sizeBytes: true, hasChunks: true },
  });
  if (!track) return new Response("Not found", { status: 404 });

  // External HTTP URLs -> redirect directly
  if (!track.hasChunks && /^https?:\/\//i.test(track.url || "")) {
    return Response.redirect(track.url, 302);
  }

  const rangeHeader = req.headers.get("range");

  // Legacy inline data: URL stored directly on Track.url
  if (!track.hasChunks && String(track.url || "").startsWith("data:")) {
    const parsed = parseDataUrl(track.url);
    if (!parsed) return new Response("Invalid audio data", { status: 400 });
    const total = parsed.buf.length;
    const mime = inferAudioMime(track.mimeType || parsed.mime, track.id);
    const baseHeaders = {
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400",
    };

    if (rangeHeader) {
      const r = parseByteRange(rangeHeader, total);
      if (!r) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
      }
      const end = Math.min(r.end, r.start + MAX_STREAM_RANGE_BYTES - 1);
      const slice = parsed.buf.subarray(r.start, end + 1);
      return new Response(headOnly ? null : slice, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${r.start}-${end}/${total}`,
          "Content-Length": String(slice.length),
        },
      });
    }

    return new Response(headOnly ? null : parsed.buf, {
      status: 200,
      headers: { ...baseHeaders, "Content-Length": String(total) },
    });
  }

  // Chunked DB storage (supports 25 MB+ files smoothly under Vercel 4.5 MB limit)
  if (!track.hasChunks) {
    return new Response("Track media missing", { status: 404 });
  }

  let total = Number(track.sizeBytes || 0);
  if (!total) {
    const allMeta = await db.trackChunk.findMany({ where: { trackId: id }, orderBy: { idx: "asc" }, select: { data: true } });
    total = allMeta.reduce((acc, c) => acc + Buffer.from(c.data, "base64").length, 0);
  }
  if (!total) return new Response("Track media empty", { status: 404 });

  const mime = inferAudioMime(track.mimeType, track.url);
  const baseHeaders = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  };

  let start = 0;
  let end = total - 1;
  let status = 200;

  if (rangeHeader) {
    const r = parseByteRange(rangeHeader, total);
    if (!r) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    start = r.start;
    end = Math.min(r.end, start + MAX_STREAM_RANGE_BYTES - 1);
    status = 206;
  } else if (total > MAX_STREAM_RANGE_BYTES) {
    // Force chunked 206 slice so large files never blow past Vercel's 4.5 MB response limit
    start = 0;
    end = MAX_STREAM_RANGE_BYTES - 1;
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

  const firstIdx = Math.floor(start / AUDIO_CHUNK_BYTES);
  const lastIdx = Math.floor(end / AUDIO_CHUNK_BYTES);
  const chunks = await db.trackChunk.findMany({
    where: { trackId: id, idx: { gte: firstIdx, lte: lastIdx } },
    orderBy: { idx: "asc" },
    select: { idx: true, data: true },
  });

  if (!chunks.length) return new Response("Track chunk missing", { status: 404 });

  const parts = [];
  for (const c of chunks) {
    const buf = Buffer.from(c.data, "base64");
    const chunkStart = c.idx * AUDIO_CHUNK_BYTES;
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
    console.error("music stream GET error:", err?.message || err);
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

import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { inferAudioMime, MAX_CHUNKED_AUDIO_BYTES, normalizeAudioUrl, publicTrack } from "@/lib/music.mjs";

const MAX_INLINE_DATA_URL_LEN = 3_900_000;

function cleanCover(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s.slice(0, 600);
  if (/^data:image\/[\w.+-]+;base64,/i.test(s) && s.length < 700_000) return s;
  return null;
}

export const GET = guard(async () => {
  const manage = can(await getUser(), "music:manage");
  const rows = await db.track.findMany({
    where: manage ? {} : { hidden: false },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(rows.map(publicTrack));
});

export const POST = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  const title = String(b.title || "").trim().slice(0, 120);
  if (!title) return Response.json({ error: "اكتب عنوان المقطع" }, { status: 400 });

  let artist = String(b.artist || "").trim().slice(0, 120);
  let album = String(b.album || "").trim().slice(0, 120);
  const albumId = typeof b.albumId === "string" && b.albumId.trim() ? b.albumId.trim() : null;
  const lyrics = String(b.lyrics || "").replace(/\r\n/g, "\n").slice(0, 10000);
  let cover = cleanCover(b.cover);
  if (cover === null) {
    return Response.json({ error: "صورة الألبوم كبيرة جدًا أو الرابط غير صالح" }, { status: 400 });
  }
  if (albumId) {
    const al = await db.album.findUnique({ where: { id: albumId } }).catch(() => null);
    if (al) {
      if (!album) album = al.title;
      if (!artist && al.artist) artist = al.artist;
      if (!cover && al.cover) cover = al.cover;
    }
  }

  // Mode 1: chunked upload initialization (up to 25 MB directly in PostgreSQL without R2)
  if (b.chunked) {
    const sizeBytes = Number(b.sizeBytes || 0);
    if (sizeBytes <= 0 || sizeBytes > MAX_CHUNKED_AUDIO_BYTES) {
      return Response.json({ error: "الحد الأقصى للملف بدون R2 هو 25MB (فعّل R2 للملفات الأكبر)." }, { status: 400 });
    }
    const mimeType = inferAudioMime(b.mimeType, b.fileName || "");
    const track = await db.track.create({
      data: {
        title,
        artist,
        album,
        albumId,
        cover,
        lyrics,
        url: "/api/music/stream/pending",
        mimeType,
        sizeBytes,
        hasChunks: false,
        hidden: true, // revealed once last chunk completes
      },
    });
    await db.track.update({ where: { id: track.id }, data: { url: `/api/music/stream/${track.id}` } });
    await logActivity({
      user: me,
      action: "create",
      entityType: "music",
      entityId: track.id,
      title: track.title,
      details: `${artist || "صوت"}${album ? " • " + album : ""} (${(sizeBytes / 1024 / 1024).toFixed(1)} MB)`,
    });
    return Response.json(publicTrack({ ...track, url: `/api/music/stream/${track.id}` }));
  }

  // Mode 2: external URL (R2 / Drive / Dropbox / direct MP3 / MP4) or small legacy inline data URL
  const rawUrl = String(b.url || "").trim();
  const cleanUrl = normalizeAudioUrl(rawUrl);
  if (!cleanUrl) return Response.json({ error: "رابط الصوت أو الفيديو غير صالح" }, { status: 400 });
  if (cleanUrl.startsWith("data:") && cleanUrl.length > MAX_INLINE_DATA_URL_LEN) {
    return Response.json({ error: "حجم الملف أكبر من الحد المباشر — استخدم الرفع المجزأ (حتى 25MB)." }, { status: 400 });
  }

  const mimeType = inferAudioMime(b.mimeType, cleanUrl);
  const track = await db.track.create({
    data: {
      title,
      artist,
      album,
      albumId,
      cover,
      lyrics,
      url: cleanUrl,
      mimeType,
      sizeBytes: Number(b.sizeBytes || 0) || 0,
      hasChunks: false,
    },
  });
  await logActivity({
    user: me,
    action: "create",
    entityType: "music",
    entityId: track.id,
    title: track.title,
    details: `${artist || ""}${album ? " • " + album : ""}`.trim() || (mimeType.startsWith("video/") ? "فيديو بصوت" : "MP3 / صوت"),
  });
  return Response.json(publicTrack(track));
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  if (!b.id) return Response.json({ error: "معرّف المقطع مفقود" }, { status: 400 });

  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.artist === "string") d.artist = b.artist.trim().slice(0, 120);
  if (typeof b.album === "string") d.album = b.album.trim().slice(0, 120);
  if ("albumId" in b) {
    const aid = typeof b.albumId === "string" && b.albumId.trim() ? b.albumId.trim() : null;
    d.albumId = aid;
    if (aid) {
      const al = await db.album.findUnique({ where: { id: aid } }).catch(() => null);
      if (al && !d.album) d.album = al.title;
    }
  }
  if (typeof b.lyrics === "string") d.lyrics = b.lyrics.replace(/\r\n/g, "\n").slice(0, 10000);
  if ("cover" in b) {
    const c = cleanCover(b.cover);
    if (c === null) return Response.json({ error: "صورة الألبوم كبيرة جدًا أو الرابط غير صالح" }, { status: 400 });
    d.cover = c;
  }
  if (typeof b.url === "string" && b.url.trim() && !b.url.startsWith("/api/music/stream/")) {
    const cleanUrl = normalizeAudioUrl(b.url);
    if (!cleanUrl) return Response.json({ error: "رابط الصوت/الفيديو غير صالح" }, { status: 400 });
    if (cleanUrl.startsWith("data:") && cleanUrl.length > MAX_INLINE_DATA_URL_LEN) {
      return Response.json({ error: "حجم الملف أكبر من الحد المباشر" }, { status: 400 });
    }
    d.url = cleanUrl;
    d.hasChunks = false;
    d.mimeType = inferAudioMime(b.mimeType, cleanUrl);
  }
  if ("hidden" in b) d.hidden = !!b.hidden;

  const updated = await db.track.update({ where: { id: b.id }, data: d });
  await logActivity({
    user: me,
    action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update",
    entityType: "music",
    entityId: updated.id,
    title: updated.title,
  });
  return Response.json(publicTrack(updated));
});

export const DELETE = guard(async (req) => {
  const me = await needPerm("music:manage");
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.track.findUnique({ where: { id }, select: { id: true, title: true } });
  await db.track.delete({ where: { id } });
  await logActivity({ user: me, action: "delete", entityType: "music", entityId: id || "", title: cur?.title || id || "" });
  return Response.json({ ok: true });
});

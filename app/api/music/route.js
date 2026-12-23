import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

// Vercel serverless payload max is 4.5 MB, so inline base64 supports up to ~3.15 MB raw audio/video.
const MAX_DATA_URL_LEN = 4_350_000;
const MAX_COVER_LEN = 550_000;

function validMediaUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^data:(audio|video)\/[\w.+-]+;base64,/i.test(s)) {
    if (s.length > MAX_DATA_URL_LEN) return null;
    return s;
  }
  return null;
}

function validCover(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s.slice(0, 600);
  if (/^data:image\/[\w.+-]+;base64,/i.test(s) && s.length <= MAX_COVER_LEN) return s;
  return null;
}

export const GET = guard(async () => {
  const manage = can(await getUser(), "music:manage");
  return Response.json(await db.track.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "desc" } }));
});

export const POST = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  if (!b.title?.trim() || !b.url) return Response.json({ error: "اكتب عنوان المقطع وأضف ملفًا أو رابطًا" }, { status: 400 });
  const cleanUrl = validMediaUrl(b.url);
  if (!cleanUrl) {
    return Response.json(
      {
        error:
          "حجم الملف كبير جدًا للرفع المباشر على Vercel (الحد ~3.1MB). للملفات الأكبر (10MB–200MB+) فعّل Cloudflare R2 المجاني (10GB) أو ضع رابط YouTube / SoundCloud / Drive / MP3.",
      },
      { status: 400 }
    );
  }
  const cover = validCover(b.cover);
  if (cover === null) {
    return Response.json({ error: "صورة الغلاف غير صالحة أو كبيرة جدًا" }, { status: 400 });
  }
  const track = await db.track.create({
    data: {
      title: b.title.trim().slice(0, 120),
      artist: String(b.artist || "").trim().slice(0, 120),
      url: cleanUrl,
      cover,
    },
  });
  await logActivity({
    user: me,
    action: "create",
    entityType: "music",
    entityId: track.id,
    title: track.title,
    details: track.artist || (cleanUrl.startsWith("data:video/") || /\.(mp4|webm|mov)/i.test(cleanUrl) ? "فيديو بصوت" : "MP3 / صوت"),
  });
  return Response.json(track);
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.artist === "string") d.artist = b.artist.trim().slice(0, 120);
  if (typeof b.url === "string" && b.url.trim()) {
    const cleanUrl = validMediaUrl(b.url);
    if (!cleanUrl) return Response.json({ error: "رابط الصوت/الفيديو غير صالح أو كبير جدًا" }, { status: 400 });
    d.url = cleanUrl;
  }
  if ("cover" in b) {
    const cover = validCover(b.cover);
    if (cover === null) return Response.json({ error: "صورة الغلاف غير صالحة أو كبيرة جدًا" }, { status: 400 });
    d.cover = cover;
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
  return Response.json(updated);
});

export const DELETE = guard(async (req) => {
  const me = await needPerm("music:manage");
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.track.findUnique({ where: { id }, select: { id: true, title: true } });
  await db.track.delete({ where: { id } });
  await logActivity({ user: me, action: "delete", entityType: "music", entityId: id || "", title: cur?.title || id || "" });
  return Response.json({ ok: true });
});

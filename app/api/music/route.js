import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

const MAX_DATA_URL_LEN = 3_900_000;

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

export const GET = guard(async () => {
  const manage = can(await getUser(), "music:manage");
  return Response.json(await db.track.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "asc" } }));
});

export const POST = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  if (!b.title?.trim() || !b.url) return Response.json({ error: "بيانات ناقصة" }, { status: 400 });
  const cleanUrl = validMediaUrl(b.url);
  if (!cleanUrl) {
    return Response.json(
      { error: "الرابط غير صالح أو حجم الملف كبير جدًا بدون Cloudflare R2 (الحد المباشر ~2.8MB)." },
      { status: 400 }
    );
  }
  const track = await db.track.create({
    data: { title: b.title.trim().slice(0, 120), artist: String(b.artist || "").trim().slice(0, 120), url: cleanUrl },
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

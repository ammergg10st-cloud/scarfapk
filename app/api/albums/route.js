import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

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
  const rows = await db.album.findMany({
    where: manage ? {} : { hidden: false },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { tracks: true } },
    },
  });
  return Response.json(
    rows.map((a) => ({
      ...a,
      trackCount: a._count?.tracks || 0,
      _count: undefined,
    }))
  );
});

export const POST = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  const title = String(b.title || "").trim().slice(0, 120);
  if (!title) return Response.json({ error: "اكتب اسم الألبوم" }, { status: 400 });

  const cover = cleanCover(b.cover);
  if (cover === null) {
    return Response.json({ error: "صورة الألبوم كبيرة جدًا أو الرابط غير صالح" }, { status: 400 });
  }

  const album = await db.album.create({
    data: {
      title,
      artist: String(b.artist || "").trim().slice(0, 120),
      description: String(b.description || "").trim().slice(0, 800),
      cover,
    },
  });
  await logActivity({
    user: me,
    action: "create",
    entityType: "music",
    entityId: album.id,
    title: `ألبوم: ${album.title}`,
    details: album.artist || "",
  });
  return Response.json({ ...album, trackCount: 0 });
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("music:manage");
  const b = await req.json();
  if (!b.id) return Response.json({ error: "معرّف الألبوم مفقود" }, { status: 400 });

  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.artist === "string") d.artist = b.artist.trim().slice(0, 120);
  if (typeof b.description === "string") d.description = b.description.trim().slice(0, 800);
  if ("cover" in b) {
    const c = cleanCover(b.cover);
    if (c === null) return Response.json({ error: "صورة الألبوم كبيرة جدًا أو الرابط غير صالح" }, { status: 400 });
    d.cover = c;
  }
  if ("hidden" in b) d.hidden = Boolean(b.hidden);

  const updated = await db.album.update({ where: { id: b.id }, data: d });
  if (d.title) {
    await db.track.updateMany({ where: { albumId: updated.id }, data: { album: updated.title } }).catch(() => {});
  }
  await logActivity({
    user: me,
    action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update",
    entityType: "music",
    entityId: updated.id,
    title: `ألبوم: ${updated.title}`,
  });
  return Response.json(updated);
});

export const DELETE = guard(async (req) => {
  const me = await needPerm("music:manage");
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.album.findUnique({ where: { id }, select: { id: true, title: true } });
  await db.album.delete({ where: { id } });
  await logActivity({
    user: me,
    action: "delete",
    entityType: "music",
    entityId: id || "",
    title: `ألبوم: ${cur?.title || id || ""}`,
  });
  return Response.json({ ok: true });
});

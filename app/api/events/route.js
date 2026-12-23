import { db } from "@/lib/db";
import { getUser, isAdmin, needAdmin, needPerm, guard } from "@/lib/auth";
import { notifyEventBroadcast, markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

function parseDate(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const GET = guard(async () => {
  const manage = isAdmin(await getUser());
  return Response.json(
    await db.event.findMany({
      where: manage ? {} : { hidden: false },
      orderBy: { createdAt: "desc" },
    })
  );
});

export const POST = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  if (!b.title?.trim()) return Response.json({ error: "اكتب عنوان الحدث أو المسابقة" }, { status: 400 });
  const kind = b.kind === "contest" ? "contest" : "event";
  const link = typeof b.link === "string" && /^https?:\/\//i.test(b.link.trim()) ? b.link.trim() : "";
  const ev = await db.event.create({
    data: {
      title: String(b.title).trim().slice(0, 120),
      description: String(b.description || "").trim().slice(0, 1500),
      prize: String(b.prize || "").trim().slice(0, 160),
      kind,
      banner: typeof b.banner === "string" ? b.banner : "",
      link,
      startsAt: parseDate(b.startsAt),
      endsAt: parseDate(b.endsAt),
    },
  });
  const mailResult = await notifyEventBroadcast({
    id: ev.id,
    title: ev.title,
    description: ev.description,
    prize: ev.prize,
    kind: ev.kind,
    startsAt: ev.startsAt,
    endsAt: ev.endsAt,
  });
  await logActivity({
    user: me,
    action: "create",
    entityType: "event",
    entityId: ev.id,
    title: ev.title,
    details: `${kind === "contest" ? "مسابقة" : "حدث"}${ev.prize ? " • " + ev.prize : ""}`,
  });
  return Response.json({ ...ev, mailResult });
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("news:manage");
  const b = await req.json();
  if (!b.id) return Response.json({ error: "معرّف الحدث مفقود" }, { status: 400 });
  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.description === "string") d.description = b.description.trim().slice(0, 1500);
  if (typeof b.prize === "string") d.prize = b.prize.trim().slice(0, 160);
  if (b.kind === "contest" || b.kind === "event") d.kind = b.kind;
  if ("banner" in b && typeof b.banner === "string") d.banner = b.banner;
  if ("link" in b) d.link = typeof b.link === "string" && /^https?:\/\//i.test(b.link.trim()) ? b.link.trim() : "";
  if ("startsAt" in b) d.startsAt = parseDate(b.startsAt);
  if ("endsAt" in b) d.endsAt = parseDate(b.endsAt);
  if ("hidden" in b) d.hidden = !!b.hidden;
  const ev = await db.event.update({ where: { id: b.id }, data: d });

  let mailResult = null;
  if (b.resendMail && isAdmin(me)) {
    mailResult = await notifyEventBroadcast({
      id: ev.id,
      title: ev.title,
      description: ev.description,
      prize: ev.prize,
      kind: ev.kind,
      startsAt: ev.startsAt,
      endsAt: ev.endsAt,
    });
  }

  await logActivity({
    user: me,
    action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update",
    entityType: "event",
    entityId: ev.id,
    title: ev.title,
    details: b.resendMail ? "مع إعادة إرسال الإشعار" : "",
  });
  return Response.json({ ...ev, ...(mailResult ? { mailResult } : {}) });
});

export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.event.findUnique({ where: { id }, select: { title: true } });
  await db.event.delete({ where: { id } });
  await markNotificationsRemoved([`/events#${id}`]);
  await logActivity({ user: me, action: "delete", entityType: "event", entityId: id || "", title: cur?.title || id || "" });
  return Response.json({ ok: true });
});

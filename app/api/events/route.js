import { db } from "@/lib/db";
import { getUser, isAdmin, needAdmin, needPerm, guard } from "@/lib/auth";
import { notifyEventBroadcast, markNotificationsRemoved } from "@/lib/notify";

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
  await needAdmin();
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
      startsAt: b.startsAt ? new Date(b.startsAt) : null,
      endsAt: b.endsAt ? new Date(b.endsAt) : null,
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
  return Response.json({ ...ev, mailResult });
});

export const PATCH = guard(async (req) => {
  await needPerm("news:manage");
  const b = await req.json();
  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.description === "string") d.description = b.description.trim().slice(0, 1500);
  if (typeof b.prize === "string") d.prize = b.prize.trim().slice(0, 160);
  if (b.kind === "contest" || b.kind === "event") d.kind = b.kind;
  if (typeof b.banner === "string") d.banner = b.banner;
  if ("link" in b) d.link = typeof b.link === "string" && /^https?:\/\//i.test(b.link.trim()) ? b.link.trim() : "";
  if ("startsAt" in b) d.startsAt = b.startsAt ? new Date(b.startsAt) : null;
  if ("endsAt" in b) d.endsAt = b.endsAt ? new Date(b.endsAt) : null;
  if ("hidden" in b) d.hidden = !!b.hidden;
  return Response.json(await db.event.update({ where: { id: b.id }, data: d }));
});

export const DELETE = guard(async (req) => {
  await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  await db.event.delete({ where: { id } });
  await markNotificationsRemoved([`/events#${id}`]);
  return Response.json({ ok: true });
});

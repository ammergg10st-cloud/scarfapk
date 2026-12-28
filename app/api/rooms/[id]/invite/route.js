import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";

export const dynamic = "force-dynamic";

// Search / invite specific friends OR nudge offline invited members
export const POST = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room || room.closed) return Response.json({ error: "الغرفة غير موجودة أو مغلقة" }, { status: 404 });

  if (room.hostId !== u.id && !isAdmin(u)) {
    return Response.json({ error: "صاحب الغرفة فقط يقدر يبعت دعوات أو تنبيهات" }, { status: 403 });
  }

  const b = await req.json();

  // Gentle ping to invited members who are currently offline
  if (b.action === "nudge") {
    const cutoff = new Date(Date.now() - 35000);
    const offline = await db.watchRoomMember.findMany({
      where: { roomId: room.id, userId: { not: u.id }, lastSeen: { lt: cutoff } },
      select: { userId: true },
      take: 30,
    });
    if (!offline.length) {
      return Response.json({ ok: true, nudged: 0, message: "كل الأعضاء المدعوين أونلاين بالفعل!" });
    }
    await Promise.all(
      offline.map((m) =>
        notifyUser({
          userId: m.userId,
          title: `🍿 ${u.name} مستنيك في الغرفة!`,
          body: `يلا ادخل «${room.title}» عشان نبدأ المشاهدة مع بعض! (كود: ${room.code})`,
          link: `/room/${room.id}`,
          kind: "event",
        })
      )
    );
    await db.watchRoomMessage.create({
      data: { roomId: room.id, userId: u.id, kind: "system", text: `🔔 بعت ${u.name} تنبيه تذكير للأعضاء غير المتصلين (${offline.length})` },
    });
    return Response.json({ ok: true, nudged: offline.length });
  }

  const userIds = Array.isArray(b.userIds)
    ? [...new Set(b.userIds.map((x) => String(x || "").trim()).filter((x) => x && x !== u.id))].slice(0, 40)
    : [];
  if (!userIds.length) {
    return Response.json({ error: "اختر عضوًا واحدًا على الأقل للدعوة" }, { status: 400 });
  }

  const users = await db.user.findMany({
    where: { id: { in: userIds }, banned: false },
    select: { id: true, name: true },
  });

  await Promise.all(
    users.map(async (target) => {
      await db.watchRoomMember.upsert({
        where: { roomId_userId: { roomId: room.id, userId: target.id } },
        create: { roomId: room.id, userId: target.id, role: "member", invited: true },
        update: { invited: true },
      });
      await notifyUser({
        userId: target.id,
        title: `🍿 دعوة من ${u.name} لغرفة مشاهدة`,
        body: `«${room.title}»${room.videoTitle ? ` • ${room.videoTitle}` : ""} — كود: ${room.code}`,
        link: `/room/${room.id}`,
        kind: "event",
      });
    })
  );

  if (users.length > 0) {
    await db.watchRoomMessage.create({
      data: {
        roomId: room.id,
        userId: u.id,
        kind: "system",
        text: `📨 بعت ${u.name} دعوة إلى: ${users.map((x) => x.name).join("، ")}`,
      },
    });
  }

  return Response.json({ ok: true, invited: users.length });
});

// Remove / kick a member from the room
export const DELETE = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const userId = new URL(req.url).searchParams.get("userId") || "";
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  if (room.hostId !== u.id && !isAdmin(u) && userId !== u.id) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }
  if (userId === room.hostId) {
    return Response.json({ error: "لا يمكن طرد صاحب الغرفة" }, { status: 400 });
  }
  await db.watchRoomMember.deleteMany({ where: { roomId: id, userId } });
  return Response.json({ ok: true });
});

import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { generateRoomCode, normalizeRoomCode, safeRoomVideoUrl } from "@/lib/rooms.mjs";

export const dynamic = "force-dynamic";

export const GET = guard(async (req) => {
  const u = await needUser();
  const sp = new URL(req.url).searchParams;
  const codeParam = normalizeRoomCode(sp.get("code") || "");

  if (codeParam) {
    const found = await db.watchRoom.findUnique({
      where: { code: codeParam },
      select: { id: true, code: true, title: true, privacy: true, closed: true, hostId: true },
    });
    if (!found || found.closed) {
      return Response.json({ error: "لا توجد غرفة نشطة بهذا الكود" }, { status: 404 });
    }
    // Joining by explicit valid code grants membership for link/public rooms
    if (found.privacy !== "invite" || found.hostId === u.id) {
      await db.watchRoomMember.upsert({
        where: { roomId_userId: { roomId: found.id, userId: u.id } },
        create: { roomId: found.id, userId: u.id, role: found.hostId === u.id ? "host" : "member", invited: true },
        update: { lastSeen: new Date() },
      });
    } else {
      const mem = await db.watchRoomMember.findUnique({
        where: { roomId_userId: { roomId: found.id, userId: u.id } },
      });
      if (!mem) {
        return Response.json({ error: "هذه الغرفة بدعوة فقط — اطلب من صاحب الغرفة يبعتلك دعوة" }, { status: 403 });
      }
    }
    return Response.json({ id: found.id, code: found.code, title: found.title });
  }

  const rooms = await db.watchRoom.findMany({
    where: {
      OR: [
        { closed: false, privacy: "public" },
        { hostId: u.id },
        { closed: false, members: { some: { userId: u.id } } },
      ],
    },
    orderBy: [{ closed: "asc" }, { updatedAt: "desc" }],
    take: 40,
    include: {
      host: { select: { id: true, name: true, photo: true, frameStyle: true } },
      members: { select: { userId: true, inVoice: true, lastSeen: true, invited: true } },
      _count: { select: { messages: true } },
    },
  });

  const now = Date.now();
  return Response.json(
    rooms.map((r) => {
      const online = r.members.filter((m) => now - new Date(m.lastSeen).getTime() < 35000).length;
      const inVoice = r.members.filter((m) => m.inVoice && now - new Date(m.lastSeen).getTime() < 35000).length;
      const isHost = r.hostId === u.id;
      const isInvited = r.members.some((m) => m.userId === u.id && m.invited);
      return {
        id: r.id,
        code: r.code,
        title: r.title,
        privacy: r.privacy,
        closed: r.closed,
        allowGuestCtrl: r.allowGuestCtrl,
        videoTitle: r.videoTitle,
        videoPoster: r.videoPoster,
        episodeId: r.episodeId,
        isPlaying: r.isPlaying,
        host: r.host,
        memberCount: r.members.length,
        onlineCount: online,
        voiceCount: inVoice,
        messageCount: r._count.messages,
        isHost,
        isInvited,
        updatedAt: r.updatedAt,
      };
    })
  );
});

export const POST = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();

  const title = String(b.title || "").trim().slice(0, 80);
  if (title.length < 2) {
    return Response.json({ error: "اكتب اسم للغرفة (حرفين على الأقل)" }, { status: 400 });
  }

  const privacy = ["public", "link", "invite"].includes(b.privacy) ? b.privacy : "invite";
  const allowGuestCtrl = Boolean(b.allowGuestCtrl);

  let episodeId = null;
  let videoUrl = safeRoomVideoUrl(b.videoUrl);
  let videoTitle = String(b.videoTitle || "").trim().slice(0, 120);
  let videoPoster = typeof b.videoPoster === "string" && (/^https?:\/\//i.test(b.videoPoster) || b.videoPoster.startsWith("data:image/"))
    ? b.videoPoster.slice(0, 350000)
    : "";

  if (b.episodeId) {
    const ep = await db.episode.findUnique({
      where: { id: String(b.episodeId) },
      include: { anime: { select: { title: true, cover: true } } },
    });
    if (!ep) return Response.json({ error: "الحلقة غير موجودة" }, { status: 404 });
    episodeId = ep.id;
    videoUrl = ep.hlsUrl || ep.videoUrl || (ep.hasChunks ? `/api/episodes/stream/${ep.id}` : "");
    videoTitle = `${ep.anime.title} — م${ep.season} ح${ep.num}${ep.title ? `: ${ep.title}` : ""}`.slice(0, 120);
    videoPoster = ep.thumbnailUrl || ep.anime.cover || "";
  }

  // Generate unique 6-char room code
  let code = generateRoomCode(6);
  for (let i = 0; i < 6; i++) {
    const exists = await db.watchRoom.findUnique({ where: { code }, select: { id: true } });
    if (!exists) break;
    code = generateRoomCode(6);
  }

  const room = await db.watchRoom.create({
    data: {
      code,
      title,
      hostId: u.id,
      privacy,
      allowGuestCtrl,
      episodeId,
      videoUrl,
      videoTitle,
      videoPoster,
      isPlaying: false,
      currentTime: 0,
      syncAt: new Date(),
      members: {
        create: [{ userId: u.id, role: "host", invited: true }],
      },
    },
  });

  // Invite selected friends right away & notify them in-app + Push
  const inviteIds = Array.isArray(b.inviteIds)
    ? [...new Set(b.inviteIds.map((x) => String(x || "").trim()).filter((id) => id && id !== u.id))].slice(0, 40)
    : [];

  if (inviteIds.length > 0) {
    const validUsers = await db.user.findMany({
      where: { id: { in: inviteIds }, banned: false },
      select: { id: true },
    });
    await Promise.all(
      validUsers.map(async (target) => {
        await db.watchRoomMember.upsert({
          where: { roomId_userId: { roomId: room.id, userId: target.id } },
          create: { roomId: room.id, userId: target.id, role: "member", invited: true },
          update: { invited: true },
        });
        await notifyUser({
          userId: target.id,
          title: `🍿 دعوة من ${u.name} لغرفة مشاهدة`,
          body: `«${room.title}»${videoTitle ? ` • ${videoTitle}` : ""} — اضغط للانضمام الآن!`,
          link: `/room/${room.id}`,
          kind: "event",
        });
      })
    );
  }

  await db.watchRoomMessage.create({
    data: {
      roomId: room.id,
      userId: u.id,
      kind: "system",
      text: `🎬 أنشأ ${u.name} الغرفة (${code})${videoTitle ? ` — ${videoTitle}` : ""}`,
    },
  });

  return Response.json({ id: room.id, code: room.code });
});

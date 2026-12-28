import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";
import { computeLiveTime, parsePoll, safeRoomVideoUrl } from "@/lib/rooms.mjs";

export const dynamic = "force-dynamic";

const PRESENCE_MS = 35000;

async function canAccess(room, user) {
  if (!room) return { ok: false, status: 404, error: "الغرفة غير موجودة" };
  if (room.closed && room.hostId !== user.id && !isAdmin(user)) {
    return { ok: false, status: 410, error: "تم إغلاق هذه الغرفة من قِبل صاحبها" };
  }
  if (room.hostId === user.id || isAdmin(user)) return { ok: true, isHost: room.hostId === user.id, isAdmin: isAdmin(user) };
  if (room.privacy === "public" || room.privacy === "link") {
    return { ok: true, isHost: false, isAdmin: false };
  }
  const mem = await db.watchRoomMember.findUnique({
    where: { roomId_userId: { roomId: room.id, userId: user.id } },
  });
  if (!mem) {
    return { ok: false, status: 403, error: "هذه الغرفة مقفولة أو بدعوة فقط — اطلب من صاحب الغرفة يفتحها أو يبعتلك دعوة" };
  }
  return { ok: true, isHost: false, isAdmin: false };
}

export const GET = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  if (!id) return Response.json({ error: "غرفة غير صالحة" }, { status: 400 });

  const room = await db.watchRoom.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, name: true, photo: true, frameStyle: true } },
    },
  });
  const acc = await canAccess(room, u);
  if (!acc.ok) return Response.json({ error: acc.error }, { status: acc.status });

  // Heartbeat current user presence
  const sp = new URL(req.url).searchParams;
  const voiceParam = sp.get("inVoice");
  const mutedParam = sp.get("muted");
  const presenceUpdate = { lastSeen: new Date() };
  if (voiceParam === "1" || voiceParam === "0") presenceUpdate.inVoice = voiceParam === "1";
  if (mutedParam === "1" || mutedParam === "0") presenceUpdate.muted = mutedParam === "1";

  await db.watchRoomMember.upsert({
    where: { roomId_userId: { roomId: id, userId: u.id } },
    create: {
      roomId: id,
      userId: u.id,
      role: room.hostId === u.id ? "host" : "member",
      invited: room.hostId === u.id,
      inVoice: voiceParam === "1",
      muted: mutedParam === "1",
      lastSeen: new Date(),
    },
    update: presenceUpdate,
  });

  const sinceReaction = new Date(Date.now() - 10000);
  const [members, messages, reactions, polls, pinMsg] = await Promise.all([
    db.watchRoomMember.findMany({
      where: { roomId: id },
      include: {
        user: { select: { id: true, name: true, photo: true, frameStyle: true, role: true, tier: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.watchRoomMessage.findMany({
      where: { roomId: id, kind: { not: "pin" } },
      orderBy: { createdAt: "desc" },
      take: 50,
      // Do NOT include user.photo here (huge Base64 repeated on every message burns DB transfer!).
      // Client resolves photo from the deduplicated `members` array by userId.
      select: {
        id: true,
        userId: true,
        kind: true,
        text: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    db.watchRoomReaction.findMany({
      where: { roomId: id, createdAt: { gte: sinceReaction } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.watchRoomPoll.findMany({
      where: { roomId: id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    db.watchRoomMessage.findFirst({
      where: { roomId: id, kind: "pin" },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  const now = Date.now();
  return Response.json(
    {
      room: {
        id: room.id,
        code: room.code,
        title: room.title,
        hostId: room.hostId,
        host: room.host,
        privacy: room.privacy,
        allowGuestCtrl: room.allowGuestCtrl,
        episodeId: room.episodeId,
        videoUrl: room.videoUrl,
        videoTitle: room.videoTitle,
        videoPoster: room.videoPoster,
        isPlaying: room.isPlaying,
        currentTime: computeLiveTime(room),
        rawTime: room.currentTime,
        syncAt: room.syncAt,
        closed: room.closed,
        pinnedNote: pinMsg ? { id: pinMsg.id, text: pinMsg.text, by: pinMsg.user?.name || "" } : null,
      },
      me: { id: u.id, name: u.name, isHost: room.hostId === u.id, isAdmin: isAdmin(u) },
      members: members.map((m) => ({
        userId: m.userId,
        name: m.user.name,
        photo: m.user.photo,
        frameStyle: m.user.frameStyle,
        role: m.role,
        invited: m.invited,
        inVoice: m.inVoice && now - new Date(m.lastSeen).getTime() < PRESENCE_MS,
        muted: m.muted,
        online: now - new Date(m.lastSeen).getTime() < PRESENCE_MS,
      })),
      messages: messages.reverse().map((m) => ({
        id: m.id,
        userId: m.userId,
        userName: m.user?.name || "عضو",
        kind: m.kind,
        // Never send raw Base64 voice payloads on every poll; serve cached binary via /voice/[msgId]!
        text: m.kind === "voice" ? `/api/rooms/${id}/voice/${m.id}` : m.text,
        createdAt: m.createdAt,
      })),
      reactions,
      polls: polls.map(parsePoll),
      serverNow: now,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
});

export const PATCH = guard(async (req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room) return Response.json({ error: "الغرفة غير موجودة" }, { status: 404 });

  const isHostOrAdmin = room.hostId === u.id || isAdmin(u);
  const b = await req.json();

  const isPlaybackOnly =
    !("title" in b) &&
    !("privacy" in b) &&
    !("allowGuestCtrl" in b) &&
    !("closed" in b) &&
    !("episodeId" in b) &&
    !("videoUrl" in b);

  if (isPlaybackOnly) {
    if (!isHostOrAdmin && !room.allowGuestCtrl) {
      return Response.json({ error: "صاحب الغرفة فقط يتحكم في التشغيل" }, { status: 403 });
    }
    const data = { syncAt: new Date() };
    if (typeof b.isPlaying === "boolean") data.isPlaying = b.isPlaying;
    if (typeof b.currentTime === "number" && Number.isFinite(b.currentTime)) {
      data.currentTime = Math.max(0, b.currentTime);
    }
    const updated = await db.watchRoom.update({ where: { id }, data });
    return Response.json({ ok: true, isPlaying: updated.isPlaying, currentTime: updated.currentTime, syncAt: updated.syncAt });
  }

  if (!isHostOrAdmin) {
    return Response.json({ error: "صاحب الغرفة فقط يقدر يعدّل الإعدادات" }, { status: 403 });
  }

  const data = {};
  if (typeof b.title === "string" && b.title.trim().length >= 2) data.title = b.title.trim().slice(0, 80);
  if (["public", "link", "invite"].includes(b.privacy) && b.privacy !== room.privacy) {
    data.privacy = b.privacy;
    const privLabel = b.privacy === "invite" ? "🔒 قفل الغرفة (بدعوة فقط)" : b.privacy === "link" ? "🔗 فتح الغرفة بالرابط/الكود" : "🌍 فتح الغرفة للجميع";
    await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "system", text: `${privLabel} بواسطة ${u.name}` },
    });
  }
  if (typeof b.allowGuestCtrl === "boolean") data.allowGuestCtrl = b.allowGuestCtrl;
  if (typeof b.closed === "boolean" && b.closed !== room.closed) {
    data.closed = b.closed;
    if (b.closed) {
      data.isPlaying = false;
      data.syncAt = new Date();
      // Disconnect everyone from voice when closing room
      await db.watchRoomMember.updateMany({ where: { roomId: id }, data: { inVoice: false, muted: false } });
      await db.watchRoomMessage.create({
        data: { roomId: id, userId: u.id, kind: "system", text: `🌙 أغلق ${u.name} الغرفة وأنهى السهرة.` },
      });
    } else {
      await db.watchRoomMessage.create({
        data: { roomId: id, userId: u.id, kind: "system", text: `🔓 أعاد ${u.name} فتح الغرفة — أهلاً بالجميع!` },
      });
    }
  }

  if (b.episodeId) {
    const ep = await db.episode.findUnique({
      where: { id: String(b.episodeId) },
      include: { anime: { select: { title: true, cover: true } } },
    });
    if (!ep) return Response.json({ error: "الحلقة غير موجودة" }, { status: 404 });
    data.episodeId = ep.id;
    data.videoUrl = ep.hlsUrl || ep.videoUrl || (ep.hasChunks ? `/api/episodes/stream/${ep.id}` : "");
    data.videoTitle = `${ep.anime.title} — م${ep.season} ح${ep.num}${ep.title ? `: ${ep.title}` : ""}`.slice(0, 120);
    data.videoPoster = ep.thumbnailUrl || ep.anime.cover || "";
    data.currentTime = 0;
    data.isPlaying = false;
    data.syncAt = new Date();
    await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "system", text: `🔄 غيّر ${u.name} الحلقة إلى: ${data.videoTitle}` },
    });
  } else if ("videoUrl" in b) {
    const clean = safeRoomVideoUrl(b.videoUrl);
    if (!clean) return Response.json({ error: "الرابط غير صالح" }, { status: 400 });
    data.episodeId = null;
    data.videoUrl = clean;
    data.videoTitle = String(b.videoTitle || "فيديو خارجي").trim().slice(0, 120);
    data.videoPoster = "";
    data.currentTime = 0;
    data.isPlaying = false;
    data.syncAt = new Date();
    await db.watchRoomMessage.create({
      data: { roomId: id, userId: u.id, kind: "system", text: `📺 شغّل ${u.name}: ${data.videoTitle}` },
    });
  }

  const updated = await db.watchRoom.update({ where: { id }, data });
  return Response.json({ ok: true, room: updated });
});

export const DELETE = guard(async (_req, { params }) => {
  const u = await needUser();
  const id = params?.id;
  const room = await db.watchRoom.findUnique({ where: { id } });
  if (!room) return Response.json({ ok: true });
  if (room.hostId !== u.id && !isAdmin(u)) {
    return Response.json({ error: "صاحب الغرفة فقط يقدر يمسحها" }, { status: 403 });
  }
  await db.watchRoom.delete({ where: { id } });
  return Response.json({ ok: true });
});

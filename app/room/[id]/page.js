import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can } from "@/lib/auth";
import { computeLiveTime, parsePoll } from "@/lib/rooms.mjs";
import WatchRoomClient from "@/components/WatchRoomClient";

export const dynamic = "force-dynamic";

const PRESENCE_MS = 35000;

export default async function WatchRoomPage({ params }) {
  const u = await getUser();
  if (!u) redirect("/login");

  const id = params?.id;
  const room = await db.watchRoom.findUnique({
    where: { id },
    include: {
      host: { select: { id: true, name: true, photo: true, frameStyle: true } },
    },
  });

  if (!room) {
    return (
      <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>🚪</div>
        <h3>الغرفة غير موجودة أو تم حذفها</h3>
        <p className="hint">ممكن يكون صاحب الغرفة أنهى السهرة وحذفها.</p>
        <Link href="/rooms" className="btn p">العودة لغرف المشاهدة</Link>
      </div>
    );
  }

  const admin = isAdmin(u);
  const isHost = room.hostId === u.id;

  if (room.closed && !isHost && !admin) {
    return (
      <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>🌙</div>
        <h3>تم إغلاق هذه الغرفة</h3>
        <p className="hint">انتهت السهرة في «{room.title}». تقدر تنشئ غرفة جديدة أو تدخل غرفة تانية.</p>
        <Link href="/rooms" className="btn p">العودة لغرف المشاهدة</Link>
      </div>
    );
  }

  if (room.privacy === "invite" && !isHost && !admin) {
    const mem = await db.watchRoomMember.findUnique({
      where: { roomId_userId: { roomId: id, userId: u.id } },
    });
    if (!mem) {
      return (
        <div className="box" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🔒</div>
          <h3>هذه الغرفة مقفولة أو بدعوة فقط</h3>
          <p className="hint">
            غرفة «{room.title}» خاصة بصاحبها ({room.host?.name}). اطلب منه يفتحها أو يبعتلك دعوة من داخل الغرفة.
          </p>
          <Link href="/rooms" className="btn p">العودة لغرف المشاهدة</Link>
        </div>
      );
    }
  }

  // Register presence immediately
  await db.watchRoomMember.upsert({
    where: { roomId_userId: { roomId: id, userId: u.id } },
    create: { roomId: id, userId: u.id, role: isHost ? "host" : "member", invited: isHost, lastSeen: new Date() },
    update: { lastSeen: new Date() },
  });

  const canHidden = can(u, "anime:read_hidden");
  const [members, messages, polls, pinMsg, episodes, users] = await Promise.all([
    db.watchRoomMember.findMany({
      where: { roomId: id },
      include: { user: { select: { id: true, name: true, photo: true, frameStyle: true, role: true, tier: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.watchRoomMessage.findMany({
      where: { roomId: id, kind: { not: "pin" } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        userId: true,
        kind: true,
        text: true,
        createdAt: true,
        user: { select: { name: true } },
      },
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
    isHost || admin
      ? db.episode.findMany({
          where: canHidden ? { uploadStatus: "ready" } : { uploadStatus: "ready", hidden: false, anime: { hidden: false } },
          orderBy: { createdAt: "desc" },
          take: 120,
          select: {
            id: true,
            season: true,
            num: true,
            title: true,
            anime: { select: { title: true } },
          },
        })
      : [],
    isHost || admin
      ? db.user.findMany({
          where: { banned: false, id: { not: u.id } },
          orderBy: { name: "asc" },
          take: 150,
          select: { id: true, name: true, photo: true, frameStyle: true },
        })
      : [],
  ]);

  const now = Date.now();
  const initialData = {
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
    me: { id: u.id, name: u.name, isHost, isAdmin: admin },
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
      text: m.kind === "voice" ? `/api/rooms/${id}/voice/${m.id}` : m.text,
      createdAt: m.createdAt,
    })),
    polls: polls.map(parsePoll),
  };

  const epList = episodes.map((e) => ({
    id: e.id,
    label: `${e.anime.title} — م${e.season} ح${e.num}${e.title ? `: ${e.title}` : ""}`,
  }));

  return (
    <WatchRoomClient
      initialData={initialData}
      episodes={epList}
      allUsers={users}
    />
  );
}

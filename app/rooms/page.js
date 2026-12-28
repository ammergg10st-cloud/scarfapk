import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import RoomsLobby from "@/components/RoomsLobby";

export const dynamic = "force-dynamic";

export default async function RoomsPage({ searchParams }) {
  const u = await getUser();
  if (!u) redirect("/login");

  const canHidden = can(u, "anime:read_hidden");
  const preselectEp = typeof searchParams?.ep === "string" ? searchParams.ep.trim() : "";

  const [rooms, episodes, users] = await Promise.all([
    db.watchRoom.findMany({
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
    }),
    db.episode.findMany({
      where: canHidden ? { uploadStatus: "ready" } : { uploadStatus: "ready", hidden: false, anime: { hidden: false } },
      orderBy: [{ createdAt: "desc" }],
      take: 120,
      select: {
        id: true,
        season: true,
        num: true,
        title: true,
        thumbnailUrl: true,
        anime: { select: { title: true, cover: true } },
      },
    }),
    db.user.findMany({
      where: { banned: false, id: { not: u.id } },
      orderBy: { name: "asc" },
      take: 150,
      select: { id: true, name: true, photo: true, frameStyle: true },
    }),
  ]);

  const now = Date.now();
  const initialRooms = rooms.map((r) => ({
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
    onlineCount: r.members.filter((m) => now - new Date(m.lastSeen).getTime() < 35000).length,
    voiceCount: r.members.filter((m) => m.inVoice && now - new Date(m.lastSeen).getTime() < 35000).length,
    messageCount: r._count.messages,
    isHost: r.hostId === u.id,
    isInvited: r.members.some((m) => m.userId === u.id && m.invited),
  }));

  const epList = episodes.map((e) => ({
    id: e.id,
    label: `${e.anime.title} — م${e.season} ح${e.num}${e.title ? `: ${e.title}` : ""}`,
    poster: e.thumbnailUrl || e.anime.cover || "",
  }));

  return (
    <RoomsLobby
      me={{ id: u.id, name: u.name }}
      initialRooms={initialRooms}
      episodes={epList}
      users={users}
      preselectEp={preselectEp}
    />
  );
}

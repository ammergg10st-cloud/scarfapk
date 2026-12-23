import { db } from "@/lib/db";
import MusicList from "@/components/MusicList";
import { getUser, can } from "@/lib/auth";
import { publicTrack } from "@/lib/music.mjs";

export const dynamic = "force-dynamic";

export default async function Music() {
  const u = await getUser();
  const manage = can(u, "music:manage");
  const rows = await db.track.findMany({
    where: manage ? {} : { hidden: false },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      artist: true,
      album: true,
      cover: true,
      lyrics: true,
      url: true,
      mimeType: true,
      sizeBytes: true,
      hasChunks: true,
      hidden: true,
      createdAt: true,
      _count: { select: { saves: true, comments: true } },
    },
  });

  const savedRows = u
    ? await db.trackSave.findMany({ where: { userId: u.id }, select: { trackId: true } }).catch(() => [])
    : [];
  const savedSet = new Set(savedRows.map((x) => x.trackId));

  const tracks = rows.map((r) => ({
    ...publicTrack(r),
    saveCount: r._count?.saves || 0,
    commentCount: r._count?.comments || 0,
    saved: savedSet.has(r.id),
  }));

  return <MusicList tracks={tracks} admin={manage} signedIn={Boolean(u)} />;
}

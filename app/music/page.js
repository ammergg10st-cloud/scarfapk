import { db } from "@/lib/db";
import MusicList from "@/components/MusicList";
import { getUser, can } from "@/lib/auth";
import { publicTrack } from "@/lib/music.mjs";

export const dynamic = "force-dynamic";

export default async function Music() {
  const u = await getUser();
  const manage = can(u, "music:manage");

  const [rows, albumRows, savedRows, savedAlbumRows] = await Promise.all([
    db.track.findMany({
      where: manage ? {} : { hidden: false },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        artist: true,
        album: true,
        albumId: true,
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
    }),
    db.album
      .findMany({
        where: manage ? {} : { hidden: false },
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { tracks: true, saves: true } } },
      })
      .catch(() => []),
    u
      ? db.trackSave.findMany({ where: { userId: u.id }, select: { trackId: true } }).catch(() => [])
      : Promise.resolve([]),
    u
      ? db.albumSave.findMany({ where: { userId: u.id }, select: { albumId: true } }).catch(() => [])
      : Promise.resolve([]),
  ]);

  const savedSet = new Set(savedRows.map((x) => x.trackId));
  const savedAlbumSet = new Set(savedAlbumRows.map((x) => x.albumId));
  const albumMap = new Map(albumRows.map((a) => [a.id, a]));

  const tracks = rows.map((r) => {
    const al = r.albumId ? albumMap.get(r.albumId) : null;
    return {
      ...publicTrack({
        ...r,
        cover: r.cover || al?.cover || "",
        album: r.album || al?.title || "",
      }),
      saveCount: r._count?.saves || 0,
      commentCount: r._count?.comments || 0,
      saved: savedSet.has(r.id),
    };
  });

  const albums = albumRows.map((a) => ({
    id: a.id,
    title: a.title,
    artist: a.artist || "",
    description: a.description || "",
    cover: a.cover || "",
    hidden: Boolean(a.hidden),
    trackCount: a._count?.tracks || 0,
    saveCount: a._count?.saves || 0,
    saved: savedAlbumSet.has(a.id),
  }));

  return <MusicList tracks={tracks} albums={albums} admin={manage} signedIn={Boolean(u)} />;
}

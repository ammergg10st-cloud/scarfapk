import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import { publicTrack } from "@/lib/music.mjs";
import MusicList from "@/components/MusicList";
import ReactionListButton from "@/components/ReactionListButton";

export const dynamic = "force-dynamic";

export default async function AlbumDetailPage({ params }) {
  const u = await getUser();
  const manage = can(u, "music:manage");

  const album = await db.album.findUnique({
    where: { id: params.id },
    include: {
      tracks: {
        where: manage ? {} : { hidden: false },
        orderBy: { createdAt: "asc" },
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
      },
    },
  });

  if (!album || (album.hidden && !manage)) notFound();

  const [savedRows, myAlbumSave, albumSaveCount] = await Promise.all([
    u
      ? db.trackSave.findMany({ where: { userId: u.id }, select: { trackId: true } }).catch(() => [])
      : Promise.resolve([]),
    u
      ? db.albumSave.findUnique({ where: { userId_albumId: { userId: u.id, albumId: album.id } } }).catch(() => null)
      : Promise.resolve(null),
    db.albumSave.count({ where: { albumId: album.id } }).catch(() => 0),
  ]);
  const savedSet = new Set(savedRows.map((x) => x.trackId));

  const tracks = album.tracks.map((r) => ({
    ...publicTrack({ ...r, cover: r.cover || album.cover, album: r.album || album.title }),
    saveCount: r._count?.saves || 0,
    commentCount: r._count?.comments || 0,
    saved: savedSet.has(r.id),
  }));

  return (
    <div className="sp-page">
      <div className="row" style={{ marginTop: 0, justifyContent: "space-between" }}>
        <Link href="/music" className="btn g s">← العودة للموسيقى</Link>
        <div className="row" style={{ margin: 0, gap: 6 }}>
          <ReactionListButton type="album" id={album.id} label={`من حفظوا الألبوم (${albumSaveCount})`} />
          {manage && (
            <Link href={`/admin?tab=music&album=${album.id}`} className="btn c s">
              ➕ إضافة أغنية للألبوم
            </Link>
          )}
        </div>
      </div>

      <MusicList
        tracks={tracks}
        albums={[]}
        featuredAlbum={{
          id: album.id,
          title: album.title,
          artist: album.artist,
          description: album.description,
          cover: album.cover,
          saved: Boolean(myAlbumSave),
          saveCount: albumSaveCount,
        }}
        admin={manage}
        signedIn={Boolean(u)}
      />
    </div>
  );
}

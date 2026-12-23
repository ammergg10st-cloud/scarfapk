import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can, isAdmin } from "@/lib/auth";
import { publicTrack } from "@/lib/music.mjs";
import TrackDetailClient from "@/components/TrackDetailClient";

export const dynamic = "force-dynamic";

export default async function TrackDetailPage({ params }) {
  const me = await getUser();
  const canManage = can(me, "music:manage");

  const row = await db.track.findUnique({
    where: { id: params.id },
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

  if (!row || (row.hidden && !canManage)) notFound();

  const [queueRows, mySave, comments] = await Promise.all([
    db.track.findMany({
      where: canManage ? {} : { hidden: false },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        artist: true,
        album: true,
        cover: true,
        url: true,
        mimeType: true,
        sizeBytes: true,
        hasChunks: true,
        hidden: true,
        createdAt: true,
      },
    }),
    me
      ? db.trackSave.findUnique({ where: { userId_trackId: { userId: me.id, trackId: row.id } } }).catch(() => null)
      : Promise.resolve(null),
    db.trackComment
      .findMany({
        where: { trackId: row.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { user: { select: { id: true, name: true, photo: true, role: true, tier: true } } },
      })
      .catch(() => []),
  ]);

  const track = publicTrack(row);
  const queue = queueRows.map((r) => publicTrack(r));

  return (
    <TrackDetailClient
      track={track}
      queue={queue}
      me={me ? { id: me.id, name: me.name, isAdmin: isAdmin(me) } : null}
      canManage={canManage || isAdmin(me)}
      initialSaved={Boolean(mySave)}
      initialSaveCount={row._count?.saves || 0}
      initialComments={comments.map((c) => ({
        id: c.id,
        text: c.text,
        createdAt: c.createdAt,
        userId: c.userId,
        user: c.user,
      }))}
    />
  );
}

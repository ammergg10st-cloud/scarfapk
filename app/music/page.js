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
      url: true,
      mimeType: true,
      sizeBytes: true,
      hasChunks: true,
      hidden: true,
      createdAt: true,
    },
  });
  const tracks = rows.map((r) => publicTrack(r));
  return <MusicList tracks={tracks} admin={manage} />;
}

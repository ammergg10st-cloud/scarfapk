import { db } from "@/lib/db";
import MusicList from "@/components/MusicList";
import { getUser, can } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Music() {
  const u = await getUser();
  const manage = can(u, "music:manage");
  const tracks = await db.track.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "asc" } });
  return (<><h2>🎵 الموسيقى</h2><MusicList tracks={tracks} admin={manage} /></>);
}

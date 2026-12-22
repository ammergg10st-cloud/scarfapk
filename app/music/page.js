import { db } from "@/lib/db";
import MusicList from "@/components/MusicList";
import { getUser, can } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Music() {
  const [tracks, u] = await Promise.all([db.track.findMany({ orderBy: { createdAt: "asc" } }), getUser()]);
  return (<><h2>🎵 الموسيقى</h2><MusicList tracks={tracks} admin={can(u, "music:manage")} /></>);
}

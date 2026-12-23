import Link from "next/link";
import { db } from "@/lib/db";
import MusicList from "@/components/MusicList";
import { getUser, can } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Music() {
  const u = await getUser();
  const manage = can(u, "music:manage");
  const tracks = await db.track.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h2 style={{ margin: 0 }}>🎵 Scarf Music</h2>
          <span className="hint">استمع لألبومات، شارات الأنمي، والمقاطع الصوتية مباشرة بدون توقف.</span>
        </div>
        {manage && (
          <Link href="/admin?tab=music" className="btn c s">
            ➕ إضافة أغنية / ألبوم
          </Link>
        )}
      </div>
      <MusicList tracks={tracks} admin={manage} />
    </>
  );
}

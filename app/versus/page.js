import Link from "next/link";
import { db } from "@/lib/db";
import AnimeVersus from "@/components/AnimeVersus";
import PosterBackdrop from "@/components/PosterBackdrop";

export const dynamic = "force-dynamic";

export default async function VersusPage() {
  const rows = await db.anime.findMany({
    where: { hidden: false },
    select: {
      id: true,
      title: true,
      category: true,
      status: true,
      cover: true,
    },
    take: 150,
  });

  return (
    <div style={{ maxWidth: 820, margin: "8px auto" }}>
      <PosterBackdrop src={rows[0]?.cover || ""} />
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>⚔️ صراع الأنمي (VS)</h1>
          <span className="hint">اختار الأنمي الأقوى في كل مواجهة واكتشف بطلك المفضل في Scarf!</span>
        </div>
        <Link href="/" className="btn g s">← الرئيسية</Link>
      </div>
      <AnimeVersus items={rows} />
    </div>
  );
}

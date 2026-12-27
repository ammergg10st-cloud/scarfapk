import { db } from "@/lib/db";
import AnimeWheel from "@/components/AnimeWheel";

export const dynamic = "force-dynamic";

export default async function WheelPage() {
  const anime = await db.anime
    .findMany({
      where: { hidden: false },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, cover: true, category: true, type: true },
      take: 160,
    })
    .catch(() => []);

  return <AnimeWheel animeList={anime} />;
}

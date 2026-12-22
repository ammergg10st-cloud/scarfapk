import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import Card from "@/components/Card";
export const dynamic = "force-dynamic";
export default async function Favs() {
  const u = await getUser();
  if (!u) redirect("/login");
  const f = await db.favorite.findMany({ where: { userId: u.id }, include: { anime: true } });
  return (
    <>
      <h2>♥ قائمة المفضلة</h2>
      <div className="grid">
        {f.filter((x) => !x.anime.hidden).map((x) => <Card key={x.animeId} a={x.anime} />)}
        {!f.length && <p className="hint">لا توجد أنميات في المفضلة.</p>}
      </div>
    </>
  );
}

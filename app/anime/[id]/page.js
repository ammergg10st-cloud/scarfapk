import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import { pickAd } from "@/lib/ads";
import FavBtn from "@/components/FavBtn";
import Social from "@/components/Social";
import AdBanner from "@/components/AdBanner";
export const dynamic = "force-dynamic";
export default async function AnimePage({ params }) {
  const u = await getUser();
  const canHidden = can(u, "anime:read_hidden");
  const canMod = can(u, "comments:moderate");
  const a = await db.anime.findUnique({ where: { id: params.id }, include: { episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] }, comments: { orderBy: { createdAt: "desc" }, take: 40, include: { user: { select: { name: true, tier: true } } } }, ratings: true } });
  if (!a || (a.hidden && !canHidden)) notFound();
  const fav = u ? !!(await db.favorite.findUnique({ where: { userId_animeId: { userId: u.id, animeId: a.id } } })) : false;
  const eps = a.episodes.filter((e) => canHidden || (!e.hidden && e.publishAt <= new Date() && e.uploadStatus === "ready"));
  const avg = a.ratings.length ? (a.ratings.reduce((n, r) => n + r.value, 0) / a.ratings.length).toFixed(1) : 0;
  const mine = a.ratings.find((r) => r.userId === u?.id)?.value || 0;
  const ad = await pickAd("home", u);
  return (<>
    <div className="box"><h1>{a.title}</h1><p className="hint">{a.orig} • {a.category} • {a.year || "—"} • {a.status} • {a.type === "movie" ? "فيلم" : "مسلسل"}</p><p>{a.description || "الوصف سيُضاف قريبًا."}</p>
      <div className="row">{eps[0] && <Link className="btn p" href={`/watch/${eps[0].id}`}>ابدأ المشاهدة</Link>}<FavBtn animeId={a.id} initial={fav} />{canHidden && <Link className="btn c s" href="/admin?tab=anime">✏ تعديل / إخفاء / إدارة</Link>}</div></div>
    <div className="box"><h3>الحلقات</h3>{eps.map((e) => <Link key={e.id} href={`/watch/${e.id}`} className="row" style={{ borderBottom: "1px solid var(--line)" }}>الموسم {e.season} – الحلقة {e.num} {e.title && ": " + e.title}</Link>)}{!eps.length && <p className="hint">لا توجد حلقات بعد.</p>}</div>
    <AdBanner ad={ad && { id: ad.id, title: ad.title, url: ad.url, img: ad.img }} />
    <Social animeId={a.id} avg={avg} count={a.ratings.length} mine={mine} me={u && { id: u.id, admin: canMod }} comments={a.comments.map((c) => ({ id: c.id, text: c.text, userId: c.userId, name: c.user.name, tier: c.user.tier }))} />
  </>);
}

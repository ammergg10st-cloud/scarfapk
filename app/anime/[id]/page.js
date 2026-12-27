import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, can } from "@/lib/auth";
import { pickAd } from "@/lib/ads";
import { findRelatedAnime, shuffleItems } from "@/lib/related.mjs";
import { parseCategories } from "@/lib/categories.mjs";
import FavBtn from "@/components/FavBtn";
import Social from "@/components/Social";
import ReactionListButton from "@/components/ReactionListButton";
import AdBanner from "@/components/AdBanner";
import PosterBackdrop from "@/components/PosterBackdrop";
import PosterRail from "@/components/PosterRail";

export const dynamic = "force-dynamic";

export default async function AnimePage({ params }) {
  const u = await getUser();
  const canHidden = can(u, "anime:read_hidden");
  const canMod = can(u, "comments:moderate");

  const a = await db.anime.findUnique({
    where: { id: params.id },
    include: {
      episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] },
      comments: { orderBy: { createdAt: "desc" }, take: 40, include: { user: { select: { name: true, tier: true } } } },
      ratings: true,
    },
  });
  if (!a || (a.hidden && !canHidden)) notFound();

  const [fav, favCount, ad, allAnime] = await Promise.all([
    u ? db.favorite.findUnique({ where: { userId_animeId: { userId: u.id, animeId: a.id } } }).then(Boolean) : Promise.resolve(false),
    db.favorite.count({ where: { animeId: a.id } }).catch(() => 0),
    pickAd("home", u),
    db.anime.findMany({
      where: canHidden ? {} : { hidden: false },
      select: {
        id: true,
        title: true,
        orig: true,
        seriesGroup: true,
        category: true,
        type: true,
        year: true,
        cover: true,
        _count: { select: { episodes: true } },
      },
      take: 200,
    }),
  ]);

  const eps = a.episodes.filter((e) => canHidden || (!e.hidden && e.publishAt <= new Date() && e.uploadStatus === "ready"));
  const avg = a.ratings.length ? (a.ratings.reduce((n, r) => n + r.value, 0) / a.ratings.length).toFixed(1) : 0;
  const mine = a.ratings.find((r) => r.userId === u?.id)?.value || 0;
  const related = findRelatedAnime(a, allAnime, 24);
  const parts = related.filter((r) => r._relation === "part").map((r) => ({
    key: r.id,
    id: r.id,
    href: `/anime/${r.id}`,
    title: r.title,
    sub: `${r.type === "movie" ? "فيلم" : `${r._count?.episodes || 0} حلقة`}${r.year ? ` • ${r.year}` : ""}`,
    cover: r.cover || "",
    icon: "🧣",
  }));
  const similar = shuffleItems(related.filter((r) => r._relation === "similar")).map((r) => ({
    key: r.id,
    id: r.id,
    href: `/anime/${r.id}`,
    title: r.title,
    sub: `${r.category} • ${r._count?.episodes || 0} حلقة`,
    cover: r.cover || "",
    icon: "🧣",
  }));

  return (
    <>
      <PosterBackdrop src={a.cover} />
      {/* Anime Poster Hero Banner */}
      <div className="anime-hero">
        {a.cover && (
          <div className="anime-hero-bg" style={{ backgroundImage: `url(${a.cover})` }} aria-hidden="true" />
        )}
        <div className="anime-hero-shade" aria-hidden="true" />
        <div className="anime-hero-inner">
          <div className="anime-poster">
            {a.cover ? <img src={a.cover} alt={a.title} /> : <span>🧣</span>}
          </div>
          <div className="anime-meta">
            <div className="row" style={{ margin: 0, gap: 6 }}>
              {parseCategories(a.category).map((c) => (
                <Link key={c} href={"/?cat=" + encodeURIComponent(c)} className="tag ok">
                  {c}
                </Link>
              ))}
              <span className="tag">{a.type === "movie" ? "فيلم" : "مسلسل"}</span>
              <span className="tag gold">{a.status}</span>
              {a.year && <span className="chip" style={{ fontSize: 11 }}>{a.year}</span>}
              {a.hidden && <span className="tag bad">مخفي</span>}
            </div>
            <h1 style={{ margin: "6px 0 2px", fontSize: "clamp(22px,4vw,32px)", lineHeight: 1.25 }}>{a.title}</h1>
            {a.orig && <p className="hint" style={{ margin: 0, fontSize: 13 }}>{a.orig}</p>}
            {a.seriesGroup && (
              <span className="hint" style={{ fontSize: 12, color: "var(--cyan)" }}>🔗 سلسلة: {a.seriesGroup}</span>
            )}
            <p style={{ margin: "8px 0 0", lineHeight: 1.75, fontSize: 14, color: "#ecebff" }}>
              {a.description || "الوصف سيُضاف قريبًا."}
            </p>
            <div className="row" style={{ marginTop: 12, marginBottom: 0 }}>
              {eps[0] && (
                <Link className="btn p" href={`/watch/${eps[0].id}`}>
                  ▶ ابدأ المشاهدة
                </Link>
              )}
              <FavBtn animeId={a.id} initial={fav} />
              <ReactionListButton type="anime" id={a.id} label={`في المفضلة (${favCount})`} />
              {canHidden && (
                <Link className="btn c s" href="/admin?tab=anime">
                  ✏ تعديل / إخفاء / إدارة
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Episodes Thumbnail Grid */}
      <div className="box">
        <div className="row" style={{ justifyContent: "space-between", marginTop: 0 }}>
          <h3 style={{ margin: 0 }}>🎬 الحلقات ({eps.length})</h3>
          {canHidden && <Link className="btn g s" href="/admin?tab=ep">+ رفع حلقة</Link>}
        </div>
        {eps.length > 0 ? (
          <div className="ep-grid">
            {eps.map((e) => {
              const thumb = e.thumbnailUrl || a.cover;
              return (
                <Link key={e.id} href={`/watch/${e.id}`} className="ep-card">
                  <div className="ep-thumb" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}>
                    {!thumb && <span>🧣</span>}
                    <span className="ep-badge">م{e.season} • ح{e.num}</span>
                    <span className="ep-play-ov" aria-hidden="true">▶</span>
                    {e.hidden && <span className="tag bad" style={{ position: "absolute", top: 6, insetInlineStart: 6, fontSize: 10 }}>مخفية</span>}
                  </div>
                  <div className="ep-info">
                    <b>الحلقة {e.num}{e.title ? `: ${e.title}` : ""}</b>
                    <span className="hint" style={{ fontSize: 11 }}>
                      الموسم {e.season}{e.duration ? ` • ${Math.round(e.duration / 60)} د` : ""}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="hint">لا توجد حلقات منشورة بعد.</p>
        )}
      </div>

      {/* Related Parts / Seasons */}
      {parts.length > 0 && (
        <div className="box">
          <h3 style={{ margin: "0 0 10px" }}>🔗 أجزاء ومواسم مرتبطة</h3>
          <PosterRail items={parts} autoShuffle={false} />
        </div>
      )}

      {/* Similar Category Recommendations */}
      {similar.length > 0 && (
        <div className="box">
          <h3 style={{ margin: "0 0 10px" }}>✨ أنميات مشابهة</h3>
          <PosterRail items={similar} autoShuffle />
        </div>
      )}

      <AdBanner ad={ad && { id: ad.id, title: ad.title, url: ad.url, img: ad.img }} />
      <Social
        animeId={a.id}
        avg={avg}
        count={a.ratings.length}
        mine={mine}
        me={u && { id: u.id, admin: canMod }}
        comments={a.comments.map((c) => ({ id: c.id, text: c.text, userId: c.userId, name: c.user.name, tier: c.user.tier }))}
      />
    </>
  );
}

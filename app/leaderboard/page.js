import Link from "next/link";
import { db } from "@/lib/db";
import { tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { activePaidKeys, isFrameAllowed } from "@/lib/perks.mjs";
import AvatarFrame from "@/components/AvatarFrame";
import PosterBackdrop from "@/components/PosterBackdrop";

export const dynamic = "force-dynamic";

const MEDALS = ["🥇", "🥈", "🥉"];

export default async function LeaderboardPage() {
  const [users, animeRows, likesGrouped, quizRows] = await Promise.all([
    db.user.findMany({
      where: { banned: false },
      select: {
        id: true,
        email: true,
        name: true,
        photo: true,
        role: true,
        adminTitle: true,
        tier: true,
        premiumUntil: true,
        frameStyle: true,
        decorations: { select: { frameKey: true, expiresAt: true } },
        _count: {
          select: { works: true, comments: true, favorites: true },
        },
      },
      take: 200,
    }),
    db.anime.findMany({
      where: { hidden: false },
      select: {
        id: true,
        title: true,
        cover: true,
        category: true,
        status: true,
        _count: { select: { favorites: true, episodes: true } },
        ratings: { select: { value: true } },
      },
      take: 100,
    }),
    db.work
      .findMany({
        where: { hidden: false },
        select: { userId: true, _count: { select: { likes: true } } },
      })
      .catch(() => []),
    db.quizScore
      .findMany({
        orderBy: [{ bestScore: "desc" }, { totalPts: "desc" }],
        take: 10,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              photo: true,
              role: true,
              tier: true,
              premiumUntil: true,
              frameStyle: true,
              decorations: { select: { frameKey: true, expiresAt: true } },
            },
          },
        },
      })
      .catch(() => []),
  ]);

  const likesByUser = new Map();
  for (const w of likesGrouped) {
    likesByUser.set(w.userId, (likesByUser.get(w.userId) || 0) + (w._count?.likes || 0));
  }

  const enrichedUsers = users.map((u) => {
    const info = permissionsFor(u);
    const tier = tierOf(u);
    const ownedPaid = activePaidKeys(u.decorations || []);
    const frameKey = isFrameAllowed(u.frameStyle, u, tier, ownedPaid) ? u.frameStyle : "default";
    const totalLikes = likesByUser.get(u.id) || 0;
    const worksCount = u._count?.works || 0;
    const commentsCount = u._count?.comments || 0;
    const favCount = u._count?.favorites || 0;
    return {
      id: u.id,
      name: u.name,
      photo: u.photo,
      isAdmin: info.isAdmin,
      badge: u.adminTitle || info.label,
      tier,
      frameKey,
      worksCount,
      totalLikes,
      commentsCount,
      favCount,
      creatorScore: worksCount * 10 + totalLikes * 3,
      activeScore: commentsCount * 5 + favCount * 2 + worksCount * 4,
    };
  });

  const topCreators = [...enrichedUsers]
    .filter((u) => u.worksCount > 0 || u.totalLikes > 0)
    .sort((a, b) => b.creatorScore - a.creatorScore)
    .slice(0, 10);

  const topActive = [...enrichedUsers]
    .filter((u) => u.activeScore > 0)
    .sort((a, b) => b.activeScore - a.activeScore)
    .slice(0, 10);

  const topAnime = animeRows
    .map((a) => {
      const avg = a.ratings.length
        ? a.ratings.reduce((s, r) => s + r.value, 0) / a.ratings.length
        : 0;
      return {
        id: a.id,
        title: a.title,
        cover: a.cover || "",
        category: a.category,
        favs: a._count?.favorites || 0,
        eps: a._count?.episodes || 0,
        avg: Number(avg.toFixed(1)),
        score: avg * 2 + (a._count?.favorites || 0) * 1.5,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return (
    <div className="lb-page">
      <PosterBackdrop src={topAnime[0]?.cover || ""} />
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>🏆 المتصدرون في Scarf</h1>
          <span className="hint">أكثر المبدعين نشرًا وتفاعلًا، وأعلى الأنميات تقييمًا ومفضلة في المجتمع.</span>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <Link href="/members?tab=works" className="btn c s">🎨 أعمال الأعضاء</Link>
          <Link href="/profile" className="btn p s">+ شارك إبداعك</Link>
        </div>
      </div>

      {/* Podium Highlight for Top 3 Creators */}
      {topCreators.length > 0 && (
        <div className="lb-podium">
          {topCreators.slice(0, 3).map((u, idx) => (
            <Link key={u.id} href={`/u/${u.id}`} className={"lb-pod rank-" + (idx + 1)}>
              <span className="lb-medal">{MEDALS[idx]}</span>
              <AvatarFrame src={u.photo} name={u.name} frameKey={u.frameKey} size={idx === 0 ? 86 : 68} />
              <b style={{ fontSize: idx === 0 ? 17 : 15 }}>
                {u.name} {u.tier || u.isAdmin ? "👑" : ""}
              </b>
              <span className="tag gold" style={{ fontSize: 11 }}>{u.badge}</span>
              <div className="row" style={{ margin: 0, gap: 6, justifyContent: "center" }}>
                <span className="chip" style={{ fontSize: 11 }}>🎨 {u.worksCount} عمل</span>
                <span className="chip" style={{ fontSize: 11 }}>❤️ {u.totalLikes}</span>
              </div>
              <span className="lb-pts">{u.creatorScore} نقطة</span>
            </Link>
          ))}
        </div>
      )}

      <div className="lb-grid">
        {/* Top Creators */}
        <section className="box">
          <h3 style={{ margin: "0 0 10px" }}>🎨 أبطال الإبداع</h3>
          {topCreators.length ? (
            <div className="lb-list">
              {topCreators.map((u, i) => (
                <Link key={u.id} href={`/u/${u.id}`} className="lb-row">
                  <span className="lb-rank">{MEDALS[i] || `#${i + 1}`}</span>
                  <AvatarFrame src={u.photo} name={u.name} frameKey={u.frameKey} size={42} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{u.name} {u.tier || u.isAdmin ? "👑" : ""}</b>
                    <div className="hint" style={{ fontSize: 11 }}>
                      {u.worksCount} عمل • {u.totalLikes} إعجاب
                    </div>
                  </div>
                  <span className="tag gold" style={{ fontSize: 11 }}>{u.creatorScore}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="hint" style={{ margin: 0 }}>انشر أول عمل من بروفايلك لتتصدر القائمة!</p>
          )}
        </section>

        {/* Top Active Members */}
        <section className="box">
          <h3 style={{ margin: "0 0 10px" }}>💬 الأكثر تفاعلًا</h3>
          {topActive.length ? (
            <div className="lb-list">
              {topActive.map((u, i) => (
                <Link key={u.id} href={`/u/${u.id}`} className="lb-row">
                  <span className="lb-rank">{MEDALS[i] || `#${i + 1}`}</span>
                  <AvatarFrame src={u.photo} name={u.name} frameKey={u.frameKey} size={42} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{u.name} {u.tier || u.isAdmin ? "👑" : ""}</b>
                    <div className="hint" style={{ fontSize: 11 }}>
                      {u.commentsCount} تعليق • {u.favCount} مفضلة
                    </div>
                  </div>
                  <span className="tag ok" style={{ fontSize: 11 }}>{u.activeScore}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="hint" style={{ margin: 0 }}>ابدأ بالتعليق وإضافة الأنمي لمفضلتك لتصعد في الترتيب!</p>
          )}
        </section>
      </div>

      {/* Quiz Champions Section */}
      <section className="box" style={{ borderColor: "var(--cyan)" }}>
        <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>🧠 أبطال تحدّي الأنمي</h3>
          <Link href="/quiz" className="btn c s">🧠 العب التحدّي الآن</Link>
        </div>
        {quizRows.length ? (
          <div className="lb-list">
            {quizRows.map((q, i) => {
              const u = q.user;
              if (!u) return null;
              const qInfo = permissionsFor(u);
              const qTier = tierOf(u);
              const qOwned = activePaidKeys(u.decorations || []);
              const qFrame = isFrameAllowed(u.frameStyle, u, qTier, qOwned) ? u.frameStyle : "default";
              return (
                <Link key={q.id} href={`/u/${u.id}`} className="lb-row">
                  <span className="lb-rank">{MEDALS[i] || `#${i + 1}`}</span>
                  <AvatarFrame src={u.photo} name={u.name} frameKey={qFrame} size={42} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{u.name} {qTier || qInfo.isAdmin ? "👑" : ""}</b>
                    <div className="hint" style={{ fontSize: 11 }}>
                      مجموع النقاط: {q.totalPts} • جولات: {q.rounds} • أعلى ستريك: {q.bestStreak}
                    </div>
                  </div>
                  <span className="tag gold" style={{ fontSize: 11 }}>🏆 {q.bestScore}</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>
            لا توجد نتائج بعد — <Link href="/quiz" style={{ color: "var(--cyan)", fontWeight: 700 }}>ابدأ أول جولة في تحدّي الأنمي</Link> وتصدّر القائمة!
          </p>
        )}
      </section>

      {/* Top Rated / Favorited Anime */}
      <section className="box">
        <h3 style={{ margin: "0 0 10px" }}>🔥 أعلى الأنميات شعبية وتقييمًا</h3>
        {topAnime.length ? (
          <div className="lb-list">
            {topAnime.map((a, i) => (
              <Link key={a.id} href={`/anime/${a.id}`} className="lb-row">
                <span className="lb-rank">{MEDALS[i] || `#${i + 1}`}</span>
                <span className="lb-cov">
                  {a.cover ? <img src={a.cover} alt="" /> : "🧣"}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{a.title}</b>
                  <div className="hint" style={{ fontSize: 11 }}>
                    {a.category} • {a.eps} حلقة
                  </div>
                </div>
                <div className="row" style={{ margin: 0, gap: 6 }}>
                  {a.avg > 0 && <span className="tag gold" style={{ fontSize: 11 }}>★ {a.avg}</span>}
                  <span className="chip" style={{ fontSize: 11 }}>♥ {a.favs}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>لا توجد أنميات مضافة بعد.</p>
        )}
      </section>
    </div>
  );
}

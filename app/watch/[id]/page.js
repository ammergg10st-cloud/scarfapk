import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import { pickAd } from "@/lib/ads";
import { syncEpisode } from "@/lib/stream";
import { findRelatedAnime } from "@/lib/related.mjs";
import Player from "@/components/Player";

export const dynamic = "force-dynamic";

export default async function Watch({ params }) {
  const u = await getUser();
  if (!u) redirect("/login");
  const canHidden = can(u, "anime:read_hidden");
  let e = await db.episode.findUnique({
    where: { id: params.id },
    include: { anime: { include: { episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] } } } },
  });
  if (!e || (e.anime.hidden && !canHidden) || (e.hidden && !canHidden) || (e.publishAt > new Date() && !canHidden)) {
    notFound();
  }
  if (e.streamUid && ["uploading", "processing"].includes(e.uploadStatus)) {
    try { const s = await syncEpisode(e); e = { ...e, ...s }; } catch {}
  }

  const playable = e.uploadStatus === "ready" && (e.hlsUrl || e.videoUrl);
  const L = e.anime.episodes.filter(
    (x) => canHidden || (!x.hidden && x.publishAt <= new Date() && x.uploadStatus === "ready") || x.id === e.id
  );
  const i = L.findIndex((x) => x.id === e.id);

  const [pr, ad, allAnime] = await Promise.all([
    db.progress.findUnique({ where: { userId_episodeId: { userId: u.id, episodeId: e.id } } }),
    pickAd("player", u),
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
        episodes: {
          where: canHidden ? {} : { hidden: false, uploadStatus: "ready" },
          orderBy: [{ season: "asc" }, { num: "asc" }],
          take: 1,
          select: { id: true, num: true, season: true },
        },
        _count: { select: { episodes: true } },
      },
      take: 120,
    }),
  ]);

  const related = findRelatedAnime(e.anime, allAnime, 10);
  const parts = related.filter((r) => r._relation === "part");
  const similar = related.filter((r) => r._relation === "similar");

  return (
    <>
      <div className="row" style={{ marginTop: 0, justifyContent: "space-between" }}>
        <Link className="btn g s" href={`/anime/${e.animeId}`}>
          ← {e.anime.title}
        </Link>
        {canHidden && (
          <Link className="btn g s" href="/admin?tab=ep">
            ⚙ إدارة الحلقات
          </Link>
        )}
      </div>

      <h2 style={{ margin: "6px 0 4px" }}>
        {e.anime.title} — الموسم {e.season} الحلقة {e.num} {e.title ? `: ${e.title}` : ""}
      </h2>
      {e.description && <p className="hint" style={{ margin: "0 0 8px" }}>{e.description}</p>}

      {!playable ? (
        <div className="box" style={{ textAlign: "center" }}>
          <h3>الحلقة قيد التجهيز</h3>
          <p className="hint">
            {e.uploadStatus === "failed"
              ? "حدثت مشكلة في هذه الحلقة. تواصل مع الإدارة."
              : `الحالة الحالية: ${e.uploadStatus}`}
          </p>
          <Link className="btn g" href={`/anime/${e.animeId}`}>← رجوع</Link>
        </div>
      ) : (
        <Player
          ep={e.id}
          animeId={e.animeId}
          ad={ad && { id: ad.id, title: ad.title, url: ad.url, img: ad.img }}
          canDl={isAdmin(u) || tierOf(u) >= 3}
          src={e.hlsUrl || e.videoUrl}
          poster={e.thumbnailUrl || e.anime.cover}
          hq={e.hqUrl}
          canHQ={isAdmin(u) || tierOf(u) >= 2}
          startAt={pr?.time || 0}
          prev={L[i - 1]?.id}
          next={L[i + 1]?.id}
        />
      )}

      {/* Remaining Episodes as Visual Thumbnail Cards */}
      {L.length > 0 && (
        <div className="box">
          <h3 style={{ margin: "0 0 10px" }}>
            🎬 حلقات {e.anime.title} ({L.length})
          </h3>
          <div className="ep-grid">
            {L.map((ep) => {
              const cur = ep.id === e.id;
              const thumb = ep.thumbnailUrl || e.anime.cover;
              return (
                <Link key={ep.id} href={`/watch/${ep.id}`} className={"ep-card" + (cur ? " active" : "")}>
                  <div className="ep-thumb" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}>
                    {!thumb && <span>🧣</span>}
                    <span className="ep-badge">م{ep.season} • ح{ep.num}</span>
                    {cur ? (
                      <span className="ep-now">▶ تشاهد الآن</span>
                    ) : (
                      <span className="ep-play-ov" aria-hidden="true">▶</span>
                    )}
                  </div>
                  <div className="ep-info">
                    <b>الحلقة {ep.num}{ep.title ? `: ${ep.title}` : ""}</b>
                    <span className="hint" style={{ fontSize: 11 }}>
                      الموسم {ep.season}{ep.duration ? ` • ${Math.round(ep.duration / 60)} د` : ""}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Related Parts / Seasons (e.g., JoJo Part 2, etc.) */}
      {parts.length > 0 && (
        <div className="box">
          <h3 style={{ margin: "0 0 10px" }}>🔗 أجزاء ومواسم مرتبطة ({parts.length})</h3>
          <div className="grid">
            {parts.map((r) => (
              <Link key={r.id} href={`/anime/${r.id}`} className="card">
                <div className="cov" style={r.cover ? { backgroundImage: `url(${r.cover})` } : undefined}>
                  {!r.cover && "🧣"}
                </div>
                <div className="i">
                  <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</b>
                  <span className="hint" style={{ fontSize: 11 }}>
                    {r.type === "movie" ? "فيلم" : `${r._count?.episodes || 0} حلقة`}{r.year ? ` • ${r.year}` : ""}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Similar Anime */}
      {similar.length > 0 && (
        <div className="box">
          <h3 style={{ margin: "0 0 10px" }}>✨ قد يعجبك أيضًا</h3>
          <div className="grid">
            {similar.slice(0, 6).map((r) => (
              <Link key={r.id} href={`/anime/${r.id}`} className="card">
                <div className="cov" style={r.cover ? { backgroundImage: `url(${r.cover})` } : undefined}>
                  {!r.cover && "🧣"}
                </div>
                <div className="i">
                  <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</b>
                  <span className="hint" style={{ fontSize: 11 }}>
                    {r.category} • {r._count?.episodes || 0} حلقة
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

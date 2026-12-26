import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import Card from "@/components/Card";

export const dynamic = "force-dynamic";

export default async function Favs() {
  const u = await getUser();
  if (!u) redirect("/login");

  const [favAnime, savedAlbums, savedTracks] = await Promise.all([
    db.favorite.findMany({ where: { userId: u.id }, include: { anime: true } }),
    db.albumSave
      .findMany({
        where: { userId: u.id },
        orderBy: { createdAt: "desc" },
        include: { album: { include: { _count: { select: { tracks: true } } } } },
      })
      .catch(() => []),
    db.trackSave
      .findMany({
        where: { userId: u.id },
        orderBy: { createdAt: "desc" },
        include: { track: { include: { albumRef: { select: { cover: true, title: true } } } } },
      })
      .catch(() => []),
  ]);

  const animeList = favAnime.filter((x) => x.anime && !x.anime.hidden);
  const albumList = savedAlbums.filter((x) => x.album && !x.album.hidden);
  const trackList = savedTracks.filter((x) => x.track && !x.track.hidden);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <h2 style={{ margin: 0 }}>♥ قائمتي المحفوظة</h2>

      {/* Favorite Anime */}
      <section className="box" style={{ margin: 0 }}>
        <h3 style={{ margin: "0 0 10px" }}>🎬 الأنمي المفضل ({animeList.length})</h3>
        {animeList.length ? (
          <div className="grid">
            {animeList.map((x) => (
              <Card key={x.animeId} a={x.anime} />
            ))}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>لا توجد أنميات في قائمتك بعد — ادخل أي أنمي واضغط «المفضلة».</p>
        )}
      </section>

      {/* Saved Music Albums */}
      <section className="box" style={{ margin: 0 }}>
        <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>💿 الألبومات المحفوظة ({albumList.length})</h3>
          <Link href="/music" className="btn g s">تصفح الموسيقى</Link>
        </div>
        {albumList.length ? (
          <div className="sp-album-grid">
            {albumList.map(({ album }) => (
              <Link key={album.id} href={`/music/album/${album.id}`} className="sp-album-card">
                <div className="sp-album-cov">
                  {album.cover ? <img src={album.cover} alt={album.title} loading="lazy" draggable={false} /> : <span>💿</span>}
                </div>
                <b className="sp-album-name">{album.title}</b>
                <span className="hint" style={{ fontSize: 12 }}>
                  {album.artist ? `${album.artist} • ` : ""}{album._count?.tracks || 0} أغنية
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>لم تحفظ أي ألبوم بعد — اضغط ♡ على أي ألبوم في صفحة الموسيقى ليظهر هنا.</p>
        )}
      </section>

      {/* Saved Songs */}
      <section className="box" style={{ margin: 0 }}>
        <h3 style={{ margin: "0 0 10px" }}>🎵 الأغاني المحفوظة ({trackList.length})</h3>
        {trackList.length ? (
          <div className="grid">
            {trackList.map(({ track }) => {
              const cov = track.cover || track.albumRef?.cover || "";
              const alb = track.album || track.albumRef?.title || "";
              return (
                <Link key={track.id} href={`/music/${track.id}`} className="card">
                  <div className="cov" style={cov ? { backgroundImage: `url("${cov.replace(/["\\]/g, "\\$&")}")` } : undefined}>
                    {cov ? "" : "🎵"}
                  </div>
                  <div className="i">
                    <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{track.title}</b>
                    <span className="hint" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {track.artist || alb || "Scarf Music"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="hint" style={{ margin: 0 }}>لم تحفظ أي أغنية بعد — اضغط ♡ بجانب أي أغنية لحفظها هنا.</p>
        )}
      </section>
    </div>
  );
}

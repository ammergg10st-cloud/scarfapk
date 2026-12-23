import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import { pickAd } from "@/lib/ads";
import { syncEpisode } from "@/lib/stream";
import Player from "@/components/Player";
export const dynamic = "force-dynamic";
export default async function Watch({ params }) {
  const u = await getUser();
  if (!u) redirect("/login");
  const canHidden = can(u, "anime:read_hidden");
  let e = await db.episode.findUnique({ where: { id: params.id }, include: { anime: { include: { episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] } } } } });
  if (!e || (e.anime.hidden && !canHidden) || (e.hidden && !canHidden) || (e.publishAt > new Date() && !canHidden)) notFound();
  if (e.streamUid && ["uploading", "processing"].includes(e.uploadStatus)) { try { const s = await syncEpisode(e); e = { ...e, ...s }; } catch {} }
  const playable = e.uploadStatus === "ready" && (e.hlsUrl || e.videoUrl);
  if (!playable && !canHidden) return (<div className="box" style={{ textAlign: "center" }}><h3>الحلقة قيد التجهيز</h3><p className="hint">{e.uploadStatus === "failed" ? "حدثت مشكلة في هذه الحلقة. تواصل مع الإدارة." : "ستكون متاحة خلال دقائق."}</p><Link className="btn g" href={`/anime/${e.animeId}`}>← رجوع</Link></div>);
  const L = e.anime.episodes.filter((x) => (!x.hidden && x.publishAt <= new Date() && x.uploadStatus === "ready") || x.id === e.id), i = L.findIndex((x) => x.id === e.id);
  const pr = await db.progress.findUnique({ where: { userId_episodeId: { userId: u.id, episodeId: e.id } } });
  const ad = await pickAd("player", u);
  return (<>
    <Link className="btn g s" href={`/anime/${e.animeId}`}>← {e.anime.title}</Link>
    <h2>الموسم {e.season} – الحلقة {e.num} {e.title && ": " + e.title}</h2>
    {e.description && <p className="hint">{e.description}</p>}
    {!playable ? <div className="box"><p className="hint">هذه الحلقة غير جاهزة للمشاهدة بعد (الحالة: {e.uploadStatus}).</p></div> :
      <Player ep={e.id} animeId={e.animeId} ad={ad && { id: ad.id, title: ad.title, url: ad.url, img: ad.img }} canDl={isAdmin(u) || tierOf(u) >= 3} src={e.hlsUrl || e.videoUrl} poster={e.thumbnailUrl} hq={e.hqUrl} canHQ={isAdmin(u) || tierOf(u) >= 2} startAt={pr?.time || 0} prev={L[i - 1]?.id} next={L[i + 1]?.id} />}
  </>);
}

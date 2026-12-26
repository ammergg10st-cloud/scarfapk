import Link from "next/link";
import { db } from "@/lib/db";
import CountdownTimer from "@/components/CountdownTimer";
import PosterBackdrop from "@/components/PosterBackdrop";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const now = new Date();
  const [upcoming, recent] = await Promise.all([
    db.episode.findMany({
      where: { hidden: false, publishAt: { gt: now }, anime: { hidden: false } },
      orderBy: { publishAt: "asc" },
      take: 30,
      include: { anime: { select: { id: true, title: true, cover: true, category: true } } },
    }),
    db.episode.findMany({
      where: { hidden: false, publishAt: { lte: now }, uploadStatus: "ready", anime: { hidden: false } },
      orderBy: { publishAt: "desc" },
      take: 12,
      include: { anime: { select: { id: true, title: true, cover: true, category: true } } },
    }),
  ]);

  const nextEp = upcoming[0] || null;
  const groups = new Map();
  for (const ep of upcoming) {
    const key = new Date(ep.publishAt).toLocaleDateString("ar-EG", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ep);
  }

  return (
    <div style={{ maxWidth: 920, margin: "8px auto" }}>
      <PosterBackdrop src={nextEp?.thumbnailUrl || nextEp?.anime?.cover || recent[0]?.anime?.cover || ""} />
      <div className="sec-h" style={{ marginTop: 4 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>📅 جدول البث والحلقات القادمة</h1>
          <span className="hint">تابع مواعيد نزول الحلقات المدبلجة لحظة بلحظة!</span>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <Link href="/requests" className="btn p s">🗳️ اطلب أنمي جديد</Link>
          <Link href="/" className="btn g s">← الرئيسية</Link>
        </div>
      </div>

      {nextEp ? (
        <div className="box sched-hero">
          <div className="sched-cov">
            {nextEp.thumbnailUrl || nextEp.anime.cover ? (
              <img src={nextEp.thumbnailUrl || nextEp.anime.cover} alt={nextEp.anime.title} />
            ) : (
              "⏳"
            )}
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <span className="tag gold" style={{ fontSize: 11 }}>🔥 الحلقة القادمة</span>
            <h2 style={{ margin: "6px 0 4px" }}>{nextEp.anime.title}</h2>
            <p className="hint" style={{ margin: "0 0 12px" }}>
              الموسم {nextEp.season} • الحلقة {nextEp.num}
              {nextEp.title ? ` — ${nextEp.title}` : ""}
            </p>
            <CountdownTimer targetIso={nextEp.publishAt.toISOString()} />
          </div>
        </div>
      ) : (
        <div className="box" style={{ textAlign: "center" }}>
          <p style={{ margin: "0 0 8px", fontSize: 15 }}>لا توجد حلقات مجدولة للمستقبل حاليًا — تصفح أحدث الحلقات الجاهزة للمشاهدة بالأسفل!</p>
          <Link href="/requests" className="btn c s">🗳️ صوّت للأنمي القادم</Link>
        </div>
      )}

      {groups.size > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 14 }}>
          {Array.from(groups.entries()).map(([dayLabel, list]) => (
            <section key={dayLabel} className="box">
              <h3 style={{ margin: "0 0 10px", color: "var(--cyan)" }}>📆 {dayLabel}</h3>
              <div className="lb-list">
                {list.map((ep) => (
                  <Link key={ep.id} href={`/anime/${ep.animeId}`} className="lb-row">
                    <span className="lb-cov">
                      {ep.thumbnailUrl || ep.anime.cover ? (
                        <img src={ep.thumbnailUrl || ep.anime.cover} alt="" />
                      ) : "⏳"}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{ep.anime.title}</b>
                      <div className="hint" style={{ fontSize: 12 }}>
                        م{ep.season} ح{ep.num} {ep.title ? `• ${ep.title}` : ""}
                      </div>
                    </div>
                    <span className="tag gold" style={{ fontSize: 11 }}>
                      {new Date(ep.publishAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <section className="box" style={{ marginTop: 14 }}>
          <h3 style={{ margin: "0 0 10px" }}>🆕 آخر الحلقات اللي نزلت وجاهزة</h3>
          <div className="lb-list">
            {recent.map((ep) => (
              <Link key={ep.id} href={`/watch/${ep.id}`} className="lb-row">
                <span className="lb-cov">
                  {ep.thumbnailUrl || ep.anime.cover ? (
                    <img src={ep.thumbnailUrl || ep.anime.cover} alt="" />
                  ) : "▶"}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{ep.anime.title}</b>
                  <div className="hint" style={{ fontSize: 12 }}>
                    م{ep.season} ح{ep.num} • {new Date(ep.publishAt).toLocaleDateString("ar-EG")}
                  </div>
                </div>
                <span className="btn c s" style={{ fontSize: 11, padding: "4px 10px" }}>▶ شاهد</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

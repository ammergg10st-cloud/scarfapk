import { cookies } from "next/headers";
import Link from "next/link";
import { db } from "@/lib/db";
import { getUser, isAdmin, isStaff, can } from "@/lib/auth";
import { pickAd } from "@/lib/ads";
import AdBanner from "@/components/AdBanner";
import Hero from "@/components/Hero";
import Card from "@/components/Card";
import PosterBackdrop from "@/components/PosterBackdrop";
import PosterRail from "@/components/PosterRail";
import DailyQuote from "@/components/DailyQuote";
import MoodPicker from "@/components/MoodPicker";
import { pickDbUrl } from "@/lib/pure.mjs";
import { groupFranchises, shuffleItems } from "@/lib/related.mjs";
import { normalizeLang, tOf } from "@/lib/i18n.mjs";
import { CATEGORIES, CATEGORY_LABELS, hasCategory, parseCategories } from "@/lib/categories.mjs";
import { workMediaBadge } from "@/lib/works.mjs";

export const dynamic = "force-dynamic";

const CATS = CATEGORIES;

function genreLabel(cat, lang) {
  const full = CATEGORY_LABELS[cat];
  if (!full || lang !== "en") return cat;
  const m = full.match(/\(([^)]+)\)/);
  return m ? m[1] : cat;
}

async function HomeInner({ searchParams }) {
  const lang = normalizeLang(cookies().get("scarf_lang")?.value);
  const t = tOf(lang);
  const u = await getUser();
  const cat = searchParams.cat || "";
  const q = searchParams.q?.trim() || "";
  const type = searchParams.type || "";
  const sort = searchParams.sort || "";
  const view = searchParams.view || "";
  const filtered = !!(cat || q || type || sort || view);

  const ins = (pickDbUrl(process.env) || "").startsWith("postgres") ? { mode: "insensitive" } : {};
  const where = {
    hidden: false,
    ...(cat ? { category: { contains: cat, ...ins } } : {}),
    ...(type === "movie" || type === "series" ? { type } : {}),
    ...(q ? { OR: [{ title: { contains: q, ...ins } }, { orig: { contains: q, ...ins } }] } : {}),
  };

  const now = new Date();
  const [rawAnime, eps, upcoming, cw, ad, animeCount, epCount, userCount, sampleUsers, recentWorks] = await Promise.all([
    db.anime.findMany({
      where,
      orderBy: sort === "top" ? { favorites: { _count: "desc" } } : { createdAt: "desc" },
      take: 200,
    }),
    db.episode.findMany({
      where: { hidden: false, publishAt: { lte: now }, uploadStatus: "ready", anime: { hidden: false } },
      orderBy: { publishAt: "desc" },
      take: 12,
      include: { anime: true },
    }),
    db.episode.findMany({
      where: { hidden: false, publishAt: { gt: now }, anime: { hidden: false } },
      orderBy: { publishAt: "asc" },
      take: 5,
      include: { anime: true },
    }),
    u
      ? db.progress.findMany({
          where: { userId: u.id },
          orderBy: { updatedAt: "desc" },
          take: 5,
          include: { episode: { include: { anime: true } } },
        })
      : [],
    pickAd("home", u),
    db.anime.count({ where: { hidden: false } }),
    db.episode.count({ where: { uploadStatus: "ready" } }),
    db.user.count(),
    db.user.findMany({ select: { id: true, name: true, photo: true }, take: 5, orderBy: { createdAt: "asc" } }),
    db.work
      .findMany({
        where: { hidden: false },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          title: true,
          kind: true,
          image: true,
          mediaUrl: true,
          mediaMime: true,
          mediaName: true,
          hasChunks: true,
          user: { select: { id: true, name: true, photo: true } },
          _count: { select: { likes: true, comments: true } },
        },
      })
      .catch(() => []),
  ]);

  // Exact category membership filtering for multi-genre strings (e.g. "أكشن, رومانسي")
  const catMatchedAnime = cat ? rawAnime.filter((a) => hasCategory(a.category, cat)) : rawAnime;
  // Collapse sequels/parts into Part 1 card unless the user is actively searching by keyword
  const groupedAnime = q ? catMatchedAnime : groupFranchises(catMatchedAnime);
  // Randomize poster order by default (preserve explicit sorts like "top")
  const anime = sort === "top" ? groupedAnime : shuffleItems(groupedAnime);
  const shuffledEps = sort === "latest" ? eps : shuffleItems(eps);
  const initialPosterCover = anime.find((a) => a.cover)?.cover || shuffledEps.find((e) => e.thumbnailUrl || e.anime?.cover)?.thumbnailUrl || shuffledEps.find((e) => e.anime?.cover)?.anime?.cover || "";

  const animeRailItems = anime.map((a) => ({
    key: a.id,
    id: a.id,
    href: `/anime/${a.id}`,
    title: a.title,
    sub: `${genreLabel(a.category, lang)} • ${a.status}`,
    cover: a.cover || "",
    partsCount: Number(a._partsCount || 1),
    icon: "🧣",
  }));

  const epRailItems = shuffledEps.map((e) => ({
    key: e.id,
    id: e.id,
    href: `/watch/${e.id}`,
    title: e.anime.title,
    sub: lang === "en" ? `S${e.season} • Ep ${e.num}` : `الموسم ${e.season} – الحلقة ${e.num}`,
    badge: lang === "en" ? `S${e.season} E${e.num}` : `م${e.season} ح${e.num}`,
    cover: e.thumbnailUrl || e.anime.cover || "",
    icon: "🧣",
  }));

  const cwRailItems = cw.map((p) => ({
    key: p.episodeId,
    id: p.episodeId,
    href: `/watch/${p.episodeId}`,
    title: p.episode.anime.title,
    sub: `${lang === "en" ? `S${p.episode.season} E${p.episode.num}` : `م${p.episode.season} ح${p.episode.num}`} • ${p.duration ? Math.round((p.time / p.duration) * 100) : 0}%`,
    cover: p.episode.thumbnailUrl || p.episode.anime.cover || "",
    icon: "🧣",
  }));

  // Group anime into clean category rows (max 6 per row, then wraps to next row)
  // An anime with multiple genres (e.g. "أكشن, رومانسي") appears in EVERY matching row,
  // and custom genres added by Admin automatically get their own row too!
  const categoryGroups = [];
  const dynamicCatsSet = new Set(CATS);
  if (!filtered && anime.length > 0) {
    const byCat = new Map();
    for (const a of anime) {
      const cats = parseCategories(a.category);
      const listCats = cats.length ? cats : [lang === "en" ? "Other" : "متنوع"];
      for (const key of listCats) {
        dynamicCatsSet.add(key);
        if (!byCat.has(key)) byCat.set(key, []);
        byCat.get(key).push({
          key: `${key}:${a.id}`,
          id: a.id,
          href: `/anime/${a.id}`,
          title: a.title,
          sub: `${parseCategories(a.category).slice(0, 2).map((c) => genreLabel(c, lang)).join(" • ")} • ${a.status}`,
          cover: a.cover || "",
          partsCount: Number(a._partsCount || 1),
          icon: "🧣",
        });
      }
    }
    for (const [catName, list] of byCat.entries()) {
      categoryGroups.push({
        category: catName,
        label: genreLabel(catName, lang),
        items: shuffleItems(list),
      });
    }
    categoryGroups.sort((x, y) => y.items.length - x.items.length);
  }
  const allChipCats = Array.from(dynamicCatsSet);

  if (view === "soon") {
    return (
      <>
        <div className="sec-h">
          <h2>⏳ قريبًا</h2>
          <Link className="btn g s" href="/">
            العودة للرئيسية
          </Link>
        </div>
        {upcoming.length ? (
          <div className="grid">
            {upcoming.map((e) => (
              <Link key={e.id} href={`/anime/${e.animeId}`} className="card">
                <div className="cov" style={e.thumbnailUrl || e.anime.cover ? { backgroundImage: `url(${e.thumbnailUrl || e.anime.cover})` } : {}}>
                  {e.thumbnailUrl || e.anime.cover ? "" : "⏳"}
                </div>
                <div className="i">
                  <b>{e.anime.title}</b>
                  <br />
                  <span className="hint">
                    م{e.season} ح{e.num} • {new Date(e.publishAt).toLocaleDateString("ar-EG")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="box">
            <p className="hint" style={{ margin: 0 }}>
              جدول الحلقات القادمة سيظهر هنا بمجرد جدولة حلقات من لوحة الإدارة.
            </p>
          </div>
        )}
      </>
    );
  }

  const heading =
    type === "movie"
      ? `🎬 ${t.movies}`
      : type === "series"
      ? `📺 ${t.series}`
      : sort === "top"
      ? `🔥 ${t.topViewed}`
      : sort === "latest"
      ? `🆕 ${t.latestEps}`
      : q
      ? `${lang === "en" ? "Search" : "نتائج البحث"}: ${q}`
      : cat
      ? `${lang === "en" ? "Genre" : "تصنيف"}: ${genreLabel(cat, lang)}`
      : t.latestAnime;

  return (
    <>
      <PosterBackdrop src={initialPosterCover} listenEvents />
      {!filtered && <Hero firstAnimeId={anime[0]?.id} />}

      {isStaff(u) && (
        <div className="box" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", borderColor: "var(--cyan)" }}>
          <b style={{ fontSize: 14 }}>⚡ أدوات النشر السريعة</b>
          <div className="row" style={{ margin: 0 }}>
            {can(u, "anime:create") && <Link href="/admin?tab=anime" className="btn c s">➕ إضافة أنمي</Link>}
            {can(u, "episodes:upload") && <Link href="/admin?tab=ep" className="btn p s">📤 رفع حلقة</Link>}
            {can(u, "manga:manage") && <Link href="/admin?tab=manga" className="btn g s">📚 إضافة مانجا</Link>}
            <Link href="/admin" className="btn g s">⚙ إدارة المحتوى</Link>
          </div>
        </div>
      )}

      <div className="cols">
        <div style={{ minWidth: 0, maxWidth: "100%" }}>
          {!filtered && !anime.length && (
            <div className="box" style={{ marginTop: 0 }}>
              <h3 style={{ margin: "0 0 4px" }}>مرحبًا في Scarf</h3>
              <p className="hint" style={{ margin: 0 }}>
                {isAdmin(u)
                  ? "لا توجد أنميات بعد. يمكنك البدء بإضافة المحتوى من "
                  : "لا توجد أنميات بعد. الأدمن يضيف المحتوى من لوحة الإدارة."}
                {isAdmin(u) && (
                  <Link href="/admin" style={{ color: "var(--org)", fontWeight: 700 }}>
                    لوحة الإدارة
                  </Link>
                )}
              </p>
            </div>
          )}

          {!filtered && (
            <>
              <div className="feat">
                <div>
                  <b>🎙 دوبلاج احترافي</b>
                  <span>بأصوات عربية مميزة</span>
                </div>
                <div>
                  <b>🎧 جودة عالية</b>
                  <span>1080p – 4K</span>
                </div>
                <div>
                  <b>📅 مواعيد منتظمة</b>
                  <span>حلقات جديدة أسبوعيًا</span>
                </div>
                <div>
                  <b>❤ عالمك المفضل</b>
                  <span>كل الأنميات هنا</span>
                </div>
              </div>
              <DailyQuote />
              <MoodPicker />
            </>
          )}

          {sort !== "latest" && (
            <>
              <div className="sec-h">
                <h2>{heading}</h2>
                {filtered && (
                  <Link className="btn g s" href="/">
                    {t.viewAll}
                  </Link>
                )}
              </div>
              <PosterRail
                items={animeRailItems}
                lang={lang}
                autoShuffle={sort !== "top"}
                rowsOf={6}
                tintPage
                emptyText={lang === "en" ? "No results found." : "لا توجد نتائج."}
              />

              {!filtered && categoryGroups.length > 0 && categoryGroups.map((grp) => (
                <section key={grp.category} className="cat-section">
                  <div className="sec-h">
                    <div className="row" style={{ margin: 0, gap: 8 }}>
                      <h2>{grp.label}</h2>
                      <span className="cat-count">{grp.items.length}</span>
                    </div>
                    <Link className="btn g s" href={"/?cat=" + encodeURIComponent(grp.category)}>
                      {t.viewAll}
                    </Link>
                  </div>
                  <PosterRail
                    items={grp.items}
                    lang={lang}
                    autoShuffle
                    rowsOf={6}
                    tintPage
                  />
                </section>
              ))}
            </>
          )}

          {cw.length > 0 && !filtered && (
            <>
              <div className="sec-h">
                <h2>▶ استمر في المشاهدة</h2>
              </div>
              <PosterRail items={cwRailItems} lang={lang} autoShuffle={false} tintPage />
            </>
          )}

          <AdBanner ad={ad && { id: ad.id, title: ad.title, url: ad.url, img: ad.img }} />

          {!filtered && recentWorks.length > 0 && (
            <section className="home-works">
              <div className="sec-h">
                <h2>{lang === "en" ? "🎨 Latest Creator Works" : "🎨 أحدث إبداعات المجتمع"}</h2>
                <Link className="btn g s" href="/members?tab=works">
                  {t.viewAll}
                </Link>
              </div>
              <div className="home-works-grid">
                {recentWorks.map((w) => {
                  const badge = workMediaBadge(w);
                  return (
                    <Link key={w.id} href={`/work/${w.id}`} className="hw-card">
                      <div className="hw-cov">
                        {w.image ? (
                          <img src={w.image} alt={w.title} loading="lazy" />
                        ) : (
                          <span style={{ fontSize: 30 }}>{badge?.icon || "🎨"}</span>
                        )}
                        <span className="tag ok hw-kind">{w.kind}</span>
                        {badge && <span className="hw-media">{badge.icon}</span>}
                      </div>
                      <div className="hw-meta">
                        <b>{w.title}</b>
                        <div className="row" style={{ margin: 0, justifyContent: "space-between", fontSize: 11 }}>
                          <span className="hint">{w.user?.name}</span>
                          <span className="hint">❤️ {w._count?.likes || 0}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {sort === "latest" && (
            <>
              <div className="sec-h">
                <h2>🆕 {t.latestAdded}</h2>
              </div>
              <PosterRail
                items={epRailItems}
                lang={lang}
                autoShuffle={false}
                rowsOf={6}
                tintPage
                emptyText={lang === "en" ? "No episodes added yet." : "لا توجد حلقات مضافة بعد."}
              />
            </>
          )}

          {!filtered && (
            <section className="portal-strip">
              <div className="sec-h">
                <h2>{lang === "en" ? "✨ Explore Scarf Zone" : "✨ استكشف عالم Scarf"}</h2>
              </div>
              <div className="portal-grid">
                <Link href="/rooms" className="portal-card p2">
                  <span className="portal-ic">🍿</span>
                  <b>{lang === "en" ? "Watch Rooms" : "غرف المشاهدة"}</b>
                  <small>{lang === "en" ? "Watch with friends + live voice call" : "اتفرج مع أصحابك + مكالمة صوتية"}</small>
                </Link>
                <Link href="/quiz" className="portal-card p1">
                  <span className="portal-ic">🧠</span>
                  <b>{lang === "en" ? "Anime Quiz" : "تحدّي الأنمي"}</b>
                  <small>{lang === "en" ? "Test your otaku IQ & build streaks" : "اختبر معلوماتك واجمع الستريك"}</small>
                </Link>
                <Link href="/versus" className="portal-card p2">
                  <span className="portal-ic">⚔️</span>
                  <b>{lang === "en" ? "Anime VS Battle" : "صراع الأنمي (VS)"}</b>
                  <small>{lang === "en" ? "Pick the stronger anime head-to-head" : "اختار الأقوى واكتشف بطلك"}</small>
                </Link>
                <Link href="/leaderboard" className="portal-card p3">
                  <span className="portal-ic">🏆</span>
                  <b>{lang === "en" ? "Leaderboard" : "المتصدرون"}</b>
                  <small>{lang === "en" ? "Top creators & quiz legends" : "أبطال الإبداع وتحدّي الأنمي"}</small>
                </Link>
                <Link href="/personality" className="portal-card p4">
                  <span className="portal-ic">🔮</span>
                  <b>{lang === "en" ? "Personality Test" : "اختبار الشخصية"}</b>
                  <small>{lang === "en" ? "Which anime character are you?" : "أي شخصية أنمي تشبهك؟"}</small>
                </Link>
                <Link href="/requests" className="portal-card p5">
                  <span className="portal-ic">🗳️</span>
                  <b>{lang === "en" ? "Dub Requests" : "طلبات الدبلجة"}</b>
                  <small>{lang === "en" ? "Suggest & vote for next dubs" : "اقترح وصوّت للأنمي القادم"}</small>
                </Link>
                <Link href="/schedule" className="portal-card p6">
                  <span className="portal-ic">📅</span>
                  <b>{lang === "en" ? "Air Schedule" : "جدول البث"}</b>
                  <small>{lang === "en" ? "Live countdown to next episode" : "عدّاد تنازلي للحلقة القادمة"}</small>
                </Link>
                <Link href="/wheel" className="portal-card p2">
                  <span className="portal-ic">🎡</span>
                  <b>{lang === "en" ? "Spin Wheel" : "عجلة حظ الأنمي"}</b>
                  <small>{lang === "en" ? "Spin to pick your next anime!" : "لفّ العجلة وسيب القدر يختارلك"}</small>
                </Link>
                <Link href="/quotes" className="portal-card p4">
                  <span className="portal-ic">❝</span>
                  <b>{lang === "en" ? "Quotes Studio" : "صالة الاقتباسات"}</b>
                  <small>{lang === "en" ? "Download neon quote PNG cards" : "انسخ وحمّل بطاقات اقتباسات PNG"}</small>
                </Link>
              </div>
            </section>
          )}
        </div>

        <aside className="rt">
          <div className="box">
            <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>
              <Link href="/schedule">{t.upcomingSchedule}</Link>
            </h3>
            {upcoming.length ? (
              upcoming.map((e) => (
                <div key={e.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--line)", fontSize: 13 }}>
                  <b>{e.anime.title}</b>
                  <br />
                  <span className="hint">
                    م{e.season} ح{e.num} • {new Date(e.publishAt).toLocaleDateString("ar-EG")}
                  </span>
                </div>
              ))
            ) : (
              <p className="hint" style={{ margin: 0 }}>
                لا توجد مواعيد مجدولة حاليًا.
              </p>
            )}
            <Link href="/schedule" className="btn g s" style={{ width: "100%", marginTop: 10 }}>
              📅 {lang === "en" ? "Full Schedule" : "الجدول الكامل والعدّاد"}
            </Link>
          </div>

          <div className="box" style={{ textAlign: "center" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{t.joinCommunity}</h3>
            <div style={{ fontSize: 30, fontWeight: 700, color: "var(--pink)", lineHeight: 1.1 }}>{userCount}</div>
            <span className="hint">{t.registeredMembers}</span>
            <div className="avs" style={{ justifyContent: "center" }}>
              {sampleUsers.map((su) => (
                <Link key={su.id} href={`/u/${su.id}`} className="av" title={su.name}>
                  {su.photo ? <img src={su.photo} alt="" /> : (su.name || "S")[0].toUpperCase()}
                </Link>
              ))}
              {!sampleUsers.length && <span className="av">S</span>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <Link href="/members" className="btn p s" style={{ width: "100%" }}>
                {t.browseMembers}
              </Link>
              <Link href="/leaderboard" className="btn c s" style={{ width: "100%" }}>
                🏆 {t.leaderboard}
              </Link>
            </div>
          </div>

          <div className="box">
            <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>
              {lang === "en" ? "📢 Community & Events" : "📢 أخبار ومجتمع Scarf"}
            </h3>
            <p className="hint" style={{ margin: "0 0 10px" }}>
              {t.subscribeSub}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <Link href="/news" className="btn s" style={{ width: "100%" }}>
                📣 {t.news}
              </Link>
              <Link href="/events" className="btn g s" style={{ width: "100%" }}>
                🏆 {t.events}
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <footer className="stats">
        <div>
          <b>{animeCount}</b>
          <span>{t.animeCount}</span>
        </div>
        <div>
          <b>{epCount}</b>
          <span>{t.epCount}</span>
        </div>
        <div>
          <b>{userCount}</b>
          <span>{t.registeredMembers}</span>
        </div>
      </footer>
    </>
  );
}

export default async function Home(props) {
  try {
    return await HomeInner(props);
  } catch (e) {
    console.error("HOME_DB_ERROR", e?.code || "", e?.message || e);
    const code = e?.code ? ` (${e.code})` : "";
    return (
      <div className="box" style={{ maxWidth: 560, margin: "30px auto", textAlign: "center" }}>
        <h3>الموقع قيد التجهيز</h3>
        <p className="hint">
          تعذر الاتصال بقاعدة البيانات{code}. تأكد من إعداد <code>DATABASE_URL</code> (PostgreSQL) ثم أعد النشر.
        </p>
      </div>
    );
  }
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks, activePaidKeys, isFrameAllowed } from "@/lib/perks.mjs";
import { FRAMES, THEMES, BANNER_DECOS, PAID_BANNER_FX_KEYS } from "@/lib/themes";
import { parseSocialLinks } from "@/lib/social.mjs";
import WorkActions from "@/components/WorkActions";
import AvatarFrame from "@/components/AvatarFrame";
import BannerOverlay from "@/components/BannerOverlay";
import BannerOuterOverlay from "@/components/BannerOuterOverlay";
import BannerFxOverlay from "@/components/BannerFxOverlay";
import { workMediaBadge } from "@/lib/works.mjs";
import { computeBadges } from "@/lib/badges.mjs";
import { avatarGlowClass, computeLevel, moodInfo, nameClasses, parseProfileMeta, parseTopCharsList } from "@/lib/profile-meta.mjs";
import OtakuCardButton from "@/components/OtakuCardButton";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({ params }) {
  const me = await getUser();
  const user = await db.user.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      email: true,
      name: true,
      photo: true,
      bio: true,
      banner: true,
      bannerDeco: true,
      profileMeta: true,
      adminTitle: true,
      statusText: true,
      social: true,
      frameStyle: true,
      theme: true,
      role: true,
      banned: true,
      tier: true,
      premiumUntil: true,
      createdAt: true,
      _count: {
        select: { comments: true, favorites: true },
      },
    },
  });

  if (!user || (user.banned && !isAdmin(me))) notFound();

  const isMe = me?.id === user.id;
  const canMod = can(me, "comments:moderate") || isAdmin(me);
  const info = permissionsFor(user);
  const tier = tierOf(user);
  const perks = profilePerks(user, tier);
  const decoRows = await db.userDecoration
    .findMany({ where: { userId: user.id }, select: { frameKey: true, expiresAt: true } })
    .catch(() => []);
  const ownedPaid = activePaidKeys(decoRows);
  const ownedBanners = decoRows
    .filter((r) => typeof r.frameKey === "string" && r.frameKey.startsWith("banner:") && (!r.expiresAt || new Date(r.expiresAt).getTime() > Date.now()))
    .map((r) => r.frameKey.slice(7));
  const bMeta = user.bannerDeco ? BANNER_DECOS[user.bannerDeco] : null;
  const displayBannerDeco =
    !bMeta || info.isAdmin || (!bMeta.ownerOnly && (!bMeta.paid || ownedBanners.includes(user.bannerDeco)))
      ? user.bannerDeco || ""
      : "";
  const displayFrameKey = isFrameAllowed(user.frameStyle, user, tier, ownedPaid) ? user.frameStyle : "default";
  const frameObj = FRAMES[displayFrameKey] || FRAMES.default;
  const themeObj = THEMES[user.theme] || THEMES.default;
  const socials = parseSocialLinks(user.social);

  const rawMeta = parseProfileMeta(user.profileMeta);
  const ownedBfx = decoRows
    .filter((r) => typeof r.frameKey === "string" && r.frameKey.startsWith("bfx:") && (!r.expiresAt || new Date(r.expiresAt).getTime() > Date.now()))
    .map((r) => r.frameKey.slice(4));
  const meta =
    rawMeta.bannerFx && PAID_BANNER_FX_KEYS.includes(rawMeta.bannerFx) && !info.isAdmin && !ownedBfx.includes(rawMeta.bannerFx)
      ? { ...rawMeta, bannerFx: "none" }
      : rawMeta;
  const mood = moodInfo(meta.mood);
  const nameCls = nameClasses(meta);
  const glowCls = avatarGlowClass(meta.avatarGlow);
  const topCharsList = parseTopCharsList(meta.topChars);

  const [works, favAnime, favTrack, quizRow] = await Promise.all([
    db.work
      .findMany({
        where: { userId: user.id, ...(isMe || canMod ? {} : { hidden: false }) },
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { likes: true, comments: true } },
          ...(me ? { likes: { where: { userId: me.id }, select: { userId: true } } } : {}),
        },
      })
      .catch(() => []),
    meta.favAnimeId
      ? db.anime
          .findFirst({
            where: { id: meta.favAnimeId, hidden: false },
            select: { id: true, title: true, cover: true, category: true },
          })
          .catch(() => null)
      : Promise.resolve(null),
    meta.favTrackId
      ? db.track
          .findFirst({
            where: { id: meta.favTrackId, hidden: false },
            select: { id: true, title: true, artist: true, cover: true },
          })
          .catch(() => null)
      : Promise.resolve(null),
    db.quizScore
      .findUnique({ where: { userId: user.id }, select: { totalPts: true, bestScore: true } })
      .catch(() => null),
  ]);

  const pinnedWork = meta.pinnedWorkId ? works.find((w) => w.id === meta.pinnedWorkId) || null : null;
  const totalLikes = works.reduce((acc, w) => acc + (w._count?.likes || 0), 0);
  const activeDecoSet = new Set(
    decoRows
      .filter((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > Date.now())
      .map((r) => r.frameKey)
  );
  const hasUniqueOne = activeDecoSet.has("jjk_toji") || activeDecoSet.has("banner:jjk_toji_banner") || activeDecoSet.has("bfx:toji_curse");
  const levelInfo = computeLevel({
    worksCount: works.length,
    likesCount: totalLikes,
    commentsCount: user._count?.comments || 0,
    favsCount: user._count?.favorites || 0,
    quizPts: quizRow?.totalPts || 0,
    ownedDecos: ownedPaid.length + ownedBanners.length,
    createdAt: user.createdAt,
  });
  const badges = computeBadges({
    isAdmin: info.isAdmin,
    isStaff: info.canPanel,
    tier,
    worksCount: works.length,
    likesCount: totalLikes,
    commentsCount: user._count?.comments || 0,
    favsCount: user._count?.favorites || 0,
    ownedPaidCount: ownedPaid.length + ownedBanners.length,
    hasUniqueOne,
    createdAt: user.createdAt,
  });
  const rankLabel = (perks.canCustomTitle && user.adminTitle) || perks.rankLabel;

  return (
    <div style={{ maxWidth: 920, margin: "10px auto" }}>
      <div className="row" style={{ marginTop: 0, justifyContent: "space-between", flexWrap: "wrap" }}>
        <div className="row" style={{ margin: 0 }}>
          <Link href="/members" className="btn g s">← الأعضاء والمبدعون</Link>
          {isMe && <Link href="/profile" className="btn c s">✏ تعديل بروفايلي وإضافة عمل</Link>}
          {!isMe && isAdmin(me) && <Link href="/admin?tab=users" className="btn g s">⚙ إدارة العضو</Link>}
        </div>
        <OtakuCardButton
          user={{
            id: user.id,
            name: user.name,
            photo: user.photo,
            banner: user.banner || "",
            bannerDeco: displayBannerDeco,
            createdAt: user.createdAt ? user.createdAt.toISOString() : "",
          }}
          frameKey={displayFrameKey}
          rankLabel={rankLabel}
          badges={badges}
          stats={{
            works: works.length,
            likes: totalLikes,
            comments: user._count.comments,
            favs: user._count.favorites,
          }}
        />
      </div>

      {/* Hero Profile Banner */}
      <div
        className="box prof-card-shell"
        style={{
          padding: 0,
          overflow: "visible",
          marginTop: meta.bannerOuter && meta.bannerOuter !== "none" ? 42 : 0,
          ...(themeObj?.vars || {}),
          borderColor: meta.accentColor || undefined,
          boxShadow: meta.accentColor ? `0 0 32px ${meta.accentColor}38` : undefined,
          "--pac": meta.accentColor || "var(--cyan)",
        }}
      >
        <div className="prof-banner-wrap">
          <BannerOuterOverlay outerKey={meta.bannerOuter} />
          <div
            className="prof-banner-inner"
            style={{
              height: 200,
              position: "relative",
              overflow: "hidden",
              background: user.banner
                ? `url(${user.banner}) center/cover no-repeat`
                : "linear-gradient(125deg,color-mix(in srgb,var(--cyan) 32%,transparent),color-mix(in srgb,var(--accent2) 45%,transparent),color-mix(in srgb,var(--pink) 30%,transparent))",
              borderBottom: "1px solid var(--line)",
            }}
          >
            <BannerOverlay decoKey={displayBannerDeco} />
            <BannerFxOverlay fx={meta.bannerFx} accent={meta.accentColor} />
          </div>
        </div>
        <div className="prof-head">
          <div className="prof-av-row">
            <div className={"prof-av ag-wrap " + glowCls}>
              <AvatarFrame src={user.photo} name={user.name} frameKey={displayFrameKey} size={102} />
            </div>
            <div className="prof-info">
              <div className="row" style={{ margin: 0, gap: 8 }}>
                <h1 style={{ margin: 0, fontSize: 24 }} className={nameCls}>
                  {user.name} {tier || info.isAdmin ? "👑" : ""}
                </h1>
                <span className={"tag" + (info.isAdmin ? " gold" : info.canPanel ? " ok" : tier > 0 ? " gold" : "")}>
                  {rankLabel}
                </span>
                {mood && (
                  <span
                    className="tag"
                    style={{ borderColor: mood.color, color: mood.color, background: `${mood.color}1a`, fontSize: 11 }}
                  >
                    {mood.icon} {mood.label}
                  </span>
                )}
                {user.banned && <span className="tag bad">محظور</span>}
              </div>
              {user.statusText && (
                <p className="hint" style={{ margin: "4px 0 0", color: "var(--cyan)" }}>● {user.statusText}</p>
              )}
              <p className="hint" style={{ margin: "2px 0 0", fontSize: 12 }}>
                عضو منذ {new Date(user.createdAt).toLocaleDateString("ar-EG")} • الثيم: {themeObj.n} • الإطار: {frameObj.n}
              </p>
            </div>
          </div>

          {meta.favQuote && (
            <div className="prof-quote" style={meta.accentColor ? { borderInlineStartColor: meta.accentColor } : undefined}>
              <span aria-hidden="true" style={meta.accentColor ? { color: meta.accentColor } : undefined}>❝</span>
              <p>{meta.favQuote}</p>
            </div>
          )}

          {topCharsList.length > 0 && (
            <div className="topchar-row">
              {topCharsList.map((ch) => (
                <span key={ch} className="topchar-pill">★ {ch}</span>
              ))}
            </div>
          )}

          {user.bio ? (
            <p style={{ margin: "12px 0 0", lineHeight: 1.7 }}>{user.bio}</p>
          ) : (
            <p className="hint" style={{ margin: "12px 0 0" }}>لم يكتب هذا العضو نبذة بعد.</p>
          )}

          {(favAnime || favTrack) && (
            <div className="fav-media-row">
              {favAnime && (
                <Link href={`/anime/${favAnime.id}`} className="fav-media-card">
                  <span className="fav-media-cov">
                    {favAnime.cover ? <img src={favAnime.cover} alt="" /> : "🧣"}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <small className="hint" style={{ fontSize: 10.5 }}>📺 أنمي مفضّل #1</small>
                    <b>{favAnime.title}</b>
                  </div>
                </Link>
              )}
              {favTrack && (
                <Link href={`/music/${favTrack.id}`} className="fav-media-card anthem">
                  <span className="fav-media-cov round">
                    {favTrack.cover ? <img src={favTrack.cover} alt="" /> : "🎵"}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <small className="hint" style={{ fontSize: 10.5 }}>🎵 أغنية البروفايل</small>
                    <b>{favTrack.title}</b>
                  </div>
                </Link>
              )}
            </div>
          )}

          {socials.length > 0 && (
            <div className="row" style={{ marginTop: 12, gap: 8 }}>
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn g s"
                  style={{ borderColor: s.color, color: "#fff" }}
                >
                  <span>{s.icon}</span> <span>{s.label}</span>
                </a>
              ))}
            </div>
          )}

          <div className="xp-inline">
            <div className="xp-head">
              <div className="row" style={{ margin: 0, gap: 8 }}>
                <span className="xp-lvl" style={{ background: levelInfo.color }}>LVL {levelInfo.level}</span>
                <b style={{ fontSize: 13.5, color: levelInfo.color }}>{levelInfo.title}</b>
              </div>
              <span className="hint" style={{ fontSize: 11.5 }}>{levelInfo.xp} XP ({levelInfo.pct}%)</span>
            </div>
            <div className="xp-bar">
              <div style={{ width: `${levelInfo.pct}%`, background: `linear-gradient(90deg,${levelInfo.color},var(--pink))` }} />
            </div>
          </div>

          <div className="badges-row">
            {badges.map((b) => (
              <span
                key={b.key}
                className="badge-pill"
                style={{ borderColor: `${b.color}88`, color: b.color, background: `${b.color}18` }}
                title={b.desc}
              >
                <span>{b.icon}</span> <span>{b.label}</span>
              </span>
            ))}
          </div>

          <div className="stats" style={{ marginTop: 16, padding: "12px 0 0" }}>
            <div><b>{works.length}</b><span>عمل منشور</span></div>
            <div><b>{user._count.comments}</b><span>تعليق</span></div>
            <div><b>{user._count.favorites}</b><span>مفضلة</span></div>
          </div>

          {(isMe || isAdmin(me)) && (
            <div className="box" style={{ marginTop: 14, marginBottom: 0, borderColor: "var(--line)" }}>
              <b style={{ fontSize: 13, display: "block", marginBottom: 6 }}>
                📋 بيانات الحساب الخاصة {isAdmin(me) && !isMe ? "(تظهر للأدمن الرئيسي فقط)" : "(تظهر لك فقط)"}
              </b>
              <div className="row" style={{ gap: 8, margin: 0 }}>
                <span className="chip" style={{ direction: "ltr", fontSize: 12 }}>✉ {user.email}</span>
                <span className="chip" style={{ fontSize: 12 }}>
                  👑 {tier === 4 ? "Premium Annual VIP 💎" : tier === 3 ? "Premium Max" : tier === 2 ? "Premium Plus" : tier === 1 ? "Premium Lite" : "مجانية"}
                  {user.premiumUntil ? ` • حتى ${new Date(user.premiumUntil).toLocaleDateString("ar-EG")}` : ""}
                </span>
                <span className="chip" style={{ direction: "ltr", fontSize: 11 }}>ID: {user.id}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pinned Spotlight Work */}
      {pinnedWork && (
        <div className="box prof-spotlight">
          <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between" }}>
            <span className="tag gold" style={{ fontSize: 11 }}>📌 عمل مثبّت</span>
            <Link href={`/work/${pinnedWork.id}`} className="btn c s">👁 فتح العمل</Link>
          </div>
          <Link href={`/work/${pinnedWork.id}`} className="prof-spot-inner">
            {pinnedWork.image ? (
              <img src={pinnedWork.image} alt={pinnedWork.title} />
            ) : (
              <div className="prof-spot-ph">{workMediaBadge(pinnedWork)?.icon || "🎨"}</div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 style={{ margin: "0 0 4px", fontSize: 19 }}>{pinnedWork.title}</h3>
              <span className="tag ok" style={{ fontSize: 11 }}>{pinnedWork.kind}</span>
              {pinnedWork.description && (
                <p className="hint" style={{ margin: "6px 0 0", fontSize: 13 }}>{pinnedWork.description}</p>
              )}
              <div className="row" style={{ margin: "8px 0 0", gap: 6 }}>
                <span className="chip" style={{ fontSize: 11 }}>❤️ {pinnedWork._count?.likes || 0}</span>
                <span className="chip" style={{ fontSize: 11 }}>💬 {pinnedWork._count?.comments || 0}</span>
              </div>
            </div>
          </Link>
        </div>
      )}

      {/* Member Showcase Works */}
      <div className="sec-h">
        <h2>🎨 أعمال {user.name} ({works.length})</h2>
        {isMe && <Link href="/profile" className="btn p s">+ أضف عملًا جديدًا</Link>}
      </div>

      {works.length > 0 ? (
        <div className="dl-grid" style={{ marginTop: 0 }}>
          {works.map((w) => {
            const badge = workMediaBadge(w);
            return (
            <div key={w.id} className="dl-card" style={{ padding: 0, overflow: "hidden" }}>
              <Link href={`/work/${w.id}`} style={{ display: "block", position: "relative" }}>
                {w.image ? (
                  <img src={w.image} alt={w.title} style={{ width: "100%", height: 190, objectFit: "cover", display: "block" }} />
                ) : (
                  <div style={{ height: 130, display: "flex", flexDirection: "column", gap: 4, alignItems: "center", justifyContent: "center", fontSize: 40, background: "linear-gradient(135deg,color-mix(in srgb,var(--accent2) 30%,var(--card)),var(--bg))" }}>
                    <span>{badge ? badge.icon : "🎨"}</span>
                    {badge && <span className="hint" style={{ fontSize: 12 }}>{badge.label}</span>}
                  </div>
                )}
                {w.image && badge && (
                  <span className="tag gold" style={{ position: "absolute", bottom: 8, insetInlineStart: 8, fontSize: 11, background: "#07071acc" }}>
                    {badge.icon} {badge.label}
                  </span>
                )}
              </Link>
              <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
                  <span className="tag ok">{w.kind}</span>
                  <span className="hint" style={{ fontSize: 11 }}>{new Date(w.createdAt).toLocaleDateString("ar-EG")}</span>
                </div>
                <Link href={`/work/${w.id}`}>
                  <h3 style={{ margin: 0, fontSize: 17 }}>{w.title}</h3>
                </Link>
                {w.hidden && <span className="tag bad" style={{ alignSelf: "flex-start" }}>مخفي</span>}
                {w.description && <p className="hint" style={{ margin: 0 }}>{w.description}</p>}
                <div style={{ marginTop: "auto" }}>
                  <WorkActions
                    workId={w.id}
                    initialLikes={w._count?.likes || 0}
                    initialLiked={Array.isArray(w.likes) && w.likes.length > 0}
                    initialComments={w._count?.comments || 0}
                  />
                </div>
              </div>
            </div>
            );
          })}
        </div>
      ) : (
        <div className="box" style={{ textAlign: "center" }}>
          <p className="hint" style={{ margin: 0 }}>
            {isMe ? "لم تنشر أي عمل بعد — أضف أول عمل لك من صفحة تعديل البروفايل!" : "لم ينشر هذا العضو أعمالًا بعد."}
          </p>
        </div>
      )}
    </div>
  );
}

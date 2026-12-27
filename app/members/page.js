import Link from "next/link";
import { db } from "@/lib/db";
import { getUser, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks, activePaidKeys, isFrameAllowed } from "@/lib/perks.mjs";
import { FRAMES, BANNER_DECOS, PAID_BANNER_FX_KEYS } from "@/lib/themes";
import { parseSocialLinks } from "@/lib/social.mjs";
import WorkActions from "@/components/WorkActions";
import AvatarFrame from "@/components/AvatarFrame";
import BannerOverlay from "@/components/BannerOverlay";
import BannerOuterOverlay from "@/components/BannerOuterOverlay";
import BannerFxOverlay from "@/components/BannerFxOverlay";
import { workMediaBadge } from "@/lib/works.mjs";
import { avatarGlowClass, moodInfo, nameClasses, parseProfileMeta } from "@/lib/profile-meta.mjs";

export const dynamic = "force-dynamic";
const KINDS = ["تصميم", "رسم", "مونتاج", "دوبلاج", "كتابة", "ترجمة", "موسيقى", "أخرى"];

export default async function MembersPage({ searchParams }) {
  const me = await getUser();
  const tab = searchParams?.tab === "works" ? "works" : "members";
  const kind = KINDS.includes(searchParams?.kind) ? searchParams.kind : "";
  const q = String(searchParams?.q || "").trim().toLowerCase();

  const [allUsers, allWorks] = await Promise.all([
    db.user.findMany({
      where: { banned: false },
      orderBy: { createdAt: "desc" },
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
        role: true,
        tier: true,
        premiumUntil: true,
        decorations: { select: { frameKey: true, expiresAt: true } },
        _count: { select: { works: true, comments: true } },
      },
    }),
    db.work
      .findMany({
        where: { hidden: false, ...(kind ? { kind } : {}) },
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              photo: true,
              role: true,
              adminTitle: true,
              tier: true,
              premiumUntil: true,
            },
          },
          _count: { select: { likes: true, comments: true } },
          ...(me ? { likes: { where: { userId: me.id }, select: { userId: true } } } : {}),
        },
      })
      .catch(() => []),
  ]);

  const users = q
    ? allUsers.filter(
        (u) =>
          (u.name || "").toLowerCase().includes(q) ||
          (u.bio || "").toLowerCase().includes(q) ||
          (u.adminTitle || "").toLowerCase().includes(q)
      )
    : allUsers;

  const works = q
    ? allWorks.filter(
        (w) =>
          (w.title || "").toLowerCase().includes(q) ||
          (w.description || "").toLowerCase().includes(q) ||
          (w.user?.name || "").toLowerCase().includes(q)
      )
    : allWorks;

  return (
    <>
      <div className="sec-h" style={{ marginTop: 6 }}>
        <div>
          <h2 style={{ margin: 0 }}>👥 الأعضاء والمبدعون</h2>
          <span className="hint">تصفح بروفايلات جميع أعضاء Scarf وشاهد أعمالهم وتفاعل بالإعجاب والتعليقات.</span>
        </div>
        {me ? (
          <Link href="/profile" className="btn c s">+ أضف عملك في بروفايلك</Link>
        ) : (
          <Link href="/login" className="btn p s">سجّل وشارك إبداعك</Link>
        )}
      </div>

      <form className="row" method="GET" action="/members">
        <input type="hidden" name="tab" value={tab} />
        <input name="q" placeholder="🔍 ابحث عن عضو أو عمل…" defaultValue={searchParams?.q || ""} style={{ flex: 1, minWidth: 180 }} />
        <button className="btn c s">بحث</button>
      </form>

      <div className="row">
        <Link href="/members?tab=members" className={"btn s " + (tab === "members" ? "c" : "g")}>
          👥 الأعضاء ({allUsers.length})
        </Link>
        <Link href="/members?tab=works" className={"btn s " + (tab === "works" ? "p" : "g")}>
          🎨 أعمال الأعضاء ({allWorks.length})
        </Link>
      </div>

      {tab === "members" && (
        <div className="dl-grid">
          {users.map((u) => {
            const info = permissionsFor(u);
            const tier = tierOf(u);
            const perks = profilePerks(u, tier);
            const ownedPaid = activePaidKeys(u.decorations || []);
            const ownedBanners = (u.decorations || [])
              .filter((r) => typeof r.frameKey === "string" && r.frameKey.startsWith("banner:") && (!r.expiresAt || new Date(r.expiresAt).getTime() > Date.now()))
              .map((r) => r.frameKey.slice(7));
            const bMeta = u.bannerDeco ? BANNER_DECOS[u.bannerDeco] : null;
            const displayBannerDeco =
              !bMeta || info.isAdmin || (!bMeta.ownerOnly && (!bMeta.paid || ownedBanners.includes(u.bannerDeco)))
                ? u.bannerDeco || ""
                : "";
            const displayFrameKey = isFrameAllowed(u.frameStyle, u, tier, ownedPaid) ? u.frameStyle : "default";
            const frame = FRAMES[displayFrameKey] || FRAMES.default;
            const socials = parseSocialLinks(u.social);
            const uRawMeta = parseProfileMeta(u.profileMeta);
            const ownedBfx = (u.decorations || [])
              .filter((r) => typeof r.frameKey === "string" && r.frameKey.startsWith("bfx:") && (!r.expiresAt || new Date(r.expiresAt).getTime() > Date.now()))
              .map((r) => r.frameKey.slice(4));
            const uMeta =
              uRawMeta.bannerFx && PAID_BANNER_FX_KEYS.includes(uRawMeta.bannerFx) && !info.isAdmin && !ownedBfx.includes(uRawMeta.bannerFx)
                ? { ...uRawMeta, bannerFx: "none" }
                : uRawMeta;
            const uMood = moodInfo(uMeta.mood);
            const uNameCls = nameClasses(uMeta);
            const uGlowCls = avatarGlowClass(uMeta.avatarGlow);
            return (
              <div
                key={u.id}
                className="dl-card"
                style={{
                  padding: 0,
                  overflow: uMeta.bannerOuter && uMeta.bannerOuter !== "none" ? "visible" : "hidden",
                  marginTop: uMeta.bannerOuter && uMeta.bannerOuter !== "none" ? 22 : 0,
                  borderColor: uMeta.accentColor ? `${uMeta.accentColor}88` : undefined,
                }}
              >
                <Link href={`/u/${u.id}`} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  <div className="prof-banner-wrap">
                    <BannerOuterOverlay outerKey={uMeta.bannerOuter} compact />
                    <div
                      className="prof-banner-inner"
                      style={{
                        height: 82,
                        position: "relative",
                        overflow: "hidden",
                        background: u.banner
                          ? `url(${u.banner}) center/cover no-repeat`
                          : info.isAdmin
                          ? "linear-gradient(125deg,color-mix(in srgb,var(--cyan) 32%,transparent),color-mix(in srgb,var(--pink) 30%,transparent))"
                          : "linear-gradient(125deg,var(--card),var(--bg))",
                        borderBottom: "1px solid var(--line)",
                      }}
                    >
                      <BannerOverlay decoKey={displayBannerDeco} />
                      <BannerFxOverlay fx={uMeta.bannerFx} accent={uMeta.accentColor} />
                    </div>
                  </div>
                  <div style={{ padding: "0 14px 8px", display: "flex", flexDirection: "column", gap: 6, flex: 1, position: "relative", zIndex: 2 }}>
                    <div className={"ag-wrap " + uGlowCls} style={{ marginTop: -31, alignSelf: "flex-start" }}>
                      <AvatarFrame src={u.photo} name={u.name} frameKey={displayFrameKey} size={62} />
                    </div>
                    <div className="row" style={{ margin: 0, gap: 6 }}>
                      <b style={{ fontSize: 16 }} className={uNameCls}>{u.name} {tier || info.isAdmin ? "👑" : ""}</b>
                      <span className={"tag" + (info.isAdmin ? " gold" : info.canPanel ? " ok" : tier > 0 ? " gold" : "")} style={{ fontSize: 11 }}>
                        {(perks.canCustomTitle && u.adminTitle) || perks.rankLabel}
                      </span>
                      {uMood && (
                        <span className="tag" style={{ borderColor: uMood.color, color: uMood.color, fontSize: 10 }}>
                          {uMood.icon} {uMood.label}
                        </span>
                      )}
                    </div>
                    {u.statusText && <span className="hint" style={{ color: "var(--cyan)", fontSize: 12 }}>● {u.statusText}</span>}
                    {u.bio && <p className="hint" style={{ margin: 0, fontSize: 12 }}>{u.bio.slice(0, 90)}{u.bio.length > 90 ? "…" : ""}</p>}
                  </div>
                </Link>
                <div style={{ padding: "0 14px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
                  {socials.length > 0 && (
                    <div className="row" style={{ margin: 0, gap: 6 }}>
                      {socials.map((s) => (
                        <a
                          key={s.key}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="chip"
                          style={{ borderColor: s.color, color: "#fff", fontSize: 11, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <span>{s.icon}</span> <span>{s.label}</span>
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="row" style={{ margin: 0, gap: 8 }}>
                    <span className="chip" style={{ fontSize: 11 }}>🎨 {u._count.works} عمل</span>
                    <span className="chip" style={{ fontSize: 11 }}>💬 {u._count.comments} تعليق</span>
                  </div>
                </div>
              </div>
            );
          })}
          {!users.length && <p className="hint">لا يوجد أعضاء مطابقون للبحث.</p>}
        </div>
      )}

      {tab === "works" && (
        <>
          <div className="chips">
            <Link href="/members?tab=works" className={"btn s " + (!kind ? "c" : "g")}>الكل</Link>
            {KINDS.map((k) => (
              <Link key={k} href={`/members?tab=works&kind=${encodeURIComponent(k)}`} className={"btn s " + (kind === k ? "c" : "g")}>
                {k}
              </Link>
            ))}
          </div>
          <div className="dl-grid">
            {works.map((w) => {
              const badge = workMediaBadge(w);
              return (
              <div key={w.id} className="dl-card" style={{ padding: 0, overflow: "hidden" }}>
                <Link href={`/work/${w.id}`} style={{ display: "block", position: "relative" }}>
                  {w.image ? (
                    <img src={w.image} alt={w.title} style={{ width: "100%", height: 185, objectFit: "cover", display: "block" }} />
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
                    <b style={{ fontSize: 16 }}>{w.title}</b>
                  </Link>
                  {w.description && <p className="hint" style={{ margin: 0, fontSize: 12 }}>{w.description}</p>}
                  <Link href={`/u/${w.user.id}`} className="row" style={{ margin: "auto 0 0", paddingTop: 8, borderTop: "1px solid var(--line)" }}>
                    <span className="av" style={{ width: 28, height: 28, fontSize: 12, marginInlineStart: 0 }}>
                      {w.user.photo ? <img src={w.user.photo} alt="" /> : (w.user.name || "S")[0].toUpperCase()}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{w.user.name}</span>
                  </Link>
                  <WorkActions
                    workId={w.id}
                    initialLikes={w._count?.likes || 0}
                    initialLiked={Array.isArray(w.likes) && w.likes.length > 0}
                    initialComments={w._count?.comments || 0}
                  />
                </div>
              </div>
              );
            })}
            {!works.length && <p className="hint">لا توجد أعمال منشورة بعد — كن أول من يشارك عمله!</p>}
          </div>
        </>
      )}
    </>
  );
}

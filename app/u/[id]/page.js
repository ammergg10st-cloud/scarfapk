import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser, isAdmin, can, tierOf } from "@/lib/auth";
import { permissionsFor } from "@/lib/roles.mjs";
import { profilePerks } from "@/lib/perks.mjs";
import { FRAMES, THEMES } from "@/lib/themes";
import WorkActions from "@/components/WorkActions";

export const dynamic = "force-dynamic";

function parseSocial(raw) {
  try {
    const j = JSON.parse(raw || "{}");
    return [
      ["YouTube", "▶", j.youtube],
      ["Discord", "💬", j.discord],
      ["Instagram", "📷", j.instagram],
      ["Telegram", "✈", j.telegram],
    ].filter(([, , url]) => typeof url === "string" && /^https?:\/\//i.test(url.trim()));
  } catch {
    return [];
  }
}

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
  const frameObj = FRAMES[user.frameStyle] || FRAMES.default;
  const themeObj = THEMES[user.theme] || THEMES.default;
  const socials = parseSocial(user.social);

  const works = await db.work
    .findMany({
      where: { userId: user.id, ...(isMe || canMod ? {} : { hidden: false }) },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { likes: true, comments: true } },
        ...(me ? { likes: { where: { userId: me.id }, select: { userId: true } } } : {}),
      },
    })
    .catch(() => []);

  return (
    <div style={{ maxWidth: 920, margin: "10px auto" }}>
      <div className="row" style={{ marginTop: 0 }}>
        <Link href="/members" className="btn g s">← الأعضاء والمبدعون</Link>
        {isMe && <Link href="/profile" className="btn c s">✏ تعديل بروفايلي وإضافة عمل</Link>}
        {!isMe && isAdmin(me) && <Link href="/admin?tab=users" className="btn g s">⚙ إدارة العضو</Link>}
      </div>

      {/* Hero Profile Banner */}
      <div className="box" style={{ padding: 0, overflow: "hidden", ...(themeObj?.vars || {}) }}>
        <div
          style={{
            height: 200,
            background: user.banner
              ? `url(${user.banner}) center/cover no-repeat`
              : "linear-gradient(125deg,color-mix(in srgb,var(--cyan) 32%,transparent),color-mix(in srgb,var(--accent2) 45%,transparent),color-mix(in srgb,var(--pink) 30%,transparent))",
            borderBottom: "1px solid var(--line)",
          }}
        />
        <div style={{ padding: "0 20px 20px", marginTop: -50, position: "relative", zIndex: 2 }}>
          <div className="row" style={{ alignItems: "flex-end", gap: 14 }}>
            <div className="pav" style={{ width: 102, height: 102, border: frameObj.style, boxShadow: frameObj.shadow }}>
              {user.photo ? <img src={user.photo} alt={user.name} /> : (user.name || "S")[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 180, paddingBottom: 4 }}>
              <div className="row" style={{ margin: 0, gap: 8 }}>
                <h1 style={{ margin: 0, fontSize: 24 }}>{user.name} {tier || info.isAdmin ? "👑" : ""}</h1>
                <span className={"tag" + (info.isAdmin ? " gold" : info.canPanel ? " ok" : tier > 0 ? " gold" : "")}>
                  {(perks.canCustomTitle && user.adminTitle) || perks.rankLabel}
                </span>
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

          {user.bio ? (
            <p style={{ margin: "14px 0 0", lineHeight: 1.7 }}>{user.bio}</p>
          ) : (
            <p className="hint" style={{ margin: "12px 0 0" }}>لم يكتب هذا العضو نبذة بعد.</p>
          )}

          {socials.length > 0 && (
            <div className="row" style={{ marginTop: 12 }}>
              {socials.map(([label, ic, url]) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="btn g s">
                  {ic} {label}
                </a>
              ))}
            </div>
          )}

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
                  👑 {tier === 3 ? "Premium Max" : tier === 2 ? "Premium Plus" : tier === 1 ? "Premium Lite" : "مجانية"}
                  {user.premiumUntil ? ` • حتى ${new Date(user.premiumUntil).toLocaleDateString("ar-EG")}` : ""}
                </span>
                <span className="chip" style={{ direction: "ltr", fontSize: 11 }}>ID: {user.id}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Member Showcase Works */}
      <div className="sec-h">
        <h2>🎨 أعمال {user.name} ({works.length})</h2>
        {isMe && <Link href="/profile" className="btn p s">+ أضف عملًا جديدًا</Link>}
      </div>

      {works.length > 0 ? (
        <div className="dl-grid" style={{ marginTop: 0 }}>
          {works.map((w) => (
            <div key={w.id} className="dl-card" style={{ padding: 0, overflow: "hidden" }}>
              <Link href={`/work/${w.id}`} style={{ display: "block" }}>
                {w.image ? (
                  <img src={w.image} alt={w.title} style={{ width: "100%", height: 190, objectFit: "cover", display: "block" }} />
                ) : (
                  <div style={{ height: 130, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, background: "linear-gradient(135deg,color-mix(in srgb,var(--accent2) 30%,var(--card)),var(--bg))" }}>
                    🎨
                  </div>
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
          ))}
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

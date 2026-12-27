"use client";
import Link from "next/link";
import { useState } from "react";
import { THEMES, FRAMES, BANNER_DECOS } from "@/lib/themes";
import { compressImage } from "@/lib/image";
import { SOCIAL_ITEMS, parseSocialLinks, parseSocialMap } from "@/lib/social.mjs";
import {
  ACCENT_PRESETS,
  AVATAR_GLOWS,
  BANNER_FX,
  MOOD_OPTIONS,
  NAME_EFFECTS,
  NAME_FONTS,
  avatarGlowClass,
  moodInfo,
  nameClasses,
  parseProfileMeta,
  parseTopCharsList,
} from "@/lib/profile-meta.mjs";
import WorksManager from "./WorksManager";
import AvatarFrame from "./AvatarFrame";
import AvatarDecorationPicker from "./AvatarDecorationPicker";
import BannerDecorationPicker from "./BannerDecorationPicker";
import BannerOverlay from "./BannerOverlay";
import BannerOuterOverlay from "./BannerOuterOverlay";
import BannerFxOverlay from "./BannerFxOverlay";
import ProfileStylePicker from "./ProfileStylePicker";
import { useConfirm } from "./ConfirmProvider";

export default function ProfileForm({
  user,
  tier,
  roleInfo,
  perks,
  stats,
  activeDecorations = [],
  takenUnique = {},
  profileMeta = {},
  levelInfo = null,
  badges = [],
  animeOptions = [],
  trackOptions = [],
  payNumber = "01556582484",
  initialWorks = [],
}) {
  const { confirm: askConfirm } = useConfirm();
  const isStaff = !!roleInfo?.canPanel || !!roleInfo?.isAdmin;
  const isSuper = !!roleInfo?.isAdmin;
  const p = perks || {
    rankLabel: roleInfo?.label || "عضو",
    canBanner: false,
    canCustomTitle: false,
    statusMax: 40,
    frames: ["default"],
    themes: ["default"],
    socialKeys: [],
    bioMax: 140,
  };

  // Preserve paid / gifted frames from activeDecorations so reloading /profile never resets them to "default"!
  const ownedDecoKeys = new Set(
    (activeDecorations || [])
      .filter((d) => d?.frameKey && !d.frameKey.startsWith("banner:"))
      .map((d) => d.frameKey)
  );
  const initialFrameKey =
    isSuper || p.frames.includes(user.frameStyle) || ownedDecoKeys.has(user.frameStyle)
      ? user.frameStyle || "default"
      : "default";

  const [f, setF] = useState({
    name: user.name,
    bio: user.bio,
    photo: user.photo,
    banner: user.banner || "",
    bannerDeco: user.bannerDeco || "",
    adminTitle: user.adminTitle || "",
    statusText: user.statusText || "",
    frameStyle: initialFrameKey,
    theme: p.themes.includes(user.theme) ? user.theme : "default",
    emailAlerts: user.emailAlerts !== false,
  });
  const [soc, setSoc] = useState(() => parseSocialMap(user.social));
  const [pm, setPm] = useState(() => parseProfileMeta(profileMeta));
  const [msg, setMsg] = useState("");
  const [isErr, setIsErr] = useState(false);
  const [busyImg, setBusyImg] = useState("");
  const [decoOpen, setDecoOpen] = useState(false);
  const [bannerDecoOpen, setBannerDecoOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [styleTab, setStyleTab] = useState("effects");

  function openStyle(tabName = "effects") {
    setStyleTab(tabName);
    setStyleOpen(true);
  }

  const say = (t, err = false) => {
    setMsg(t);
    setIsErr(err);
  };

  async function onPickBanner(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusyImg("banner");
    say("جاري تجهيز الغلاف…");
    try {
      const dataUrl = await compressImage(file, { maxW: 960, maxH: 300, maxBytes: 420000, crop: true });
      setF((cur) => ({ ...cur, banner: dataUrl }));
      say("✅ تم تجهيز الغلاف! اضغط «حفظ كل التغييرات» لتثبيته.");
    } catch (err) {
      say(err.message || "تعذر تحميل الغلاف من الهاتف", true);
    }
    setBusyImg("");
  }

  async function onPickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusyImg("photo");
    say("جاري تجهيز الصورة…");
    try {
      const dataUrl = await compressImage(file, { maxW: 240, maxH: 240, maxBytes: 180000, crop: true });
      setF((cur) => ({ ...cur, photo: dataUrl }));
      say("✅ تم تجهيز الصورة! اضغط «حفظ كل التغييرات» لتثبيتها.");
    } catch (err) {
      say(err.message || "تعذر تحميل الصورة من الهاتف", true);
    }
    setBusyImg("");
  }

  async function save() {
    const payload = { ...f, social: JSON.stringify(soc), profileMeta: pm };
    const r = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await r.json().catch(() => ({}));
    say(r.ok ? "✅ تم حفظ البروفايل بنجاح!" : j.error || "تعذر الحفظ", !r.ok);
    if (r.ok) setTimeout(() => location.reload(), 650);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  }

  const frameObj = FRAMES[f.frameStyle] || FRAMES.default;
  const previewSocials = parseSocialLinks(soc);
  const allowedSocials = SOCIAL_ITEMS.filter((item) => p.socialKeys.includes(item.key));

  return (
    <div style={{ maxWidth: 860, margin: "10px auto" }}>
      {/* Live Profile Preview Header */}
      <div
        className="box prof-card-shell"
        style={{
          padding: 0,
          overflow: "visible",
          marginTop: pm.bannerOuter && pm.bannerOuter !== "none" ? 42 : 0,
          borderColor: pm.accentColor || undefined,
          boxShadow: pm.accentColor ? `0 0 28px ${pm.accentColor}33` : undefined,
          "--pac": pm.accentColor || "var(--cyan)",
        }}
      >
        <div className="prof-banner-wrap">
          <BannerOuterOverlay outerKey={pm.bannerOuter} />
          <div
            className="prof-banner-inner"
            style={{
              height: p.canBanner ? 180 : 112,
              background: p.canBanner && f.banner
                ? `url(${f.banner}) center/cover no-repeat`
                : isStaff
                ? "linear-gradient(125deg,color-mix(in srgb,var(--cyan) 28%,transparent),color-mix(in srgb,var(--accent2) 38%,transparent),color-mix(in srgb,var(--pink) 28%,transparent))"
                : tier >= 3
                ? "linear-gradient(125deg,#ffc83d33,#7b2cff55,#00e5ff33)"
                : "linear-gradient(125deg,var(--card),var(--bg))",
              position: "relative",
              overflow: "hidden",
              borderBottom: "1px solid var(--line)",
            }}
          >
            {p.canBanner && <BannerOverlay decoKey={f.bannerDeco} />}
            <BannerFxOverlay fx={pm.bannerFx} accent={pm.accentColor} />
            {p.canBanner && (
              <div style={{ position: "absolute", bottom: 10, insetInlineEnd: 12, zIndex: 3, display: "flex", gap: 6, flexWrap: "wrap" }}>
                <label className="btn g s file-btn" style={{ background: "#07071acc" }}>
                  {busyImg === "banner" ? "جاري التجهيز…" : "🖼 تغيير الغلاف"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    onChange={onPickBanner}
                  />
                </label>
                <button
                  type="button"
                  className="btn p s"
                  style={{ background: "linear-gradient(135deg,#7b2cffdd,#ff2e93dd)", border: "1px solid #ffffff33" }}
                  onClick={() => setBannerDecoOpen(true)}
                >
                  ✨ تحديد البانر
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="prof-head">
          <div className="prof-av-row">
            <div
              className={"prof-av ag-wrap " + avatarGlowClass(pm.avatarGlow)}
              onClick={() => setDecoOpen(true)}
              style={{ cursor: "pointer" }}
              title="اضغط لتغيير إطار وزينة الصورة"
            >
              <AvatarFrame src={f.photo} name={f.name} frameKey={f.frameStyle} size={98} />
            </div>
            <div className="prof-info">
              <div className="row" style={{ margin: 0, gap: 8 }}>
                <h2 style={{ margin: 0 }} className={nameClasses(pm)}>
                  {f.name} {tier || isSuper ? "👑" : ""}
                </h2>
                <span className={"tag" + (isSuper ? " gold" : isStaff ? " ok" : tier > 0 ? " gold" : "")}>
                  {(p.canCustomTitle && f.adminTitle) || p.rankLabel}
                </span>
                {moodInfo(pm.mood) && (
                  <span
                    className="tag"
                    style={{ borderColor: moodInfo(pm.mood).color, color: moodInfo(pm.mood).color, background: `${moodInfo(pm.mood).color}1a`, fontSize: 11 }}
                  >
                    {moodInfo(pm.mood).icon} {moodInfo(pm.mood).label}
                  </span>
                )}
              </div>
              {f.statusText && <p className="hint" style={{ margin: "2px 0 0", color: "var(--cyan)" }}>● {f.statusText}</p>}
              {pm.favQuote && <p className="hint" style={{ margin: "3px 0 0", fontStyle: "italic", color: "#e5e3fa" }}>«{pm.favQuote}»</p>}
              {parseTopCharsList(pm.topChars).length > 0 && (
                <div className="topchar-row">
                  {parseTopCharsList(pm.topChars).map((ch) => (
                    <span key={ch} className="topchar-pill">★ {ch}</span>
                  ))}
                </div>
              )}
              {f.bio && <p className="hint" style={{ margin: "4px 0 0" }}>{f.bio}</p>}
              {previewSocials.length > 0 && (
                <div className="row" style={{ marginTop: 8, marginBottom: 0, gap: 6 }}>
                  {previewSocials.map((s) => (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn g s"
                      style={{ borderColor: s.color, color: "#fff", padding: "5px 10px", fontSize: 12 }}
                    >
                      <span>{s.icon}</span> <span>{s.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <label className="btn g s file-btn">
              {busyImg === "photo" ? "جاري التجهيز…" : "📷 تغيير الصورة"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={onPickPhoto}
              />
            </label>
            <button
              type="button"
              className="btn s g"
              onClick={async () => {
                if (!f.photo) return;
                const ok = await askConfirm({
                  title: "حذف الصورة الشخصية",
                  message: "هل أنت متأكد من حذف صورتك الشخصية؟ يمكنك حفظ التغييرات بعدها أو اختيار صورة أخرى.",
                  icon: "🖼️",
                  confirmText: "حذف الصورة",
                  danger: true,
                });
                if (ok) setF((cur) => ({ ...cur, photo: "" }));
              }}
            >
              حذف الصورة
            </button>
            <button type="button" className="btn s p" onClick={() => setDecoOpen(true)}>✨ زينة وإطار الصورة</button>
            <button type="button" className="btn s c" onClick={() => openStyle("effects")}>🎨 ألوان ومظهر الاسم</button>
            <Link href={`/u/${user.id}`} className="btn c s">👁 بروفايلي العام</Link>
            <Link href="/members" className="btn g s">👥 الأعضاء والمبدعون</Link>
            <span className="hint">{user.email} • {user.emailVerified ? "✔ بريد مؤكد" : "غير مؤكد"}</span>
          </div>
        </div>
      </div>

      {msg && (
        <div className="box" style={{ borderColor: isErr ? "#ff5c7a" : "var(--cyan)", color: isErr ? "#ff9eb0" : "#9df5ff" }}>
          {msg}
        </div>
      )}

      {/* Level & XP + Earned Badges Card */}
      {levelInfo && (
        <div className="box xp-card" style={{ borderColor: `${levelInfo.color}66` }}>
          <div className="xp-head">
            <div className="row" style={{ margin: 0, gap: 8 }}>
              <span className="xp-lvl" style={{ background: levelInfo.color }}>LVL {levelInfo.level}</span>
              <div>
                <b style={{ fontSize: 15, color: levelInfo.color }}>{levelInfo.title}</b>
                <div className="hint" style={{ fontSize: 11.5 }}>
                  إجمالي الخبرة: {levelInfo.xp} XP • تبقّى {levelInfo.nextXp - levelInfo.currentXp} XP للمستوى التالي
                </div>
              </div>
            </div>
            <span className="tag" style={{ borderColor: levelInfo.color, color: levelInfo.color, fontSize: 11 }}>
              {levelInfo.pct}%
            </span>
          </div>
          <div className="xp-bar">
            <div style={{ width: `${levelInfo.pct}%`, background: `linear-gradient(90deg,${levelInfo.color},var(--pink))` }} />
          </div>
          {badges.length > 0 && (
            <div className="badges-row" style={{ marginTop: 10 }}>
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
          )}
        </div>
      )}

      {/* Account Details Summary Card */}
      <div className="box">
        <h3 style={{ margin: "0 0 10px" }}>📋 بيانات الحساب</h3>
        <div className="feat" style={{ marginTop: 0 }}>
          <div><b style={{ fontSize: 13, color: "var(--cyan)" }}>{user.name}</b><span>الاسم</span></div>
          <div><b style={{ fontSize: 12, direction: "ltr", wordBreak: "break-all" }}>{user.email}</b><span>البريد الإلكتروني ({user.emailVerified ? "✔ مؤكد" : "غير مؤكد"})</span></div>
          <div><b style={{ fontSize: 13, color: "var(--org)" }}>{p.rankLabel}</b><span>الرتبة / الصلاحية</span></div>
          <div><b style={{ fontSize: 13, color: "var(--pink)" }}>{tier === 4 ? "Premium Annual VIP 💎" : tier === 3 ? "Premium Max" : tier === 2 ? "Premium Plus" : tier === 1 ? "Premium Lite" : "مجانية"}</b><span>الباقة{user.premiumUntil ? ` • حتى ${new Date(user.premiumUntil).toLocaleDateString("ar-EG")}` : ""}</span></div>
          <div><b style={{ fontSize: 13 }}>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("ar-EG") : "—"}</b><span>تاريخ الانضمام</span></div>
          <div><b style={{ fontSize: 11, direction: "ltr", wordBreak: "break-all" }}>{user.id}</b><span>معرّف الحساب (ID)</span></div>
        </div>
      </div>

      {/* Member's own Works & Showcase Manager (for EVERYONE!) */}
      <WorksManager userId={user.id} initialWorks={initialWorks} />

      {/* Role/Tier Graduated Perks Summary */}
      <div className="box" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <b style={{ fontSize: 13 }}>⭐ مميزات رتبتك ({p.rankLabel}):</b>
        <span className="chip">نبذة: {p.bioMax} حرف</span>
        <span className="chip">حالة: {p.statusMax} حرف</span>
        <span className="chip">إطارات: {p.frames.length}/{Object.keys(FRAMES).length}</span>
        <span className="chip">ثيمات: {p.themes.length}/{Object.keys(THEMES).length}</span>
        {p.socialKeys.length > 0 && <span className="chip">روابط تواصل: {p.socialKeys.length}/4</span>}
        {p.canBanner && <span className="tag ok">غلاف خاص</span>}
        {p.canCustomTitle && <span className="tag gold">لقب مخصّص</span>}
        <span className="tag">نشر الأعمال للجميع ✔</span>
      </div>

      {/* Staff Quick Control Dashboard (filtered by role permissions) */}
      {isStaff && stats && (
        <div className="box" style={{ borderColor: "var(--cyan)" }}>
          <h3 style={{ margin: "0 0 10px" }}>⚡ أدوات {p.rankLabel} السريعة</h3>
          <div className="feat" style={{ marginTop: 0 }}>
            <div><b style={{ fontSize: 20, color: "var(--cyan)" }}>{stats.anime}</b><span>أنمي</span></div>
            <div><b style={{ fontSize: 20, color: "var(--pink)" }}>{stats.episodes}</b><span>حلقة</span></div>
            <div><b style={{ fontSize: 20, color: "var(--org)" }}>{stats.manga}</b><span>مانجا</span></div>
            {(isSuper || roleInfo?.perms?.includes("users:view")) && (
              <div><b style={{ fontSize: 20, color: "#9df5ff" }}>{stats.users}</b><span>عضو</span></div>
            )}
            {isSuper && (
              <div><b style={{ fontSize: 20, color: stats.pendingPay ? "#ff5c7a" : "#9df5ff" }}>{stats.pendingPay}</b><span>طلبات دفع</span></div>
            )}
          </div>
          <div className="row">
            {(isSuper || roleInfo?.perms?.includes("anime:create")) && <Link href="/admin?tab=anime" className="btn c s">➕ إضافة أنمي</Link>}
            {(isSuper || roleInfo?.perms?.includes("episodes:upload")) && <Link href="/admin?tab=ep" className="btn p s">📤 رفع حلقة</Link>}
            {(isSuper || roleInfo?.perms?.includes("manga:manage")) && <Link href="/admin?tab=manga" className="btn g s">📚 إدارة المانجا</Link>}
            {(isSuper || roleInfo?.perms?.includes("music:manage")) && <Link href="/admin?tab=music" className="btn g s">🎵 الموسيقى</Link>}
            {(isSuper || roleInfo?.perms?.includes("news:manage")) && <Link href="/admin?tab=news" className="btn g s">📣 الأخبار</Link>}
            {isSuper && <Link href="/admin?tab=events" className="btn g s">🏆 المسابقات والأحداث</Link>}
            {isSuper && <Link href="/admin?tab=ads" className="btn g s">💰 الإعلانات</Link>}
            {(isSuper || roleInfo?.perms?.includes("users:view")) && <Link href="/admin?tab=users" className="btn g s">👥 المستخدمون</Link>}
            {isSuper && <Link href="/admin?tab=pay" className="btn g s">💳 الدفع</Link>}
          </div>
        </div>
      )}

      {/* Profile Settings Form */}
      <div className="box">
        <h3 style={{ margin: "0 0 10px" }}>✏ تعديل بيانات الحساب</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10 }}>
          <div>
            <label className="hint">الاسم</label>
            <input style={{ width: "100%", marginTop: 4 }} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <label className="hint">الحالة الحالية ({(f.statusText || "").length}/{p.statusMax})</label>
            <input style={{ width: "100%", marginTop: 4 }} maxLength={p.statusMax} placeholder="اكتب حالتك الحالية…" value={f.statusText} onChange={(e) => setF({ ...f, statusText: e.target.value })} />
          </div>
          {p.canCustomTitle && (
            <div>
              <label className="hint">لقب / شارة مخصّصة</label>
              <input style={{ width: "100%", marginTop: 4 }} placeholder="مثال: المؤسس • Founder" value={f.adminTitle} onChange={(e) => setF({ ...f, adminTitle: e.target.value })} />
            </div>
          )}
          <div>
            <label className="hint">إطار وزينة الصورة الشخصية</label>
            <button
              type="button"
              className="btn g s"
              style={{ width: "100%", marginTop: 4, justifyContent: "space-between", padding: "8px 12px" }}
              onClick={() => setDecoOpen(true)}
            >
              <span>{FRAMES[f.frameStyle]?.n || "افتراضي"}</span>
              <span style={{ color: "var(--cyan)" }}>✨ تغيير الشكل</span>
            </button>
          </div>
        </div>

        {p.canBanner && (
          <div style={{ marginTop: 10 }}>
            <label className="hint">أو ضع رابط صورة للغلاف (<span dir="ltr">https://...</span>)</label>
            <input
              dir="ltr"
              style={{ width: "100%", marginTop: 4, textAlign: "left" }}
              placeholder="https://example.com/banner.jpg"
              value={f.banner.startsWith("data:") ? "" : f.banner}
              onChange={(e) => setF({ ...f, banner: e.target.value })}
            />
          </div>
        )}

        <div className="row" style={{ justifyContent: "space-between", margin: "10px 0 0" }}>
          <label className="hint">نبذة عنك</label>
          <span className="hint">{(f.bio || "").length}/{p.bioMax}</span>
        </div>
        <textarea style={{ width: "100%", margin: "4px 0 10px" }} rows={3} maxLength={p.bioMax} placeholder="اكتب نبذة قصيرة عنك…" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />

        {/* Creative Profile Customization (Name Effect, Mood, Fav Anime, Anthem, Quote, Pinned Work) */}
        <div className="prof-custom-box">
          <div className="row" style={{ margin: "0 0 10px", justifyContent: "space-between", alignItems: "center" }}>
            <h4 style={{ margin: 0, color: "var(--cyan)" }}>✨ تخصيص البروفايل الإبداعي</h4>
            <button type="button" className="btn c s" onClick={() => openStyle("effects")}>
              👁 معاينة الكل بصريًا
            </button>
          </div>

          <div className="pst-summary-grid">
            <button type="button" className="pst-sum-card" onClick={() => openStyle("effects")}>
              <span className="pst-sum-lbl">🎨 لون وتأثير الاسم ({NAME_EFFECTS.length})</span>
              <span className={"pst-sum-name " + nameClasses(pm)}>{f.name || "Scarf Member"}</span>
              <span className="pst-sum-cta">
                {NAME_EFFECTS.find((n) => n.key === pm.nameEffect)?.label || "افتراضي"} • اضغط للاختيار ›
              </span>
            </button>

            <button type="button" className="pst-sum-card" onClick={() => openStyle("fonts")}>
              <span className="pst-sum-lbl">✍️ ستايل خط الاسم ({NAME_FONTS.length})</span>
              <span className={"pst-sum-name " + nameClasses(pm)}>{f.name || "Scarf Member"}</span>
              <span className="pst-sum-cta">
                {NAME_FONTS.find((n) => n.key === pm.nameFont)?.label || "عادي"} • اضغط للاختيار ›
              </span>
            </button>

            <button type="button" className="pst-sum-card" onClick={() => openStyle("glows")}>
              <span className="pst-sum-lbl">💫 هالة وحركة الصورة ({AVATAR_GLOWS.length})</span>
              <div className="pst-sum-av-stage">
                <div className={"ag-wrap " + avatarGlowClass(pm.avatarGlow)}>
                  <AvatarFrame src={f.photo} name={f.name} frameKey={f.frameStyle} size={46} />
                </div>
              </div>
              <span className="pst-sum-cta">
                {AVATAR_GLOWS.find((g) => g.key === pm.avatarGlow)?.label || "بدون هالة"} • اضغط للاختيار ›
              </span>
            </button>

            <button type="button" className="pst-sum-card" onClick={() => openStyle("banner")}>
              <span className="pst-sum-lbl">🎬 حركة فوق البانر ({BANNER_FX.length})</span>
              <div
                className="pst-sum-banner"
                style={{
                  background: f.banner
                    ? `url(${f.banner}) center/cover no-repeat`
                    : "linear-gradient(125deg,#253674,#7b2cff,#d94688)",
                }}
              >
                <BannerOverlay decoKey={f.bannerDeco} />
                <BannerFxOverlay fx={pm.bannerFx} accent={pm.accentColor} />
              </div>
              <span className="pst-sum-cta">
                {BANNER_FX.find((b) => b.key === pm.bannerFx)?.label || "بدون حركة"} • اضغط للاختيار ›
              </span>
            </button>
          </div>

          <div className="row" style={{ margin: "12px 0 8px", justifyContent: "space-between", alignItems: "center" }}>
            <label className="hint" style={{ margin: 0 }}>🌈 لون توهّج بطاقة البروفايل:</label>
            <button type="button" className="btn g s" style={{ fontSize: 11, padding: "4px 10px" }} onClick={() => openStyle("accent")}>
              عرض بصري للإضاءة
            </button>
          </div>
          <div className="swatch-row" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className={"btn g s" + (!pm.accentColor ? " on" : "")}
              style={{ fontSize: 11, padding: "4px 10px" }}
              onClick={() => setPm({ ...pm, accentColor: "" })}
            >
              تلقائي
            </button>
            {ACCENT_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={hex}
                title={hex}
                className={"swatch-dot" + (pm.accentColor === hex ? " on" : "")}
                style={{ background: hex, "--sw": hex }}
                onClick={() => setPm({ ...pm, accentColor: hex })}
              />
            ))}
            <input
              type="color"
              aria-label="اختيار لون مخصص"
              title="اختيار أي لون مخصص"
              value={pm.accentColor || "#00e5ff"}
              onChange={(e) => setPm({ ...pm, accentColor: e.target.value })}
              style={{ width: 34, height: 28, padding: 0, border: 0, background: "none", cursor: "pointer" }}
            />
          </div>

          <label className="hint" style={{ display: "block", marginBottom: 6 }}>🎭 الحالة المزاجية السريعة:</label>
          <div className="row" style={{ margin: "0 0 12px", gap: 6 }}>
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.key || "none"}
                type="button"
                className={"btn s " + (pm.mood === m.key ? "p" : "g")}
                style={pm.mood === m.key && m.key ? { borderColor: m.color, background: `${m.color}33` } : undefined}
                onClick={() => setPm({ ...pm, mood: m.key })}
              >
                {m.icon} {m.label}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, marginBottom: 10 }}>
            <div>
              <label className="hint">📺 أنميي المفضّل #1</label>
              <select
                style={{ width: "100%", marginTop: 4 }}
                value={pm.favAnimeId}
                onChange={(e) => setPm({ ...pm, favAnimeId: e.target.value })}
              >
                <option value="">— بدون اختيار —</option>
                {animeOptions.map((a) => (
                  <option key={a.id} value={a.id}>{a.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="hint">🎵 أغنية البروفايل المفضّلة</label>
              <select
                style={{ width: "100%", marginTop: 4 }}
                value={pm.favTrackId}
                onChange={(e) => setPm({ ...pm, favTrackId: e.target.value })}
              >
                <option value="">— بدون اختيار —</option>
                {trackOptions.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.title}{tr.artist ? ` — ${tr.artist}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="hint">📌 عمل مثبّت في أعلى بروفايلي</label>
              <select
                style={{ width: "100%", marginTop: 4 }}
                value={pm.pinnedWorkId}
                onChange={(e) => setPm({ ...pm, pinnedWorkId: e.target.value })}
              >
                <option value="">— بدون تثبيت —</option>
                {initialWorks.map((w) => (
                  <option key={w.id} value={w.id}>{w.title} ({w.kind})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
              <label className="hint">❝ اقتباس الأنمي المفضّل لديك</label>
              <span className="hint" style={{ fontSize: 11 }}>{(pm.favQuote || "").length}/180</span>
            </div>
            <input
              style={{ width: "100%", marginTop: 4 }}
              maxLength={180}
              placeholder="مثال: لو لم تخاطر، لن تصنع أبدًا مستقبلك!"
              value={pm.favQuote}
              onChange={(e) => setPm({ ...pm, favQuote: e.target.value })}
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <label className="hint">★ أفضل 3 شخصيات أنمي عندك (افصل بفاصلة)</label>
            <input
              style={{ width: "100%", marginTop: 4 }}
              maxLength={100}
              placeholder="مثال: توجي، جوتارو، غوجو"
              value={pm.topChars || ""}
              onChange={(e) => setPm({ ...pm, topChars: e.target.value })}
            />
          </div>
        </div>

        {allowedSocials.length > 0 && (
          <>
            <h4 style={{ margin: "10px 0 4px" }}>🔗 روابط التواصل ({allowedSocials.length})</h4>
            <p className="hint" style={{ margin: "0 0 8px", fontSize: 12 }}>
              يمكنك وضع الرابط كامل أو <span dir="ltr">@username</span> فقط، وسيظهر تلقائيًا في بروفايلك وصفحة الأعضاء.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 8, marginBottom: 10 }}>
              {allowedSocials.map((item) => (
                <label key={item.key} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span className="hint" style={{ fontSize: 12, color: item.color }}>
                    {item.icon} {item.label}
                  </span>
                  <input
                    dir="ltr"
                    style={{ textAlign: "left", borderColor: soc[item.key] ? item.color : undefined }}
                    placeholder={item.placeholder}
                    value={soc[item.key] || ""}
                    onChange={(e) => setSoc({ ...soc, [item.key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </>
        )}

        <label className="row" style={{ gap: 8, margin: "10px 0", cursor: "pointer", fontSize: 14 }}>
          <input type="checkbox" checked={!!f.emailAlerts} onChange={(e) => setF({ ...f, emailAlerts: e.target.checked })} />
          <span>🔔 تلقي إشعارات على البريد الإلكتروني عند المسابقات والأحداث الكبرى</span>
        </label>

        {p.themes.length > 1 ? (
          <div style={{ margin: "12px 0 14px" }}>
            <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between" }}>
              <label className="hint" style={{ fontWeight: 700, color: "var(--tx)" }}>
                🎨 اختر ثيم وألوان الموقع ({p.themes.length} لون متاح)
              </label>
              <span className="tag ok" style={{ fontSize: 11 }}>{THEMES[f.theme]?.n || f.theme}</span>
            </div>
            <div className="theme-grid">
              {p.themes.map((k) => {
                const th = THEMES[k];
                if (!th) return null;
                const active = f.theme === k;
                const v = th.vars;
                return (
                  <button
                    key={k}
                    type="button"
                    className={"theme-card" + (active ? " on" : "")}
                    style={{
                      background: `linear-gradient(135deg, ${v["--bg"]}, ${v["--card"]})`,
                      borderColor: active ? v["--cyan"] : v["--line"],
                      boxShadow: active ? `0 0 18px ${v["--cyan"]}55` : undefined,
                    }}
                    onClick={() => {
                      setF({ ...f, theme: k });
                      for (const [vk, vv] of Object.entries(v)) {
                        document.body.style.setProperty(vk, vv);
                      }
                    }}
                  >
                    <span className="theme-dots" aria-hidden="true">
                      <i style={{ background: v["--cyan"] }} />
                      <i style={{ background: v["--pink"] }} />
                      <i style={{ background: v["--accent2"] }} />
                      <i style={{ background: v["--org"] }} />
                    </span>
                    <span className="theme-name">{th.n}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="hint">🔒 ثيمات الألوان والإطارات الإضافية تُفتح تدريجيًا مع الترقية في الرتبة أو باقات <Link href="/premium" style={{ color: "var(--cyan)" }}>Premium</Link>.</p>
        )}

        <div className="row">
          <button type="button" className="btn c" onClick={save}>💾 حفظ كل التغييرات</button>
          <button type="button" className="btn g" onClick={logout}>🚪 تسجيل الخروج</button>
        </div>
      </div>

      <AvatarDecorationPicker
        open={decoOpen}
        onClose={() => setDecoOpen(false)}
        photo={f.photo}
        name={f.name}
        currentKey={f.frameStyle}
        unlockedKeys={p.frames}
        activeDecorations={activeDecorations}
        takenUnique={takenUnique}
        isAdmin={isSuper}
        tier={tier}
        payNumber={payNumber}
        onSelect={(nextKey) => {
          setF((cur) => ({ ...cur, frameStyle: nextKey }));
          say(`✅ تم اختيار «${FRAMES[nextKey]?.n || nextKey}» — اضغط «حفظ كل التغييرات» لتثبيته!`);
        }}
      />
      <BannerDecorationPicker
        open={bannerDecoOpen}
        onClose={() => setBannerDecoOpen(false)}
        banner={f.banner}
        photo={f.photo}
        name={f.name}
        frameKey={f.frameStyle}
        currentKey={f.bannerDeco || "none"}
        currentOuter={pm.bannerOuter || "none"}
        activeDecorations={activeDecorations}
        takenUnique={takenUnique}
        isAdmin={isSuper}
        payNumber={payNumber}
        onSelect={(nextKey) => {
          setF((cur) => ({ ...cur, bannerDeco: nextKey }));
          const nm = nextKey ? BANNER_DECOS[nextKey]?.n || nextKey : "بدون زينة";
          say(`✅ تم اختيار زينة البانر «${nm}» — اضغط «حفظ كل التغييرات» لتثبيتها!`);
        }}
        onSelectOuter={(nextOuter) => {
          setPm((cur) => ({ ...cur, bannerOuter: nextOuter || "none" }));
          say("✅ تم تحديث الإطار الخارجي فوق الحواف — اضغط «حفظ كل التغييرات» لتثبيته!");
        }}
      />
      <ProfileStylePicker
        open={styleOpen}
        initialTab={styleTab}
        onClose={() => setStyleOpen(false)}
        banner={f.banner}
        bannerDeco={f.bannerDeco}
        photo={f.photo}
        name={f.name}
        frameKey={f.frameStyle}
        currentMeta={pm}
        activeDecorations={activeDecorations}
        takenUnique={takenUnique}
        isAdmin={isSuper}
        payNumber={payNumber}
        onApply={(next) => {
          setPm((cur) => ({ ...cur, ...next }));
          say("✅ تم تطبيق ستايل البروفايل في المعاينة! اضغط «حفظ كل التغييرات» لتثبيته.");
        }}
      />
    </div>
  );
}

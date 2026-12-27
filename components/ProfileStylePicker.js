"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PAID_FRAME_PRICE } from "@/lib/themes";
import {
  ACCENT_PRESETS,
  AVATAR_GLOWS,
  BANNER_FX,
  NAME_EFFECTS,
  NAME_FONTS,
  STYLE_PRESETS,
  avatarGlowClass,
  nameClasses,
  nameEffectClass,
  nameFontClass,
} from "@/lib/profile-meta.mjs";
import AvatarFrame from "./AvatarFrame";
import BannerOverlay from "./BannerOverlay";
import BannerFxOverlay from "./BannerFxOverlay";
import ReceiptUploader from "./ReceiptUploader";

const TABS = [
  { key: "banner", label: "🎬 حركة البانر", count: BANNER_FX.length },
  { key: "effects", label: "🎨 ألوان الاسم", count: NAME_EFFECTS.length },
  { key: "fonts", label: "✍️ الخطوط", count: NAME_FONTS.length },
  { key: "glows", label: "💫 الهالة", count: AVATAR_GLOWS.length },
  { key: "accent", label: "🌈 الإضاءة", count: ACCENT_PRESETS.length },
];

export default function ProfileStylePicker({
  open,
  initialTab = "effects",
  onClose,
  banner = "",
  bannerDeco = "",
  photo = "",
  name = "Scarf Member",
  frameKey = "default",
  currentMeta = {},
  activeDecorations = [],
  takenUnique = {},
  isAdmin = false,
  payNumber = "01556582484",
  onApply,
}) {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState(initialTab || "effects");
  const [buying, setBuying] = useState(false);
  const [payForm, setPayForm] = useState({ phone: "", ref: "", receipt: "" });
  const [payMsg, setPayMsg] = useState("");
  const [charityDone, setCharityDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState({
    nameEffect: currentMeta.nameEffect || "default",
    nameFont: currentMeta.nameFont || "default",
    avatarGlow: currentMeta.avatarGlow || "none",
    bannerFx: currentMeta.bannerFx || "none",
    accentColor: currentMeta.accentColor || "",
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab || "effects");
      setBuying(false);
      setPayMsg("");
      setDraft({
        nameEffect: currentMeta.nameEffect || "default",
        nameFont: currentMeta.nameFont || "default",
        avatarGlow: currentMeta.avatarGlow || "none",
        bannerFx: currentMeta.bannerFx || "none",
        accentColor: currentMeta.accentColor || "",
      });
    }
  }, [open, initialTab, currentMeta.nameEffect, currentMeta.nameFont, currentMeta.avatarGlow, currentMeta.bannerFx, currentMeta.accentColor]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const ownedBfx = new Map();
  for (const d of activeDecorations || []) {
    if (typeof d?.frameKey === "string" && d.frameKey.startsWith("bfx:")) {
      ownedBfx.set(d.frameKey.slice(4), d.expiresAt || null);
    }
  }

  const displayName = (name || "Scarf Member").trim() || "Scarf Member";
  const bannerBg = banner
    ? `url(${banner}) center/cover no-repeat`
    : "linear-gradient(125deg,#253674,#7b2cff,#d94688)";

  const activeEffect = NAME_EFFECTS.find((n) => n.key === draft.nameEffect) || NAME_EFFECTS[0];
  const activeFont = NAME_FONTS.find((f) => f.key === draft.nameFont) || NAME_FONTS[0];
  const activeGlow = AVATAR_GLOWS.find((g) => g.key === draft.avatarGlow) || AVATAR_GLOWS[0];
  const activeBfx = BANNER_FX.find((b) => b.key === draft.bannerFx) || BANNER_FX[0];

  const isPaidBfx = Boolean(activeBfx.paid);
  const isUniqueBfx = Boolean(activeBfx.unique);
  const uqState = isUniqueBfx ? takenUnique?.[`bfx:${activeBfx.key}`] || null : null;
  const takenByOther = Boolean(!isAdmin && uqState?.taken && !uqState?.byMe);
  const pendingByOther = Boolean(!isAdmin && uqState?.pending && !uqState?.pendingByMe);
  const pendingByMe = Boolean(!isAdmin && uqState?.pending && uqState?.pendingByMe);
  const blockedUnique = takenByOther || pendingByOther;
  const bfxUnlocked = !isPaidBfx || isAdmin || ownedBfx.has(activeBfx.key);
  const bfxExpiry = ownedBfx.get(activeBfx.key);

  const animeFxList = BANNER_FX.filter((b) => b.anime);
  const classicFxList = BANNER_FX.filter((b) => !b.anime);

  function apply() {
    if (!bfxUnlocked) return;
    onApply?.(draft);
    onClose?.();
  }

  function applyPreset(p) {
    setBuying(false);
    setPayMsg("");
    setDraft({
      nameEffect: p.nameEffect,
      nameFont: p.nameFont,
      avatarGlow: p.avatarGlow,
      bannerFx: p.bannerFx,
      accentColor: p.accentColor,
    });
  }

  function randomize() {
    setBuying(false);
    setPayMsg("");
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const freeFx = BANNER_FX.filter((x) => x.key !== "none" && (!x.paid || isAdmin || ownedBfx.has(x.key)));
    setDraft({
      nameEffect: pick(NAME_EFFECTS.filter((x) => x.key !== "default")).key,
      nameFont: pick(NAME_FONTS).key,
      avatarGlow: pick(AVATAR_GLOWS.filter((x) => x.key !== "none")).key,
      bannerFx: pick(freeFx).key,
      accentColor: pick(ACCENT_PRESETS),
    });
  }

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function submitBfxPurchase() {
    setPayMsg("");
    setCharityDone(false);
    const phone = payForm.phone.replace(/\D/g, "");
    if (!/^\d{11,12}$/.test(phone)) return setPayMsg("رقم الهاتف لازم يكون 11 أو 12 رقم");
    if (!payForm.ref.trim()) return setPayMsg("اكتب رقم عملية التحويل");
    const r = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "banner_fx",
        fxKey: activeBfx.key,
        phone,
        ref: payForm.ref.trim(),
        receipt: payForm.receipt || "",
      }),
    });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setCharityDone(true);
      setPayMsg("✅ تم إرسال طلب شراء مؤثر البانر! هيفتحلك دائمًا بعد تأكيد التحويل.");
      setPayForm({ phone: "", ref: "", receipt: "" });
    } else {
      setPayMsg(j.error || "تعذر إرسال الطلب");
    }
  }

  function renderBfxTile(bf) {
    const on = draft.bannerFx === bf.key;
    const locked = Boolean(bf.paid && !isAdmin && !ownedBfx.has(bf.key));
    const uq = bf.unique ? takenUnique?.[`bfx:${bf.key}`] : null;
    const soldOut = Boolean(bf.unique && locked && uq?.taken && !uq?.byMe);
    const pendingOther = Boolean(bf.unique && locked && uq?.pending && !uq?.pendingByMe);
    return (
      <button
        key={bf.key}
        type="button"
        className={
          "banner-deco-tile" +
          (on ? " on" : "") +
          (bf.unique ? " deco-tile-unique" : "") +
          (soldOut || pendingOther ? " sold-out" : "")
        }
        style={{ position: "relative" }}
        onClick={() => {
          setDraft((d) => ({ ...d, bannerFx: bf.key }));
          setBuying(false);
          setPayMsg("");
        }}
      >
        {bf.unique && <span className="deco-unique-pill">1/1</span>}
        {soldOut ? (
          <span className="deco-price-badge sold">مباع</span>
        ) : pendingOther ? (
          <span className="deco-price-badge sold">محجوز</span>
        ) : locked ? (
          <span className="deco-price-badge">{bf.price || PAID_FRAME_PRICE}ج</span>
        ) : null}
        <div className="banner-deco-thumb" style={{ background: bannerBg }}>
          <BannerOverlay decoKey={bannerDeco} />
          <BannerFxOverlay fx={bf.key} accent={draft.accentColor} />
        </div>
        <span className="deco-tile-name">{bf.label}</span>
      </button>
    );
  }

  return createPortal(
    <div
      className="deco-modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label="استوديو مظهر البروفايل"
      onClick={onClose}
    >
      <div className="deco-sheet pst-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="deco-sheet-handle" aria-hidden="true" />
        <div className="deco-sheet-head">
          <button type="button" className="deco-icon-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
          <h3>🎨 استوديو مظهر البروفايل</h3>
          {bfxUnlocked ? (
            <button type="button" className="deco-save-btn" onClick={apply}>
              اختيار
            </button>
          ) : blockedUnique ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#fca5a5", cursor: "not-allowed" }}>
              1/1 محجوز
            </span>
          ) : pendingByMe ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#facc15", cursor: "default" }}>
              قيد المراجعة
            </span>
          ) : (
            <button type="button" className="deco-save-btn vip" onClick={() => setBuying(true)}>
              {activeBfx.price || PAID_FRAME_PRICE} ج.م
            </button>
          )}
        </div>

        {/* Live full mini-profile preview */}
        <div className="banner-preview-stage">
          <div
            className="pst-live-card"
            style={{
              borderColor: draft.accentColor || "#ffffff24",
              boxShadow: draft.accentColor
                ? `0 0 26px ${draft.accentColor}44, 0 10px 28px #0008`
                : "0 10px 28px #0007",
            }}
          >
            <div className="pst-live-banner" style={{ background: bannerBg }}>
              <BannerOverlay decoKey={bannerDeco} />
              <BannerFxOverlay fx={draft.bannerFx} accent={draft.accentColor} />
            </div>
            <div className="pst-live-body">
              <div className={"ag-wrap pst-live-av " + avatarGlowClass(draft.avatarGlow)}>
                <AvatarFrame src={photo} name={displayName} frameKey={frameKey} size={58} />
              </div>
              <div className="pst-live-meta">
                <b className={"pst-live-name " + nameClasses(draft)}>{displayName}</b>
                <div className="pst-live-chips">
                  <span>{activeEffect.label}</span>
                  <span>{activeFont.label}</span>
                  {draft.avatarGlow !== "none" && <span>{activeGlow.label}</span>}
                  {draft.bannerFx !== "none" && <span>{activeBfx.label}</span>}
                  <button type="button" className="pst-rand-btn" onClick={randomize}>🎲 عشوائي</button>
                </div>
              </div>
            </div>
          </div>

          {isPaidBfx && (
            <div className="row" style={{ margin: "10px 0 0", justifyContent: "center", gap: 6 }}>
              {isUniqueBfx && (
                <span className="tag" style={{ fontSize: 10.5, background: "linear-gradient(135deg,#9333ea,#ec4899)", color: "#fff", border: 0 }}>
                  1/1 حصري لشخص واحد
                </span>
              )}
              {!bfxUnlocked && takenByOther ? (
                <span className="tag" style={{ fontSize: 11, background: "#3b1721", color: "#fca5a5", borderColor: "#ef444488" }}>
                  ⛔ تم امتلاكه بالفعل (1/1)
                </span>
              ) : !bfxUnlocked && pendingByOther ? (
                <span className="tag" style={{ fontSize: 11, background: "#332814", color: "#fcd34d", borderColor: "#f59e0b88" }}>
                  ⏳ محجوز بطلب شراء قيد المراجعة
                </span>
              ) : !bfxUnlocked && pendingByMe ? (
                <span className="tag gold" style={{ fontSize: 11 }}>⏳ طلبك قيد المراجعة</span>
              ) : !bfxUnlocked ? (
                <span className="tag gold" style={{ fontSize: 11 }}>💎 مدفوع • {activeBfx.price || PAID_FRAME_PRICE} ج.م</span>
              ) : isAdmin ? (
                <span className="tag ok" style={{ fontSize: 11 }}>👑 مجاني لك (الأدمن)</span>
              ) : bfxExpiry ? (
                <span className="tag gold" style={{ fontSize: 11 }}>⏳ تجربة حتى {new Date(bfxExpiry).toLocaleDateString("ar-EG")}</span>
              ) : (
                <span className="tag ok" style={{ fontSize: 11 }}>✨ مملوك دائمًا</span>
              )}
            </div>
          )}

          {/* One-click Anime Combo Presets */}
          <div className="pst-preset-bar">
            <small className="hint" style={{ fontSize: 10.5, flexShrink: 0 }}>⚡ أطقم جاهزة:</small>
            {STYLE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={"pst-preset-pill" + (draft.bannerFx === p.bannerFx && draft.nameEffect === p.nameEffect ? " on" : "")}
                style={{ "--pp-c": p.accentColor }}
                onClick={() => applyPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="pst-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={"pst-tab" + (tab === t.key ? " on" : "")}
              onClick={() => setTab(t.key)}
            >
              <span>{t.label}</span>
              <small>{t.count}</small>
            </button>
          ))}
        </div>

        {/* Visual tile grid */}
        <div className="deco-scroll">
          {buying && !bfxUnlocked && !blockedUnique && !pendingByMe && (
            <div className="box" style={{ marginTop: 0, marginBottom: 14, borderColor: "#9333ea" }}>
              <div className="row" style={{ margin: "0 0 8px", justifyContent: "space-between" }}>
                <b style={{ color: "#f5d0fe" }}>💎 شراء {activeBfx.label} — {activeBfx.price || PAID_FRAME_PRICE} ج.م</b>
                <button type="button" className="btn g s" onClick={() => setBuying(false)}>إغلاق</button>
              </div>
              <p className="hint" style={{ margin: "0 0 8px", fontSize: 12 }}>
                حوّل مبلغ <b>{activeBfx.price || PAID_FRAME_PRICE} ج.م</b> عبر فودافون كاش / إنستاباي إلى الرقم:
                <b dir="ltr" style={{ marginInlineStart: 6, color: "#facc15" }}>{payNumber}</b>
                <button type="button" className="btn g s" style={{ marginInlineStart: 8, padding: "2px 8px", fontSize: 11 }} onClick={copyNumber}>
                  {copied ? "✔ تم النسخ" : "نسخ"}
                </button>
              </p>
              <div className="row" style={{ margin: "0 0 8px", gap: 8 }}>
                <input
                  dir="ltr"
                  style={{ flex: 1, minWidth: 140 }}
                  placeholder="رقم الهاتف المحوّل منه"
                  value={payForm.phone}
                  onChange={(e) => setPayForm({ ...payForm, phone: e.target.value })}
                />
                <input
                  dir="ltr"
                  style={{ flex: 1, minWidth: 140 }}
                  placeholder="رقم العملية / المرجع"
                  value={payForm.ref}
                  onChange={(e) => setPayForm({ ...payForm, ref: e.target.value })}
                />
                <button type="button" className="btn p s" onClick={submitBfxPurchase}>
                  إرسال طلب الشراء
                </button>
              </div>
              <div style={{ marginTop: 8 }}>
                <ReceiptUploader
                  value={payForm.receipt}
                  onChange={(url) => setPayForm((cur) => ({ ...cur, receipt: url }))}
                  label="📷 رفع صورة إيصال التحويل (اختياري)"
                />
              </div>
              {payMsg && (
                <div className={charityDone ? "charity-note" : ""} style={{ marginTop: 8, fontSize: 12, textAlign: "center", color: charityDone ? "#d8ffe8" : "#fca5a5" }}>
                  <div>{payMsg}</div>
                  {charityDone && (
                    <div style={{ marginTop: 4, fontWeight: 800, color: "#4ade80" }}>
                      🤲 شكرًا لدعمك! جزء من هذا المبلغ هيطلع تلقائيًا لأعمال خيرية ❤️
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "banner" && (
            <>
              <h4 className="deco-sec-title" style={{ color: "#e9d5ff" }}>
                🔥 مشاهد وتأثيرات أنمي متحركة ({animeFxList.length})
              </h4>
              <div className="banner-deco-grid" style={{ marginBottom: 16 }}>
                {animeFxList.map(renderBfxTile)}
              </div>

              <h4 className="deco-sec-title">✨ تأثيرات جوية وكلاسيكية ({classicFxList.length})</h4>
              <div className="banner-deco-grid">
                {classicFxList.map(renderBfxTile)}
              </div>
            </>
          )}

          {tab === "effects" && (
            <>
              <h4 className="deco-sec-title">اختر لون وتأثير الاسم ({NAME_EFFECTS.length} شكل متحرك)</h4>
              <div className="pst-name-grid">
                {NAME_EFFECTS.map((ne) => {
                  const on = draft.nameEffect === ne.key;
                  return (
                    <button
                      key={ne.key}
                      type="button"
                      className={"pst-tile pst-name-tile" + (on ? " on" : "")}
                      onClick={() => setDraft((d) => ({ ...d, nameEffect: ne.key }))}
                    >
                      <span
                        className={
                          "pst-name-sample " +
                          [ne.cls, nameFontClass(draft.nameFont)].filter(Boolean).join(" ")
                        }
                      >
                        {displayName}
                      </span>
                      <span className="deco-tile-name">{ne.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === "fonts" && (
            <>
              <h4 className="deco-sec-title">اختر ستايل خط الاسم ({NAME_FONTS.length} خطوط)</h4>
              <div className="pst-name-grid">
                {NAME_FONTS.map((nf) => {
                  const on = draft.nameFont === nf.key;
                  return (
                    <button
                      key={nf.key}
                      type="button"
                      className={"pst-tile pst-name-tile" + (on ? " on" : "")}
                      onClick={() => setDraft((d) => ({ ...d, nameFont: nf.key }))}
                    >
                      <span
                        className={
                          "pst-name-sample " +
                          [nameEffectClass(draft.nameEffect), nf.cls].filter(Boolean).join(" ")
                        }
                      >
                        {displayName}
                      </span>
                      <span className="deco-tile-name">{nf.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === "glows" && (
            <>
              <h4 className="deco-sec-title">اختر هالة وحركة الصورة ({AVATAR_GLOWS.length} أشكال)</h4>
              <div className="pst-glow-grid">
                {AVATAR_GLOWS.map((ag) => {
                  const on = draft.avatarGlow === ag.key;
                  return (
                    <button
                      key={ag.key}
                      type="button"
                      className={"pst-tile pst-glow-tile" + (on ? " on" : "")}
                      onClick={() => setDraft((d) => ({ ...d, avatarGlow: ag.key }))}
                    >
                      <div className="pst-glow-stage">
                        <div className={"ag-wrap " + ag.cls}>
                          <AvatarFrame src={photo} name={displayName} frameKey={frameKey} size={52} />
                        </div>
                      </div>
                      <span className="deco-tile-name">{ag.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === "accent" && (
            <>
              <h4 className="deco-sec-title">اختر لون توهّج بطاقة البروفايل</h4>
              <div className="pst-accent-grid">
                <button
                  type="button"
                  className={"pst-tile pst-accent-tile" + (!draft.accentColor ? " on" : "")}
                  onClick={() => setDraft((d) => ({ ...d, accentColor: "" }))}
                >
                  <span
                    className="pst-accent-bar"
                    style={{ background: "linear-gradient(90deg,var(--cyan),var(--pink))" }}
                  />
                  <span className="deco-tile-name">تلقائي (حسب الثيم)</span>
                </button>
                {ACCENT_PRESETS.map((hex) => {
                  const on = draft.accentColor === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      className={"pst-tile pst-accent-tile" + (on ? " on" : "")}
                      style={on ? { borderColor: hex, boxShadow: `0 0 18px ${hex}55` } : undefined}
                      onClick={() => setDraft((d) => ({ ...d, accentColor: hex }))}
                    >
                      <span
                        className="pst-accent-bar"
                        style={{ background: hex, boxShadow: `0 0 16px ${hex}88` }}
                      />
                      <span className="deco-tile-name" dir="ltr">{hex}</span>
                    </button>
                  );
                })}
                <label className="pst-tile pst-accent-tile" style={{ cursor: "pointer" }}>
                  <input
                    type="color"
                    aria-label="اختيار لون مخصص"
                    value={draft.accentColor || "#00e5ff"}
                    onChange={(e) => setDraft((d) => ({ ...d, accentColor: e.target.value }))}
                    style={{ width: "100%", height: 34, padding: 0, border: 0, background: "none", cursor: "pointer", borderRadius: 10 }}
                  />
                  <span className="deco-tile-name">🎨 لون مخصص</span>
                </label>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

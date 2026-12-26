"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ACCENT_PRESETS,
  AVATAR_GLOWS,
  BANNER_FX,
  NAME_EFFECTS,
  NAME_FONTS,
  avatarGlowClass,
  nameClasses,
  nameEffectClass,
  nameFontClass,
} from "@/lib/profile-meta.mjs";
import AvatarFrame from "./AvatarFrame";
import BannerOverlay from "./BannerOverlay";
import BannerFxOverlay from "./BannerFxOverlay";

const TABS = [
  { key: "effects", label: "🎨 ألوان الاسم", count: NAME_EFFECTS.length },
  { key: "fonts", label: "✍️ الخطوط", count: NAME_FONTS.length },
  { key: "glows", label: "💫 الهالة", count: AVATAR_GLOWS.length },
  { key: "banner", label: "🎬 حركة البانر", count: BANNER_FX.length },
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
  onApply,
}) {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState(initialTab || "effects");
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

  const displayName = (name || "Scarf Member").trim() || "Scarf Member";
  const bannerBg = banner
    ? `url(${banner}) center/cover no-repeat`
    : "linear-gradient(125deg,#253674,#7b2cff,#d94688)";

  const activeEffect = NAME_EFFECTS.find((n) => n.key === draft.nameEffect) || NAME_EFFECTS[0];
  const activeFont = NAME_FONTS.find((f) => f.key === draft.nameFont) || NAME_FONTS[0];
  const activeGlow = AVATAR_GLOWS.find((g) => g.key === draft.avatarGlow) || AVATAR_GLOWS[0];
  const activeBfx = BANNER_FX.find((b) => b.key === draft.bannerFx) || BANNER_FX[0];

  function apply() {
    onApply?.(draft);
    onClose?.();
  }

  function randomize() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    setDraft({
      nameEffect: pick(NAME_EFFECTS.filter((x) => x.key !== "default")).key,
      nameFont: pick(NAME_FONTS).key,
      avatarGlow: pick(AVATAR_GLOWS.filter((x) => x.key !== "none")).key,
      bannerFx: pick(BANNER_FX.filter((x) => x.key !== "none")).key,
      accentColor: pick(ACCENT_PRESETS),
    });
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
          <button type="button" className="deco-save-btn" onClick={apply}>
            اختيار
          </button>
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
                <AvatarFrame src={photo} name={displayName} frameKey={frameKey} size={60} />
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

          {tab === "banner" && (
            <>
              <h4 className="deco-sec-title">اختر حركة فوق الغلاف ({BANNER_FX.length} مؤثرات حية)</h4>
              <div className="banner-deco-grid">
                {BANNER_FX.map((bf) => {
                  const on = draft.bannerFx === bf.key;
                  return (
                    <button
                      key={bf.key}
                      type="button"
                      className={"banner-deco-tile" + (on ? " on" : "")}
                      onClick={() => setDraft((d) => ({ ...d, bannerFx: bf.key }))}
                    >
                      <div className="banner-deco-thumb" style={{ background: bannerBg }}>
                        <BannerOverlay decoKey={bannerDeco} />
                        <BannerFxOverlay fx={bf.key} accent={draft.accentColor} />
                      </div>
                      <span className="deco-tile-name">{bf.label}</span>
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

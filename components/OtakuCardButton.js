"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import AvatarFrame from "./AvatarFrame";
import BannerOverlay from "./BannerOverlay";

const CARD_STYLES = [
  { id: "cyber", label: "Cyber", bg: "linear-gradient(135deg,#0d1033 0%,#26134f 55%,#0b2a3e 100%)", accent: "#00e5ff" },
  { id: "crimson", label: "Crimson", bg: "linear-gradient(135deg,#1d0610 0%,#4b0e28 55%,#1f0713 100%)", accent: "#ff2e93" },
  { id: "gold", label: "VIP Gold", bg: "linear-gradient(135deg,#1a1204 0%,#473109 55%,#1f1505 100%)", accent: "#ffc83d" },
  { id: "toji", label: "Shadow", bg: "linear-gradient(135deg,#0f091e 0%,#2f1452 55%,#0a0714 100%)", accent: "#c084fc" },
];

export default function OtakuCardButton({
  user,
  frameKey = "default",
  rankLabel = "عضو",
  badges = [],
  stats = {},
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [styleId, setStyleId] = useState("cyber");
  const [copied, setCopied] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const st = CARD_STYLES.find((x) => x.id === styleId) || CARD_STYLES[0];
  const shortTag = String(user?.id || "SCARF").slice(-6).toUpperCase();

  function onMove(e) {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (0.5 - py) * 14;
    const ry = (px - 0.5) * 14;
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
  }

  function onLeave() {
    if (cardRef.current) {
      cardRef.current.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)";
    }
  }

  async function copyLink() {
    try {
      const url = `${location.origin}/u/${user.id}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <>
      <button type="button" className="btn p s" onClick={() => setOpen(true)}>
        🎴 بطاقة عضويتي
      </button>

      {mounted && open
        ? createPortal(
            <div className="ocard-bg" role="dialog" aria-modal="true" aria-label="بطاقة العضوية الأنمي" onClick={() => setOpen(false)}>
              <div className="ocard-wrap" onClick={(e) => e.stopPropagation()}>
                <div
                  ref={cardRef}
                  className="ocard"
                  onMouseMove={onMove}
                  onMouseLeave={onLeave}
                  style={{ background: st.bg, borderColor: `${st.accent}99`, boxShadow: `0 24px 60px #000d, 0 0 38px ${st.accent}33` }}
                >
                  <div className="ocard-shine" aria-hidden="true" />
                  <div
                    className="ocard-banner"
                    style={{
                      background: user.banner
                        ? `url(${user.banner}) center/cover no-repeat`
                        : `linear-gradient(125deg,${st.accent}44,#7b2cff55)`,
                    }}
                  >
                    <BannerOverlay decoKey={user.bannerDeco || ""} />
                    <span className="ocard-logo">SCARF • #{shortTag}</span>
                  </div>

                  <div className="ocard-body">
                    <div className="ocard-av">
                      <AvatarFrame src={user.photo} name={user.name} frameKey={frameKey} size={82} />
                    </div>
                    <h2 className="ocard-name">{user.name}</h2>
                    <span className="tag" style={{ borderColor: st.accent, color: st.accent, fontSize: 11 }}>
                      {rankLabel}
                    </span>

                    <div className="ocard-stats">
                      <div><b>{stats.works || 0}</b><span>عمل</span></div>
                      <div><b>{stats.likes || 0}</b><span>إعجاب</span></div>
                      <div><b>{stats.comments || 0}</b><span>تعليق</span></div>
                      <div><b>{stats.favs || 0}</b><span>مفضلة</span></div>
                    </div>

                    {badges.length > 0 && (
                      <div className="ocard-badges">
                        {badges.slice(0, 5).map((b) => (
                          <span key={b.key} className="ocard-badge" style={{ borderColor: `${b.color}88`, color: b.color }}>
                            {b.icon} {b.label}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="ocard-foot">
                      <span>Scarf Anime Dubbing Studio</span>
                      <span>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("ar-EG") : ""}</span>
                    </div>
                  </div>
                </div>

                <div className="ocard-controls">
                  <div className="row" style={{ margin: 0, gap: 6, justifyContent: "center" }}>
                    {CARD_STYLES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={"btn s " + (styleId === c.id ? "c" : "g")}
                        style={styleId === c.id ? { borderColor: c.accent } : undefined}
                        onClick={() => setStyleId(c.id)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                  <div className="row" style={{ margin: "10px 0 0", gap: 8, justifyContent: "center" }}>
                    <button type="button" className="btn p s" onClick={copyLink}>
                      {copied ? "✔ تم نسخ رابط البطاقة!" : "📋 نسخ رابط البروفايل"}
                    </button>
                    <button type="button" className="btn g s" onClick={() => setOpen(false)}>
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

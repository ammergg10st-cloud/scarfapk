"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BANNER_DECOS, BANNER_DECO_KEYS, PAID_FRAME_PRICE } from "@/lib/themes";
import { BANNER_OUTERS } from "@/lib/profile-meta.mjs";
import AvatarFrame from "./AvatarFrame";
import BannerOverlay from "./BannerOverlay";
import BannerOuterOverlay from "./BannerOuterOverlay";
import ReceiptUploader from "./ReceiptUploader";

export default function BannerDecorationPicker({
  open,
  onClose,
  banner = "",
  photo = "",
  name = "S",
  frameKey = "default",
  currentKey = "none",
  currentOuter = "none",
  activeDecorations = [],
  takenUnique = {},
  isAdmin = false,
  payNumber = "01556582484",
  onSelect,
  onSelectOuter,
}) {
  const [tab, setTab] = useState("inner"); // "inner" | "outer"
  const [previewKey, setPreviewKey] = useState(currentKey || "none");
  const [previewOuter, setPreviewOuter] = useState(currentOuter || "none");
  const [mounted, setMounted] = useState(false);
  const [buying, setBuying] = useState(false);
  const [payForm, setPayForm] = useState({ phone: "", ref: "", receipt: "" });
  const [payMsg, setPayMsg] = useState("");
  const [charityDone, setCharityDone] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setPreviewKey(currentKey && BANNER_DECOS[currentKey] ? currentKey : "none");
      setPreviewOuter(currentOuter || "none");
      setBuying(false);
      setPayMsg("");
      setCharityDone(false);
    }
  }, [open, currentKey, currentOuter]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const ownedBanners = new Map();
  for (const d of activeDecorations || []) {
    if (typeof d?.frameKey === "string" && d.frameKey.startsWith("banner:")) {
      ownedBanners.set(d.frameKey.slice(7), d.expiresAt || null);
    }
  }

  const previewItem = BANNER_DECOS[previewKey] || BANNER_DECOS.none;
  const previewOuterItem = BANNER_OUTERS.find((o) => o.key === previewOuter) || BANNER_OUTERS[0];
  const isOwnerOnly = Boolean(previewItem.ownerOnly);
  const isPaid = Boolean(previewItem.paid);
  const isUnique = Boolean(previewItem.unique);
  const previewUniqueState = isUnique ? takenUnique?.[`banner:${previewKey}`] || null : null;
  const previewTakenByOther = Boolean(!isAdmin && previewUniqueState?.taken && !previewUniqueState?.byMe);
  const previewPendingByOther = Boolean(!isAdmin && previewUniqueState?.pending && !previewUniqueState?.pendingByMe);
  const previewPendingByMe = Boolean(!isAdmin && previewUniqueState?.pending && previewUniqueState?.pendingByMe);
  const previewBlockedUnique = previewTakenByOther || previewPendingByOther;
  const isUnlocked =
    previewKey === "none" ||
    isAdmin ||
    (!isOwnerOnly && (!isPaid || ownedBanners.has(previewKey)));
  const previewExpiry = ownedBanners.get(previewKey);

  const apply = () => {
    if (tab === "outer") {
      onSelectOuter?.(previewOuter === "none" ? "none" : previewOuter);
      onClose?.();
      return;
    }
    if (!isUnlocked) return;
    onSelect?.(previewKey === "none" ? "" : previewKey);
    if (onSelectOuter) onSelectOuter(previewOuter || "none");
    onClose?.();
  };

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function submitPurchase() {
    setPayMsg("");
    setCharityDone(false);
    const phone = payForm.phone.replace(/\D/g, "");
    if (!/^\d{11,12}$/.test(phone)) return setPayMsg("رقم الهاتف لازم يكون 11 أو 12 رقم");
    if (!payForm.ref.trim()) return setPayMsg("اكتب رقم عملية التحويل");
    const r = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "banner_deco",
        bannerKey: previewKey,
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
      setPayMsg("✅ تم إرسال طلب شراء زينة البانر! هتفتحلك دائمًا بعد تأكيد التحويل.");
      setPayForm({ phone: "", ref: "", receipt: "" });
    } else {
      setPayMsg(j.error || "تعذر إرسال الطلب");
    }
  }

  return createPortal(
    <div
      className="deco-modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label="تحديد زينة البانر"
      onClick={onClose}
    >
      <div className="deco-sheet" style={{ width: "min(650px, 100%)" }} onClick={(e) => e.stopPropagation()}>
        <div className="deco-sheet-handle" aria-hidden="true" />
        <div className="deco-sheet-head">
          <button type="button" className="deco-icon-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
          <h3>✨ زينة البانر (داخلي + فوق الحواف)</h3>
          {tab === "outer" || isUnlocked ? (
            <button type="button" className="deco-save-btn" onClick={apply}>
              اختيار
            </button>
          ) : isOwnerOnly ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#f5d0fe", cursor: "not-allowed" }}>
              للمالك فقط
            </span>
          ) : previewBlockedUnique ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#fca5a5", cursor: "not-allowed" }}>
              1/1 محجوز
            </span>
          ) : previewPendingByMe ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#facc15", cursor: "default" }}>
              قيد المراجعة
            </span>
          ) : (
            <button type="button" className="deco-save-btn vip" onClick={() => setBuying(true)}>
              {PAID_FRAME_PRICE} ج.م
            </button>
          )}
        </div>

        {/* Combined live preview showing BOTH inner banner AND outer pop-out edge! */}
        <div className="banner-preview-stage" style={{ paddingTop: previewOuter !== "none" ? 38 : 16 }}>
          <div className="banner-preview-outer-wrap">
            <BannerOuterOverlay outerKey={previewOuter} compact />
            <div
              className="banner-preview-box"
              style={{
                background: banner
                  ? `url(${banner}) center/cover no-repeat`
                  : "linear-gradient(125deg,#253674,#7b2cff,#d94688)",
              }}
            />
            <BannerOverlay decoKey={previewKey} outside className="preview" />
            <div className="banner-preview-av">
              <AvatarFrame src={photo} name={name} frameKey={frameKey} size={58} />
            </div>
          </div>
          <div className="deco-preview-label" style={{ borderBottom: 0, paddingBottom: 0 }}>
            <b>{tab === "outer" ? previewOuterItem.label : previewItem.n}</b>
            {tab === "inner" && isUnique && (
              <span className="tag" style={{ fontSize: 10.5, background: "linear-gradient(135deg,#9333ea,#ec4899)", color: "#fff", border: 0 }}>
                1/1 حصري لشخص واحد
              </span>
            )}
            {tab === "outer" ? (
              <span className="tag ok" style={{ fontSize: 11 }}>✨ فوق الحواف (يشتغل مع البانر الداخلي!)</span>
            ) : isPaid && !isUnlocked && previewTakenByOther ? (
              <span className="tag" style={{ fontSize: 11, background: "#3b1721", color: "#fca5a5", borderColor: "#ef444488" }}>
                ⛔ تم امتلاكه بالفعل (1/1)
              </span>
            ) : isPaid && !isUnlocked && previewPendingByOther ? (
              <span className="tag" style={{ fontSize: 11, background: "#332814", color: "#fcd34d", borderColor: "#f59e0b88" }}>
                ⏳ محجوز بطلب شراء قيد المراجعة
              </span>
            ) : isPaid && !isUnlocked && previewPendingByMe ? (
              <span className="tag gold" style={{ fontSize: 11 }}>⏳ طلبك قيد مراجعة الأدمن</span>
            ) : isPaid && !isUnlocked ? (
              <span className="tag gold" style={{ fontSize: 11 }}>💎 مدفوع • {PAID_FRAME_PRICE} ج.م</span>
            ) : isPaid && isAdmin ? (
              <span className="tag ok" style={{ fontSize: 11 }}>👑 مجاني للأدمن</span>
            ) : isPaid && previewExpiry ? (
              <span className="tag gold" style={{ fontSize: 11 }}>
                ⏳ تجربة حتى {new Date(previewExpiry).toLocaleString("ar-EG")}
              </span>
            ) : isPaid ? (
              <span className="tag ok" style={{ fontSize: 11 }}>✨ مملوك دائمًا</span>
            ) : (
              <span className="hint" style={{ fontSize: 12 }}>
                {previewKey === "none" ? "بدون زينة داخلية" : "معاينة حية فوق غلافك الحالي"}
              </span>
            )}
          </div>
        </div>

        {/* Inner vs Outer Edge Tabs */}
        <div className="pst-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "inner"}
            className={"pst-tab" + (tab === "inner" ? " on" : "")}
            onClick={() => setTab("inner")}
          >
            <span>🖼️ داخلي (على الصورة)</span>
            <small>{BANNER_DECO_KEYS.length - 1}</small>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "outer"}
            className={"pst-tab" + (tab === "outer" ? " on" : "")}
            onClick={() => setTab("outer")}
          >
            <span>✨ خارجي (فوق الحواف)</span>
            <small>{BANNER_OUTERS.length - 1}</small>
          </button>
        </div>

        <div className="deco-scroll">
          {tab === "inner" ? (
            <>
              <h4 className="deco-sec-title">بانرات داخلية وإطارات كاملة ({BANNER_DECO_KEYS.length - 1})</h4>
              <div className="banner-deco-grid">
                <button
                  type="button"
                  className={"banner-deco-tile" + (previewKey === "none" ? " on" : "")}
                  onClick={() => { setPreviewKey("none"); setBuying(false); setPayMsg(""); }}
                >
                  <div className="banner-deco-thumb none-thumb">
                    <span>⊘</span>
                  </div>
                  <span className="deco-tile-name">بدون زينة</span>
                </button>
                {BANNER_DECO_KEYS.filter((k) => k !== "none").map((k) => {
                  const item = BANNER_DECOS[k];
                  if (!item) return null;
                  const locked = !isAdmin && (item.ownerOnly || (item.paid && !ownedBanners.has(k)));
                  const isUqTile = Boolean(item.unique);
                  const uqState = isUqTile ? takenUnique?.[`banner:${k}`] : null;
                  const soldOut = Boolean(isUqTile && locked && uqState?.taken && !uqState?.byMe);
                  const pendingOther = Boolean(isUqTile && locked && uqState?.pending && !uqState?.pendingByMe);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={
                        "banner-deco-tile" +
                        (previewKey === k ? " on" : "") +
                        (item.ownerOnly || isUqTile ? " deco-tile-unique" : "") +
                        (soldOut || pendingOther ? " sold-out" : "")
                      }
                      style={{ position: "relative" }}
                      onClick={() => { setPreviewKey(k); setBuying(false); setPayMsg(""); setCharityDone(false); }}
                      title={`${item.n}${isUqTile ? " (1/1 حصري لشخص واحد)" : ""}`}
                    >
                      {isUqTile && <span className="deco-unique-pill">1/1</span>}
                      {soldOut ? (
                        <span className="deco-price-badge sold">مباع</span>
                      ) : pendingOther ? (
                        <span className="deco-price-badge sold">محجوز</span>
                      ) : item.paid && locked ? (
                        <span className="deco-price-badge">{PAID_FRAME_PRICE}ج</span>
                      ) : null}
                      <div
                        className="banner-deco-thumb"
                        style={{
                          background: banner
                            ? `url(${banner}) center/cover no-repeat`
                            : "linear-gradient(125deg,#2a3570,#a1407a)",
                        }}
                      >
                        <BannerOverlay decoKey={k} />
                      </div>
                      <span className="deco-tile-name">{item.n}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <h4 className="deco-sec-title">إطارات خارجية بتطلع فوق الحواف (تشتغل مع البانر الداخلي!)</h4>
              <div className="banner-deco-grid">
                {BANNER_OUTERS.map((o) => {
                  const on = previewOuter === o.key;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      className={"banner-deco-tile" + (on ? " on" : "")}
                      onClick={() => setPreviewOuter(o.key)}
                    >
                      <div
                        className="banner-deco-thumb"
                        style={{
                          overflow: "visible",
                          marginTop: o.key !== "none" ? 18 : 0,
                          background: banner
                            ? `url(${banner}) center/cover no-repeat`
                            : "linear-gradient(125deg,#2a3570,#a1407a)",
                        }}
                      >
                        <BannerOuterOverlay outerKey={o.key} compact />
                        <BannerOverlay decoKey={previewKey} outside className="compact" />
                      </div>
                      <span className="deco-tile-name">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="deco-footer">
          {tab === "inner" && buying && !isUnlocked && isPaid && !isOwnerOnly && !previewBlockedUnique && !previewPendingByMe ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="row" style={{ margin: 0, justifyContent: "space-between", background: "#090924", padding: "8px 12px", borderRadius: 12, border: "1px solid #facc1566" }}>
                <div>
                  <span className="hint" style={{ fontSize: 11, display: "block" }}>حوّل {PAID_FRAME_PRICE} ج.م على رقم فودافون كاش:</span>
                  <b style={{ color: "#facc15", fontSize: 16, direction: "ltr" }}>{payNumber}</b>
                </div>
                <button type="button" className="btn g s" onClick={copyNumber}>
                  {copied ? "✔ تم النسخ" : "نسخ"}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <input
                  placeholder="رقم هاتفك"
                  inputMode="numeric"
                  style={{ padding: "7px 10px", fontSize: 13 }}
                  value={payForm.phone}
                  onChange={(e) => setPayForm({ ...payForm, phone: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                />
                <input
                  placeholder="رقم العملية"
                  style={{ padding: "7px 10px", fontSize: 13 }}
                  value={payForm.ref}
                  onChange={(e) => setPayForm({ ...payForm, ref: e.target.value })}
                />
              </div>
              <ReceiptUploader
                value={payForm.receipt}
                onChange={(url) => setPayForm((cur) => ({ ...cur, receipt: url }))}
                label="📷 رفع صورة إيصال التحويل (اختياري)"
              />
              <div className="row" style={{ margin: 0 }}>
                <button type="button" className="btn" style={{ flex: 1 }} onClick={submitPurchase}>
                  ✅ إرسال طلب شراء ({PAID_FRAME_PRICE} ج.م)
                </button>
                <button type="button" className="btn g s" onClick={() => setBuying(false)}>إلغاء</button>
              </div>
              {payMsg && (
                <div className={charityDone ? "charity-note" : ""} style={{ fontSize: 12, textAlign: "center", color: charityDone ? "#d8ffe8" : "var(--cyan)" }}>
                  <div>{payMsg}</div>
                  {charityDone && (
                    <div style={{ marginTop: 4, fontWeight: 800, color: "#4ade80" }}>
                      🤲 شكرًا لدعمك! جزء من هذا المبلغ هيطلع تلقائيًا لأعمال خيرية ❤️
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : tab === "outer" ? (
            <button type="button" className="btn c" style={{ width: "100%" }} onClick={apply}>
              ✨ تطبيق «{previewOuterItem.label}» فوق الحواف
            </button>
          ) : !isUnlocked && isPaid && previewBlockedUnique ? (
            <button type="button" className="btn g" disabled style={{ width: "100%", opacity: 0.72, cursor: "not-allowed", color: "#fca5a5" }}>
              {previewTakenByOther
                ? "⛔ هذا البانر (1/1) تم امتلاكه لشخص واحد فقط"
                : "⏳ هذا البانر (1/1) محجوز حاليًا بطلب قيد المراجعة"}
            </button>
          ) : !isUnlocked && isPaid && previewPendingByMe ? (
            <button type="button" className="btn g" disabled style={{ width: "100%", opacity: 0.85, color: "#facc15" }}>
              ⏳ تم إرسال طلبك وهو قيد مراجعة الأدمن
            </button>
          ) : !isUnlocked && isPaid ? (
            <button
              type="button"
              className="btn"
              style={{
                width: "100%",
                background: isUnique ? "linear-gradient(135deg,#9333ea,#ec4899)" : "linear-gradient(135deg,#facc15,#f97316)",
                color: isUnique ? "#fff" : "#1c1200",
              }}
              onClick={() => setBuying(true)}
            >
              {isUnique
                ? `⛓️ احجز البانر الوحيد (1/1) — ${PAID_FRAME_PRICE} ج.م`
                : `💎 شراء «${previewItem.n}» دائمًا — ${PAID_FRAME_PRICE} ج.م`}
            </button>
          ) : (
            <button type="button" className="btn c" style={{ width: "100%" }} onClick={apply}>
              ✨ استخدام «{previewItem.n}» فوق البانر
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

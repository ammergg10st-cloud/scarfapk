"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DECO_TIERS, FRAMES, FREE_FRAME_KEYS, PAID_FRAME_KEYS, PAID_FRAME_PRICE } from "@/lib/themes";
import AvatarFrame from "./AvatarFrame";

const TIER_NAMES = {
  1: "Lite",
  2: "Plus",
  3: "Max",
  4: "Annual VIP",
};

export default function AvatarDecorationPicker({
  open,
  onClose,
  photo = "",
  name = "S",
  currentKey = "default",
  unlockedKeys = FREE_FRAME_KEYS,
  activeDecorations = [],
  isAdmin = false,
  tier = 0,
  payNumber = "01556582484",
  onSelect,
}) {
  const [previewKey, setPreviewKey] = useState(currentKey || "default");
  const [mounted, setMounted] = useState(false);
  const [buying, setBuying] = useState(false);
  const [payForm, setPayForm] = useState({ phone: "", ref: "" });
  const [payMsg, setPayMsg] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setPreviewKey(currentKey || "default");
      setBuying(false);
      setPayMsg("");
    }
  }, [open, currentKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const ownedMap = new Map();
  for (const d of activeDecorations || []) {
    if (d?.frameKey) ownedMap.set(d.frameKey, d.expiresAt || null);
  }

  const unlocked = new Set(unlockedKeys || FREE_FRAME_KEYS);
  for (const k of ownedMap.keys()) unlocked.add(k);
  if (isAdmin) {
    for (const k of PAID_FRAME_KEYS) unlocked.add(k);
  }

  const previewFrame = FRAMES[previewKey] || FRAMES.default;
  const isPaidPreview = Boolean(previewFrame.paid);
  const previewLocked = Boolean((previewFrame.premium || previewFrame.paid) && !unlocked.has(previewKey));
  const previewExpiry = ownedMap.has(previewKey) ? ownedMap.get(previewKey) : undefined;
  const requiredTier = Number(previewFrame.minTier || 1);
  const requiredTierName = TIER_NAMES[requiredTier] || "Premium";

  const applySelection = () => {
    if (previewLocked) return;
    onSelect?.(previewKey);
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
    const phone = payForm.phone.replace(/\D/g, "");
    if (!/^\d{11,12}$/.test(phone)) {
      return setPayMsg("رقم الهاتف لازم يكون 11 أو 12 رقم");
    }
    if (!payForm.ref.trim()) {
      return setPayMsg("اكتب رقم عملية التحويل");
    }
    const r = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "decoration",
        frameKey: previewKey,
        phone,
        ref: payForm.ref.trim(),
      }),
    });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setPayMsg("✅ تم إرسال طلب شراء الإطار! هيفتحلك دائمًا بعد تأكيد التحويل.");
      setPayForm({ phone: "", ref: "" });
    } else {
      setPayMsg(j.error || "تعذر إرسال الطلب");
    }
  }

  return createPortal(
    <div className="deco-modal-bg" role="dialog" aria-modal="true" aria-label="تغيير زينة الصورة الشخصية" onClick={onClose}>
      <div className="deco-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="deco-sheet-handle" aria-hidden="true" />
        <div className="deco-sheet-head">
          <button type="button" className="deco-icon-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
          <h3>تغيير إطار وزينة الصورة</h3>
          {!previewLocked ? (
            <button type="button" className="deco-save-btn" onClick={applySelection}>
              اختيار
            </button>
          ) : isPaidPreview ? (
            <button type="button" className="deco-save-btn vip" onClick={() => setBuying(true)}>
              {PAID_FRAME_PRICE} ج.م
            </button>
          ) : (
            <Link href="/premium" className="deco-save-btn vip" onClick={onClose}>
              اشترك 👑
            </Link>
          )}
        </div>

        {/* Discord-style live avatar preview */}
        <div className="deco-preview-stage">
          <div className="deco-preview-big">
            <AvatarFrame src={photo} name={name} frameKey={previewKey} size={118} />
          </div>
          <div className="deco-preview-minis" aria-hidden="true">
            <AvatarFrame src={photo} name={name} frameKey={previewKey} size={46} />
            <div className="deco-mini-dot-wrap">
              <AvatarFrame src={photo} name={name} frameKey={previewKey} size={46} />
              <span className="deco-status-dot on" />
            </div>
            <AvatarFrame src={photo} name={name} frameKey={previewKey} size={36} />
            <div className="deco-mini-dot-wrap">
              <AvatarFrame src={photo} name={name} frameKey={previewKey} size={36} />
              <span className="deco-status-dot dnd" />
            </div>
          </div>
        </div>

        <div className="deco-preview-label">
          <b>{previewFrame.n}</b>
          {previewLocked && isPaidPreview ? (
            <span className="tag gold" style={{ fontSize: 11 }}>
              💎 مدفوع • {PAID_FRAME_PRICE} ج.م (أو تجربة من الأدمن)
            </span>
          ) : previewLocked ? (
            <span className="tag gold" style={{ fontSize: 11 }}>
              🔒 يتطلب باقة {requiredTierName}
            </span>
          ) : isPaidPreview && isAdmin ? (
            <span className="tag ok" style={{ fontSize: 11 }}>
              👑 مجاني للأدمن
            </span>
          ) : isPaidPreview && previewExpiry ? (
            <span className="tag gold" style={{ fontSize: 11 }}>
              ⏳ تجربة حتى {new Date(previewExpiry).toLocaleString("ar-EG")}
            </span>
          ) : isPaidPreview ? (
            <span className="tag ok" style={{ fontSize: 11 }}>
              ✨ مملوك دائمًا
            </span>
          ) : previewFrame.premium ? (
            <span className="tag ok" style={{ fontSize: 11 }}>
              ✨ مفتوح لك ({TIER_NAMES[tier] || "Premium"})
            </span>
          ) : (
            <span className="hint" style={{ fontSize: 12 }}>إطار مجاني للجميع</span>
          )}
        </div>

        <div className="deco-scroll">
          {/* Paid Limited JoJo Collection (25 EGP each — Free for Super Admin!) */}
          <div className="deco-sec-row" style={{ marginTop: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h4 className="deco-sec-title" style={{ margin: 0, color: "#facc15" }}>
                ⭐ مجموعة JoJo الحصرية (مدفوعة)
              </h4>
              <span className="deco-tier-pill" style={{ borderColor: "#facc15", color: "#facc15" }}>
                {isAdmin ? "مجانية لك (أدمن)" : `${PAID_FRAME_PRICE} ج.م للإطار`}
              </span>
            </div>
          </div>
          <div className="deco-grid">
            {PAID_FRAME_KEYS.map((k) => {
              const f = FRAMES[k];
              if (!f) return null;
              const locked = !unlocked.has(k);
              const exp = ownedMap.get(k);
              return (
                <button
                  key={k}
                  type="button"
                  className={"deco-tile deco-tile-jojo" + (previewKey === k ? " on" : "") + (locked ? " locked" : "")}
                  style={previewKey === k ? { borderColor: "#facc15", boxShadow: "0 0 0 2px #facc1555, 0 8px 22px #a855f744" } : undefined}
                  onClick={() => {
                    setPreviewKey(k);
                    setBuying(false);
                    setPayMsg("");
                  }}
                  title={`${f.n} — ${PAID_FRAME_PRICE} ج.م`}
                >
                  {locked ? (
                    <span className="deco-price-badge">{PAID_FRAME_PRICE}ج</span>
                  ) : exp ? (
                    <span className="deco-lock-badge" style={{ borderColor: "#facc15" }} title="فترة تجربة">
                      ⏳
                    </span>
                  ) : null}
                  <div className="deco-tile-art">
                    <AvatarFrame src={photo} name={name} frameKey={k} size={50} />
                  </div>
                  <span className="deco-tile-name">{f.n}</span>
                </button>
              );
            })}
          </div>

          {/* Free / Basic Frames */}
          <h4 className="deco-sec-title" style={{ marginTop: 18 }}>إطارات مجانية للجميع</h4>
          <div className="deco-grid">
            <button
              type="button"
              className={"deco-tile" + (previewKey === "default" ? " on" : "")}
              onClick={() => { setPreviewKey("default"); setBuying(false); }}
            >
              <span className="deco-none-ic" aria-hidden="true">⊘</span>
              <span className="deco-tile-name">بدون</span>
            </button>
            {FREE_FRAME_KEYS.filter((k) => k !== "default").map((k) => {
              const f = FRAMES[k];
              if (!f) return null;
              return (
                <button
                  key={k}
                  type="button"
                  className={"deco-tile" + (previewKey === k ? " on" : "")}
                  onClick={() => { setPreviewKey(k); setBuying(false); }}
                  title={f.n}
                >
                  <AvatarFrame src={photo} name={name} frameKey={k} size={48} />
                  <span className="deco-tile-name">{f.n}</span>
                </button>
              );
            })}
          </div>

          {/* Subscriber-exclusive Image Decorations grouped by tier */}
          {DECO_TIERS.map((group) => {
            const tierUnlocked = tier >= group.tier;
            return (
              <div key={group.tier}>
                <div className="deco-sec-row">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <h4 className="deco-sec-title" style={{ margin: 0, color: group.color }}>
                      {group.tier === 4 ? "💎 " : "👑 "}باقة {group.name}
                    </h4>
                    <span className="deco-tier-pill" style={{ borderColor: group.color, color: group.color }}>
                      {group.badge} • {group.keys.length} زينات
                    </span>
                  </div>
                  {tierUnlocked ? (
                    <span className="hint" style={{ fontSize: 11, color: "#4ade80" }}>✔ مفتوح</span>
                  ) : (
                    <Link href="/premium" className="deco-unlock-link" style={{ color: group.color }} onClick={onClose}>
                      ترقية ←
                    </Link>
                  )}
                </div>
                <div className="deco-grid">
                  {group.keys.map((k) => {
                    const f = FRAMES[k];
                    if (!f) return null;
                    const locked = !unlocked.has(k);
                    return (
                      <button
                        key={k}
                        type="button"
                        className={"deco-tile deco-tile-vip" + (previewKey === k ? " on" : "") + (locked ? " locked" : "")}
                        style={previewKey === k ? { borderColor: group.color, boxShadow: `0 0 0 2px ${group.color}55, 0 8px 20px #0006` } : undefined}
                        onClick={() => { setPreviewKey(k); setBuying(false); }}
                        title={`${f.n} — باقة ${group.name}`}
                      >
                        {locked && (
                          <span className="deco-lock-badge" style={{ borderColor: group.color }} title={`يتطلب باقة ${group.name}`}>
                            {group.tier === 4 ? "💎" : "🔒"}
                          </span>
                        )}
                        <div className="deco-tile-art">
                          <AvatarFrame src={photo} name={name} frameKey={k} size={50} />
                        </div>
                        <span className="deco-tile-name">{f.n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky action bar at bottom (with inline 25 EGP payment form for JoJo frames) */}
        <div className="deco-footer">
          {buying && previewLocked && isPaidPreview ? (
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
              <div className="row" style={{ margin: 0 }}>
                <button type="button" className="btn" style={{ flex: 1 }} onClick={submitPurchase}>
                  ✅ إرسال طلب شراء ({PAID_FRAME_PRICE} ج.م)
                </button>
                <button type="button" className="btn g s" onClick={() => setBuying(false)}>إلغاء</button>
              </div>
              {payMsg && <p style={{ margin: 0, fontSize: 12, color: "var(--cyan)", textAlign: "center" }}>{payMsg}</p>}
            </div>
          ) : previewLocked && isPaidPreview ? (
            <button type="button" className="btn" style={{ width: "100%", background: "linear-gradient(135deg,#facc15,#f97316)", color: "#1c1200" }} onClick={() => setBuying(true)}>
              💎 شراء «{previewFrame.n}» دائمًا — {PAID_FRAME_PRICE} ج.م
            </button>
          ) : previewLocked ? (
            <Link href="/premium" className="btn p" style={{ width: "100%" }} onClick={onClose}>
              {requiredTier === 4 ? "💎" : "👑"} اشترك في {requiredTierName} لفتح «{previewFrame.n}»
            </Link>
          ) : (
            <button type="button" className="btn c" style={{ width: "100%" }} onClick={applySelection}>
              ✨ استخدام «{previewFrame.n}»
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

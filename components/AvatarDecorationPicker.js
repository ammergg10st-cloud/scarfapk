"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DECO_TIERS, FRAMES, FREE_FRAME_KEYS, PAID_COLLECTIONS, PAID_FRAME_KEYS, PAID_FRAME_PRICE } from "@/lib/themes";
import AvatarFrame from "./AvatarFrame";
import ReceiptUploader from "./ReceiptUploader";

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
  takenUnique = {},
  isAdmin = false,
  tier = 0,
  payNumber = "01556582484",
  onSelect,
}) {
  const [previewKey, setPreviewKey] = useState(currentKey || "default");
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
      setPreviewKey(currentKey || "default");
      setBuying(false);
      setPayMsg("");
      setCharityDone(false);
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
  for (const k of ownedMap.keys()) {
    if (!FRAMES[k]?.ownerOnly || isAdmin) unlocked.add(k);
  }
  if (isAdmin) {
    for (const k of PAID_FRAME_KEYS) unlocked.add(k);
    for (const [k, v] of Object.entries(FRAMES)) {
      if (v?.ownerOnly) unlocked.add(k);
    }
  }

  const previewFrame = FRAMES[previewKey] || FRAMES.default;
  const isOwnerOnlyPreview = Boolean(previewFrame.ownerOnly);
  const isPaidPreview = Boolean(previewFrame.paid);
  const isUniquePreview = Boolean(previewFrame.unique);
  const previewUniqueState = isUniquePreview ? takenUnique?.[previewKey] || null : null;
  const previewTakenByOther = Boolean(!isAdmin && previewUniqueState?.taken && !previewUniqueState?.byMe);
  const previewPendingByOther = Boolean(!isAdmin && previewUniqueState?.pending && !previewUniqueState?.pendingByMe);
  const previewPendingByMe = Boolean(!isAdmin && previewUniqueState?.pending && previewUniqueState?.pendingByMe);
  const previewBlockedUnique = previewTakenByOther || previewPendingByOther;
  const previewLocked = Boolean((previewFrame.premium || previewFrame.paid || previewFrame.ownerOnly) && !unlocked.has(previewKey));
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
    setCharityDone(false);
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
      setPayMsg("✅ تم إرسال طلب شراء الإطار! هيفتحلك دائمًا بعد تأكيد التحويل.");
      setPayForm({ phone: "", ref: "", receipt: "" });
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
          ) : isOwnerOnlyPreview ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#f5d0fe", cursor: "not-allowed" }}>
              للمالك فقط
            </span>
          ) : isPaidPreview && previewBlockedUnique ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#fca5a5", cursor: "not-allowed" }}>
              1/1 محجوز
            </span>
          ) : isPaidPreview && previewPendingByMe ? (
            <span className="deco-save-btn" style={{ background: "#2d2638", color: "#facc15", cursor: "default" }}>
              قيد المراجعة
            </span>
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
          {isUniquePreview && (
            <span className="tag" style={{ fontSize: 10.5, background: "linear-gradient(135deg,#9333ea,#ec4899)", color: "#fff", border: 0 }}>
              1/1 حصري لشخص واحد
            </span>
          )}
          {previewLocked && isOwnerOnlyPreview ? (
            <span className="tag" style={{ fontSize: 11, background: "#3b1750", color: "#f5d0fe", borderColor: "#c084fc88" }}>
              👑 حصري للمالك / الأدمن الرئيسي فقط
            </span>
          ) : previewLocked && isPaidPreview && previewTakenByOther ? (
            <span className="tag" style={{ fontSize: 11, background: "#3b1721", color: "#fca5a5", borderColor: "#ef444488" }}>
              ⛔ تم استخدامه/امتلاكه بالفعل (1/1)
            </span>
          ) : previewLocked && isPaidPreview && previewPendingByOther ? (
            <span className="tag" style={{ fontSize: 11, background: "#332814", color: "#fcd34d", borderColor: "#f59e0b88" }}>
              ⏳ محجوز بطلب شراء قيد المراجعة
            </span>
          ) : previewLocked && isPaidPreview && previewPendingByMe ? (
            <span className="tag gold" style={{ fontSize: 11 }}>
              ⏳ طلبك قيد مراجعة الأدمن
            </span>
          ) : previewLocked && isPaidPreview ? (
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
          {/* Paid Limited Collections (JoJo & Jujutsu Kaisen — 25 EGP each, Toji is 1/1 exclusive, Free for Super Admin!) */}
          {PAID_COLLECTIONS.map((col, idx) => (
            <div key={col.id}>
              <div className="deco-sec-row" style={{ marginTop: idx === 0 ? 0 : 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h4 className="deco-sec-title" style={{ margin: 0, color: col.color }}>
                    {col.title}
                  </h4>
                  <span className="deco-tier-pill" style={{ borderColor: col.color, color: col.color }}>
                    {isAdmin ? "مجانية لك (أدمن)" : `${PAID_FRAME_PRICE} ج.م للإطار`}
                  </span>
                </div>
              </div>
              <div className="deco-grid">
                {col.keys.map((k) => {
                  const f = FRAMES[k];
                  if (!f) return null;
                  const locked = !unlocked.has(k);
                  const exp = ownedMap.get(k);
                  const isUq = Boolean(f.unique);
                  const uqState = isUq ? takenUnique?.[k] : null;
                  const soldOut = Boolean(isUq && locked && uqState?.taken && !uqState?.byMe);
                  const pendingOther = Boolean(isUq && locked && uqState?.pending && !uqState?.pendingByMe);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={
                        "deco-tile deco-tile-jojo" +
                        (isUq ? " deco-tile-unique" : "") +
                        (soldOut || pendingOther ? " sold-out" : "") +
                        (previewKey === k ? " on" : "") +
                        (locked ? " locked" : "")
                      }
                      style={
                        previewKey === k
                          ? { borderColor: isUq ? "#ec4899" : col.color, boxShadow: `0 0 0 2px ${isUq ? "#ec489966" : col.color + "55"}, 0 8px 22px #a855f744` }
                          : undefined
                      }
                      onClick={() => {
                        setPreviewKey(k);
                        setBuying(false);
                        setPayMsg("");
                      }}
                      title={`${f.n}${isUq ? " (1/1 حصري لشخص واحد)" : ""} — ${PAID_FRAME_PRICE} ج.م`}
                    >
                      {isUq && (
                        <span className="deco-unique-pill">1/1</span>
                      )}
                      {f.ownerOnly ? (
                        isAdmin ? (
                          <span className="deco-unique-pill">👑 خاص</span>
                        ) : (
                          <span className="deco-price-badge sold">للمالك</span>
                        )
                      ) : soldOut ? (
                        <span className="deco-price-badge sold">مباع</span>
                      ) : pendingOther ? (
                        <span className="deco-price-badge sold">محجوز</span>
                      ) : locked ? (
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
            </div>
          ))}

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
          {buying && previewLocked && isPaidPreview && !previewBlockedUnique && !previewPendingByMe ? (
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
          ) : previewLocked && isOwnerOnlyPreview ? (
            <button type="button" className="btn g" disabled style={{ width: "100%", opacity: 0.8, cursor: "not-allowed", color: "#f5d0fe" }}>
              👑 هذا الإطار حصري للمالك / الأدمن الرئيسي فقط
            </button>
          ) : previewLocked && isPaidPreview && previewBlockedUnique ? (
            <button type="button" className="btn g" disabled style={{ width: "100%", opacity: 0.72, cursor: "not-allowed", color: "#fca5a5" }}>
              {previewTakenByOther
                ? "⛔ هذا الإطار (1/1) تم استخدامه وامتلاكه لشخص واحد فقط"
                : "⏳ هذا الإطار (1/1) محجوز حاليًا بطلب قيد المراجعة"}
            </button>
          ) : previewLocked && isPaidPreview && previewPendingByMe ? (
            <button type="button" className="btn g" disabled style={{ width: "100%", opacity: 0.85, color: "#facc15" }}>
              ⏳ تم إرسال طلبك وهو قيد مراجعة الأدمن
            </button>
          ) : previewLocked && isPaidPreview ? (
            <button
              type="button"
              className="btn"
              style={{
                width: "100%",
                background: isUniquePreview ? "linear-gradient(135deg,#9333ea,#ec4899)" : "linear-gradient(135deg,#facc15,#f97316)",
                color: isUniquePreview ? "#fff" : "#1c1200",
              }}
              onClick={() => setBuying(true)}
            >
              {isUniquePreview
                ? `⛓️ احجز النسخة الوحيدة (1/1) — ${PAID_FRAME_PRICE} ج.م`
                : `💎 شراء «${previewFrame.n}» دائمًا — ${PAID_FRAME_PRICE} ج.م`}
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

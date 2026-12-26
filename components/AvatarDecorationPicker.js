"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DECO_TIERS, FRAMES, FREE_FRAME_KEYS } from "@/lib/themes";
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
  isSubscriber = false,
  tier = 0,
  onSelect,
}) {
  const [previewKey, setPreviewKey] = useState(currentKey || "default");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) setPreviewKey(currentKey || "default");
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

  const unlocked = new Set(unlockedKeys || FREE_FRAME_KEYS);
  const previewFrame = FRAMES[previewKey] || FRAMES.default;
  const previewLocked = Boolean(previewFrame.premium && !unlocked.has(previewKey));
  const requiredTier = Number(previewFrame.minTier || 1);
  const requiredTierName = TIER_NAMES[requiredTier] || "Premium";

  const applySelection = () => {
    if (previewLocked) return;
    onSelect?.(previewKey);
    onClose?.();
  };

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
          {previewLocked ? (
            <span className="tag gold" style={{ fontSize: 11 }}>
              🔒 يتطلب باقة {requiredTierName}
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
          {/* Free / Basic Frames */}
          <h4 className="deco-sec-title">إطارات مجانية للجميع</h4>
          <div className="deco-grid">
            <button
              type="button"
              className={"deco-tile" + (previewKey === "default" ? " on" : "")}
              onClick={() => setPreviewKey("default")}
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
                  onClick={() => setPreviewKey(k)}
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
                        onClick={() => setPreviewKey(k)}
                        title={`${f.n} — باقة ${group.name}`}
                      >
                        {locked && (
                          <span
                            className="deco-lock-badge"
                            style={{ borderColor: group.color }}
                            title={`يتطلب باقة ${group.name}`}
                          >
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

        {/* Sticky action bar at bottom */}
        <div className="deco-footer">
          {previewLocked ? (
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

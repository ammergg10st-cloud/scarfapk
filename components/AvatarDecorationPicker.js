"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DECO_FRAME_KEYS, FRAMES, FREE_FRAME_KEYS } from "@/lib/themes";
import AvatarFrame from "./AvatarFrame";

export default function AvatarDecorationPicker({
  open,
  onClose,
  photo = "",
  name = "S",
  currentKey = "default",
  unlockedKeys = FREE_FRAME_KEYS,
  isSubscriber = false,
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
            <span className="tag gold" style={{ fontSize: 11 }}>🔒 حصري لمشتركي Premium</span>
          ) : previewFrame.premium ? (
            <span className="tag ok" style={{ fontSize: 11 }}>✨ مفتوح لك</span>
          ) : (
            <span className="hint" style={{ fontSize: 12 }}>إطار مجاني للجميع</span>
          )}
        </div>

        <div className="deco-scroll">
          {/* Free / Basic Frames */}
          <h4 className="deco-sec-title">إطاراتك المتاحة</h4>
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

          {/* Subscriber-exclusive Image Decorations (like Discord Nitro!) */}
          <div className="deco-sec-row">
            <h4 className="deco-sec-title" style={{ margin: 0 }}>حصري للمشتركين 👑</h4>
            {!isSubscriber && (
              <Link href="/premium" className="btn p s" style={{ padding: "3px 10px", fontSize: 11 }} onClick={onClose}>
                فتح الكل
              </Link>
            )}
          </div>
          <div className="deco-grid">
            {DECO_FRAME_KEYS.map((k) => {
              const f = FRAMES[k];
              if (!f) return null;
              const locked = !unlocked.has(k);
              return (
                <button
                  key={k}
                  type="button"
                  className={"deco-tile deco-tile-vip" + (previewKey === k ? " on" : "") + (locked ? " locked" : "")}
                  onClick={() => setPreviewKey(k)}
                  title={f.n}
                >
                  {locked && (
                    <span className="deco-lock-badge" title="للمشتركين فقط">
                      👑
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

        {/* Sticky action bar at bottom */}
        <div className="deco-footer">
          {previewLocked ? (
            <Link href="/premium" className="btn p" style={{ width: "100%" }} onClick={onClose}>
              👑 اشترك في Premium لفتح هذه الزينة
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

"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BANNER_DECOS, BANNER_DECO_KEYS } from "@/lib/themes";
import AvatarFrame from "./AvatarFrame";
import BannerOverlay from "./BannerOverlay";

export default function BannerDecorationPicker({
  open,
  onClose,
  banner = "",
  photo = "",
  name = "S",
  frameKey = "default",
  currentKey = "none",
  onSelect,
}) {
  const [previewKey, setPreviewKey] = useState(currentKey || "none");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setPreviewKey(currentKey && BANNER_DECOS[currentKey] ? currentKey : "none");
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

  const previewItem = BANNER_DECOS[previewKey] || BANNER_DECOS.none;
  const apply = () => {
    onSelect?.(previewKey === "none" ? "" : previewKey);
    onClose?.();
  };

  return createPortal(
    <div
      className="deco-modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label="تحديد زينة البانر"
      onClick={onClose}
    >
      <div className="deco-sheet" style={{ width: "min(620px, 100%)" }} onClick={(e) => e.stopPropagation()}>
        <div className="deco-sheet-handle" aria-hidden="true" />
        <div className="deco-sheet-head">
          <button type="button" className="deco-icon-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
          <h3>✨ تحديد زينة البانر</h3>
          <button type="button" className="deco-save-btn" onClick={apply}>
            اختيار
          </button>
        </div>

        {/* Live Discord-style banner preview */}
        <div className="banner-preview-stage">
          <div
            className="banner-preview-box"
            style={{
              background: banner
                ? `url(${banner}) center/cover no-repeat`
                : "linear-gradient(125deg,#253674,#7b2cff,#d94688)",
            }}
          >
            <BannerOverlay decoKey={previewKey} />
            <div className="banner-preview-av">
              <AvatarFrame src={photo} name={name} frameKey={frameKey} size={58} />
            </div>
          </div>
          <div className="deco-preview-label" style={{ borderBottom: 0, paddingBottom: 0 }}>
            <b>{previewItem.n}</b>
            <span className="hint" style={{ fontSize: 12 }}>
              {previewKey === "none" ? "بدون زينة فوق الغلاف" : "معاينة حية فوق غلافك الحالي"}
            </span>
          </div>
        </div>

        <div className="deco-scroll">
          <h4 className="deco-sec-title">زينة وإطارات البانر ({BANNER_DECO_KEYS.length - 1} شكل متاح)</h4>
          <div className="banner-deco-grid">
            <button
              type="button"
              className={"banner-deco-tile" + (previewKey === "none" ? " on" : "")}
              onClick={() => setPreviewKey("none")}
            >
              <div className="banner-deco-thumb none-thumb">
                <span>⊘</span>
              </div>
              <span className="deco-tile-name">بدون زينة</span>
            </button>
            {BANNER_DECO_KEYS.filter((k) => k !== "none").map((k) => {
              const item = BANNER_DECOS[k];
              if (!item) return null;
              return (
                <button
                  key={k}
                  type="button"
                  className={"banner-deco-tile" + (previewKey === k ? " on" : "")}
                  onClick={() => setPreviewKey(k)}
                  title={item.n}
                >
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
        </div>

        <div className="deco-footer">
          <button type="button" className="btn c" style={{ width: "100%" }} onClick={apply}>
            ✨ استخدام «{previewItem.n}» فوق البانر
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

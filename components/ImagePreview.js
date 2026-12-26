"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export default function ImagePreview({
  file = null,
  src = "",
  alt = "معاينة الصورة",
  width = 56,
  height = 56,
  onRemove = null,
  badge = "",
  round = false,
}) {
  const [blobUrl, setBlobUrl] = useState("");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!file) {
      setBlobUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setBlobUrl(url);
    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    };
  }, [file]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const finalSrc = blobUrl || (typeof src === "string" ? src.trim() : "");
  const usable =
    finalSrc &&
    (finalSrc.startsWith("blob:") ||
      finalSrc.startsWith("data:image/") ||
      finalSrc.startsWith("/") ||
      /^https?:\/\//i.test(finalSrc));

  if (!usable) return null;

  return (
    <>
      <div
        className="img-prev-wrap"
        style={{ width, height, borderRadius: round ? "50%" : 10 }}
      >
        <button
          type="button"
          className="img-prev-btn"
          onClick={() => setOpen(true)}
          title="اضغط لفتح الصورة بحجم كامل"
          aria-label="معاينة الصورة"
          style={{ borderRadius: round ? "50%" : 10 }}
        >
          <img src={finalSrc} alt={alt} draggable={false} />
          <span className="img-prev-zoom" aria-hidden="true">🔍</span>
        </button>
        {badge && <span className="img-prev-badge">{badge}</span>}
        {onRemove && (
          <button
            type="button"
            className="img-prev-rm"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="إزالة الصورة"
            aria-label="إزالة الصورة"
          >
            ×
          </button>
        )}
      </div>

      {mounted &&
        open &&
        createPortal(
          <div
            className="img-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={alt}
            onClick={() => setOpen(false)}
          >
            <button
              type="button"
              className="img-lightbox-close"
              onClick={() => setOpen(false)}
              aria-label="إغلاق"
            >
              ✕
            </button>
            <img
              src={finalSrc}
              alt={alt}
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </>
  );
}

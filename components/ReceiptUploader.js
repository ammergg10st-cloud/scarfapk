"use client";
import { useState } from "react";
import { compressImage } from "@/lib/image";

export default function ReceiptUploader({ value = "", onChange, label = "📷 رفع صورة الإيصال (اختياري)" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(false);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      // Try R2 first when configured; otherwise compress directly to data URL so it always works!
      let url = "";
      try {
        const up = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, type: file.type || "image/jpeg" }),
        }).then((r) => (r.ok ? r.json() : null));
        if (up?.uploadUrl && up?.publicUrl) {
          const put = await fetch(up.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type || "image/jpeg" },
            body: file,
          });
          if (put.ok) url = up.publicUrl;
        }
      } catch {}

      if (!url) {
        url = await compressImage(file, { maxW: 900, maxH: 1200, maxBytes: 310000, crop: false });
      }
      onChange?.(url);
    } catch (ex) {
      setErr(ex?.message || "تعذر تجهيز الصورة");
    }
    setBusy(false);
  }

  return (
    <div className="rcpt-wrap">
      <div className="row" style={{ margin: 0, gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label className="btn g s file-btn" style={{ flex: 1, justifyContent: "center" }}>
          {busy ? "جاري تجهيز الصورة…" : value ? "🔄 تغيير صورة الإيصال" : label}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/*" onChange={pick} />
        </label>
        {value && (
          <div className="rcpt-thumb-wrap">
            <button type="button" className="rcpt-thumb" onClick={() => setZoom(true)} title="اضغط لتكبير الإيصال">
              <img src={value} alt="إيصال التحويل" />
            </button>
            <button
              type="button"
              className="rcpt-rm"
              aria-label="حذف الصورة"
              onClick={() => onChange?.("")}
            >
              ×
            </button>
          </div>
        )}
      </div>
      {err && <span className="hint" style={{ color: "#ff9eb0", fontSize: 11.5 }}>{err}</span>}
      {zoom && value && (
        <div className="img-lightbox" onClick={() => setZoom(false)}>
          <button type="button" className="img-lightbox-close" onClick={() => setZoom(false)} aria-label="إغلاق">
            ✕
          </button>
          <img src={value} alt="إيصال التحويل" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
